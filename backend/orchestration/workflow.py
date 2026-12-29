"""Real LangGraph multi-agent orchestration engine with conditional routing, retries, HITL approval & SSE events."""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional, TypedDict

from langgraph.graph import END, START, StateGraph
from sqlalchemy.orm import Session

from agents.definitions import AGENT_CATALOG, MissingAPIKeyError, invoke_agent_llm
from config.settings import settings
from database.db import SessionLocal
from memory.vector_store import search_memories, store_memory
from models.db_models import Agent, AgentExecution, Approval, Task
from services.search_tool import run_web_search

# Sensitive action keywords requiring explicit human approval before proceeding
_SENSITIVE_ACTION_KEYWORDS = (
    "delete",
    "drop table",
    "deploy",
    "publish",
    "send email",
    "email",
    "transfer",
    "payment",
    "execute",
    "production",
    "shutdown",
    "modify database",
)

# Live SSE subscriber queues keyed by task_id
_EVENT_QUEUES: Dict[str, List[asyncio.Queue]] = {}
_MAIN_LOOP: Optional[asyncio.AbstractEventLoop] = None


def set_main_event_loop(loop: asyncio.AbstractEventLoop) -> None:
    global _MAIN_LOOP
    _MAIN_LOOP = loop


def register_task_subscriber(task_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue()
    _EVENT_QUEUES.setdefault(task_id, []).append(q)
    return q


def unregister_task_subscriber(task_id: str, q: asyncio.Queue) -> None:
    if task_id in _EVENT_QUEUES:
        _EVENT_QUEUES[task_id] = [item for item in _EVENT_QUEUES[task_id] if item is not q]


def _emit_event(task_id: str, event_type: str, payload: Dict[str, Any]) -> None:
    queues = _EVENT_QUEUES.get(task_id, [])
    if not queues or _MAIN_LOOP is None:
        return
    message = {"type": event_type, "task_id": task_id, "timestamp": datetime.now(timezone.utc).isoformat(), **payload}
    for q in list(queues):
        try:
            _MAIN_LOOP.call_soon_threadsafe(q.put_nowait, message)
        except Exception:
            pass


def seed_agents_if_needed(db: Session) -> None:
    for item in AGENT_CATALOG:
        existing = db.get(Agent, item["id"])
        if not existing:
            db.add(
                Agent(
                    id=item["id"],
                    name=item["name"],
                    role=item["role"],
                    responsibility=item["responsibility"],
                    status="idle",
                    completed_tasks=0,
                )
            )
    db.commit()


def _set_agent_status(db: Session, agent_id: str, status: str, increment_completed: bool = False) -> None:
    agent = db.get(Agent, agent_id)
    if agent:
        agent.status = status
        agent.last_execution_at = datetime.now(timezone.utc)
        if increment_completed:
            agent.completed_tasks = (agent.completed_tasks or 0) + 1
        db.commit()
    _emit_event(
        "*",
        "agent_status",
        {"agent_id": agent_id, "status": status},
    )


def _record_execution(
    db: Session,
    task_id: str,
    agent_id: str,
    inp: str,
    out: str,
    status: str,
    elapsed_ms: float,
) -> None:
    db.add(
        AgentExecution(
            task_id=task_id,
            agent_id=agent_id,
            input=inp[:4000],
            output=out[:12000],
            status=status,
            execution_time=round(elapsed_ms, 2),
        )
    )
    if status == "completed":
        task = db.get(Task, task_id)
        if task:
            involved = list(task.agents_involved or [])
            if agent_id not in involved:
                involved.append(agent_id)
                task.agents_involved = involved
    db.commit()
    _emit_event(
        task_id,
        "agent_step",
        {
            "agent_id": agent_id,
            "status": status,
            "execution_time_ms": round(elapsed_ms, 2),
            "output_preview": out[:300],
        },
    )


class NexusGraphState(TypedDict, total=False):
    task_id: str
    user_id: str
    description: str
    use_web_search: bool
    require_approval_for_sensitive: bool
    approval_granted: bool
    subtasks: List[str]
    needs_research: bool
    needs_approval: bool
    approval_action: str
    approval_reason: str
    retrieved_memories: str
    research_findings: str
    search_sources: List[Dict[str, str]]
    analysis_notes: str
    draft_report: str
    review_feedback: str
    revision_count: int
    final_output: str
    halted_for_approval: bool


def _is_task_cancelled(task_id: str) -> bool:
    with SessionLocal() as db:
        t = db.get(Task, task_id)
        return t is not None and t.status == "cancelled"


def _check_cancel(task_id: str) -> None:
    if _is_task_cancelled(task_id):
        raise RuntimeError("Task was cancelled by user.")


def _node_supervisor_plan(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()

    with SessionLocal() as db:
        _set_agent_status(db, "supervisor", "running")

    prompt = (
        f"Analyze the following user task and produce a concise JSON plan.\n"
        f"User Task: {state['description']}\n\n"
        "Return valid JSON ONLY with keys:\n"
        '  "subtasks": list of 3-5 short step strings,\n'
        '  "needs_research": boolean (false only if user solely wants text/notes formatted without external facts),\n'
        '  "sensitive_action": boolean (true if the task asks to deploy, delete, publish, send messages, execute code, or alter external systems),\n'
        '  "approval_summary": short description of the sensitive action if true else ""\n'
    )
    raw = invoke_agent_llm("supervisor", prompt, temperature=0.1)

    # Parse structured plan cleanly with safe fallback
    parsed: Dict[str, Any] = {}
    try:
        cleaned = raw.strip()
        if "```" in cleaned:
            cleaned = cleaned.split("```")[1].lstrip("json").strip()
        parsed = json.loads(cleaned)
    except Exception:
        parsed = {
            "subtasks": [
                "Retrieve prior project memory context",
                "Gather verified information on the topic",
                "Analyze patterns, comparisons, and uncertainties",
                "Draft structured report and review quality",
            ],
            "needs_research": True,
            "sensitive_action": any(kw in state["description"].lower() for kw in _SENSITIVE_ACTION_KEYWORDS),
            "approval_summary": state["description"][:140],
        }

    subtasks = [str(s) for s in parsed.get("subtasks", [])][:6] or ["Analyze and summarize task"]
    needs_research = bool(parsed.get("needs_research", True)) and state.get("use_web_search", True)
    keyword_hit = any(kw in state["description"].lower() for kw in _SENSITIVE_ACTION_KEYWORDS)
    needs_approval = bool(state.get("require_approval_for_sensitive", True)) and (
        bool(parsed.get("sensitive_action", False)) or keyword_hit
    ) and not state.get("approval_granted", False)

    elapsed = (time.perf_counter() - t0) * 1000.0
    with SessionLocal() as db:
        t = db.get(Task, task_id)
        if t:
            t.subtasks_json = subtasks
            db.commit()
        _record_execution(
            db,
            task_id,
            "supervisor",
            state["description"],
            f"Decomposed into {len(subtasks)} subtasks:\n- " + "\n- ".join(subtasks),
            "completed",
            elapsed,
        )
        _set_agent_status(db, "supervisor", "completed", increment_completed=True)

    return {
        "subtasks": subtasks,
        "needs_research": needs_research,
        "needs_approval": needs_approval,
        "approval_action": str(parsed.get("approval_summary") or "Execute sensitive or consequential workflow action"),
        "approval_reason": "Task requests an action involving external state modification, deployment, deletion, or messaging.",
        "revision_count": state.get("revision_count", 0),
    }


def _node_memory_retrieve(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "memory", "running")
        hits = search_memories(db, query=state["description"], user_id=state["user_id"], limit=4)
        context_text = (
            "\n".join(f"- [{h['category']}] {h['content']}" for h in hits)
            if hits
            else "No prior memories matched this query for the current user."
        )
        elapsed = (time.perf_counter() - t0) * 1000.0
        _record_execution(db, task_id, "memory", f"Query: {state['description'][:200]}", context_text, "completed", elapsed)
        _set_agent_status(db, "memory", "completed", increment_completed=True)
    return {"retrieved_memories": context_text}


def _node_approval_gate(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    approval_id = f"apr_{uuid.uuid4().hex[:10]}"
    action = state.get("approval_action", "Approve consequential workflow step")
    reason = state.get("approval_reason", "Human authorization required.")

    with SessionLocal() as db:
        _set_agent_status(db, "supervisor", "waiting_approval")
        db.add(
            Approval(
                id=approval_id,
                task_id=task_id,
                agent_id="supervisor",
                action=action,
                reason=reason,
                status="pending",
            )
        )
        task = db.get(Task, task_id)
        if task:
            task.status = "waiting_approval"
            task.workflow_state_json = dict(state)
        _record_execution(
            db,
            task_id,
            "supervisor",
            action,
            f"Paused for Human Approval: {action} ({reason})",
            "waiting_approval",
            0.0,
        )
        db.commit()

    _emit_event(task_id, "approval_required", {"approval_id": approval_id, "action": action, "reason": reason})
    return {"halted_for_approval": True}


def _node_research(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "research", "running")

    search_out = run_web_search(state["description"], max_results=5) if state.get("needs_research", True) else {
        "provider": "skipped",
        "results": [],
        "error": None,
    }
    sources = search_out.get("results", [])
    sources_block = (
        "\n".join(f"[{i+1}] {s['title']}\nURL: {s['url']}\nSnippet: {s['snippet']}" for i, s in enumerate(sources))
        if sources
        else f"No live external search results retrieved ({search_out.get('error') or 'search skipped'})."
    )

    prompt = (
        f"Task: {state['description']}\n"
        f"Prior Memory Context:\n{state.get('retrieved_memories', '')}\n\n"
        f"Search Results ({search_out.get('provider')}):\n{sources_block}\n\n"
        "Synthesize accurate, factual research notes. Only cite exact URLs present above."
    )
    findings = invoke_agent_llm("research", prompt, temperature=0.15)
    elapsed = (time.perf_counter() - t0) * 1000.0

    with SessionLocal() as db:
        _record_execution(db, task_id, "research", sources_block[:1500], findings, "completed", elapsed)
        _set_agent_status(db, "research", "completed", increment_completed=True)

    return {"research_findings": findings, "search_sources": sources}


def _node_analysis(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "analysis", "running")

    prompt = (
        f"Original Task: {state['description']}\n"
        f"Subtasks: {state.get('subtasks', [])}\n"
        f"Research Findings:\n{state.get('research_findings', '')}\n\n"
        "Produce structured analytical insights, key patterns, trade-offs, and explicit gaps/uncertainties."
    )
    analysis = invoke_agent_llm("analysis", prompt, temperature=0.2)
    elapsed = (time.perf_counter() - t0) * 1000.0

    with SessionLocal() as db:
        _record_execution(db, task_id, "analysis", state.get("research_findings", "")[:1500], analysis, "completed", elapsed)
        _set_agent_status(db, "analysis", "completed", increment_completed=True)

    return {"analysis_notes": analysis}


def _node_writer(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "writer", "running")

    revision_note = (
        f"\nAddress this Reviewer feedback carefully:\n{state['review_feedback']}\n"
        if state.get("review_feedback") and state.get("revision_count", 0) > 0
        else ""
    )
    prompt = (
        f"Original Task: {state['description']}\n"
        f"Research Findings:\n{state.get('research_findings', '')}\n\n"
        f"Analysis Insights:\n{state.get('analysis_notes', '')}\n"
        f"{revision_note}\n"
        "Write a clear, well-structured Markdown report with headings, bullet points, comparison table if useful, and verified source URLs."
    )
    draft = invoke_agent_llm("writer", prompt, temperature=0.25)
    elapsed = (time.perf_counter() - t0) * 1000.0

    with SessionLocal() as db:
        _record_execution(db, task_id, "writer", state.get("analysis_notes", "")[:1500], draft, "completed", elapsed)
        _set_agent_status(db, "writer", "completed", increment_completed=True)

    return {"draft_report": draft}


def _node_reviewer(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "reviewer", "running")

    prompt = (
        f"Original Task: {state['description']}\n\n"
        f"Draft Report:\n{state.get('draft_report', '')}\n\n"
        "Review whether the original task was completely addressed without unsupported claims."
    )
    feedback = invoke_agent_llm("reviewer", prompt, temperature=0.1)
    elapsed = (time.perf_counter() - t0) * 1000.0

    with SessionLocal() as db:
        _record_execution(db, task_id, "reviewer", state.get("draft_report", "")[:1200], feedback, "completed", elapsed)
        _set_agent_status(db, "reviewer", "completed", increment_completed=True)

    rev_count = state.get("revision_count", 0) + (1 if feedback.upper().startswith("REVISION_NEEDED") else 0)
    return {"review_feedback": feedback, "revision_count": rev_count}


def _node_supervisor_finalize(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    _check_cancel(task_id)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "supervisor", "running")

    prompt = (
        f"User Goal: {state['description']}\n"
        f"Reviewer Audit: {state.get('review_feedback', '')}\n\n"
        f"Draft Deliverable:\n{state.get('draft_report', '')}\n\n"
        "Perform final executive review and return the polished final response."
    )
    final_out = invoke_agent_llm("supervisor", prompt, temperature=0.15)
    elapsed = (time.perf_counter() - t0) * 1000.0

    with SessionLocal() as db:
        _record_execution(db, task_id, "supervisor", state.get("review_feedback", ""), final_out, "completed", elapsed)
        _set_agent_status(db, "supervisor", "completed", increment_completed=True)

    return {"final_output": final_out}


def _node_memory_store(state: NexusGraphState) -> NexusGraphState:
    task_id = state["task_id"]
    t0 = time.perf_counter()
    with SessionLocal() as db:
        _set_agent_status(db, "memory", "running")
        summary_text = f"Task: {state['description'][:180]} | Outcome: {state.get('final_output', '')[:350]}"
        saved = store_memory(
            db,
            content=summary_text,
            category="task_outcome",
            user_id=state["user_id"],
            task_id=task_id,
        )
        elapsed = (time.perf_counter() - t0) * 1000.0
        _record_execution(db, task_id, "memory", state.get("final_output", "")[:400], f"Stored vector memory {saved['id']}", "completed", elapsed)
        _set_agent_status(db, "memory", "completed", increment_completed=True)
    return {}


def _route_after_memory(state: NexusGraphState) -> Literal["approval_gate", "research"]:
    if state.get("needs_approval", False):
        return "approval_gate"
    return "research"


def _route_after_reviewer(state: NexusGraphState) -> Literal["writer", "supervisor_finalize"]:
    feedback = state.get("review_feedback", "").upper()
    if feedback.startswith("REVISION_NEEDED") and state.get("revision_count", 0) <= 1:
        return "writer"
    return "supervisor_finalize"


def _build_workflow_graph():
    graph = StateGraph(NexusGraphState)
    graph.add_node("supervisor_plan", _node_supervisor_plan)
    graph.add_node("memory_retrieve", _node_memory_retrieve)
    graph.add_node("approval_gate", _node_approval_gate)
    graph.add_node("research", _node_research)
    graph.add_node("analysis", _node_analysis)
    graph.add_node("writer", _node_writer)
    graph.add_node("reviewer", _node_reviewer)
    graph.add_node("supervisor_finalize", _node_supervisor_finalize)
    graph.add_node("memory_store", _node_memory_store)

    graph.add_edge(START, "supervisor_plan")
    graph.add_edge("supervisor_plan", "memory_retrieve")
    graph.add_conditional_edges(
        "memory_retrieve",
        _route_after_memory,
        {"approval_gate": "approval_gate", "research": "research"},
    )
    graph.add_edge("approval_gate", END)
    graph.add_edge("research", "analysis")
    graph.add_edge("analysis", "writer")
    graph.add_edge("writer", "reviewer")
    graph.add_conditional_edges(
        "reviewer",
        _route_after_reviewer,
        {"writer": "writer", "supervisor_finalize": "supervisor_finalize"},
    )
    graph.add_edge("supervisor_finalize", "memory_store")
    graph.add_edge("memory_store", END)
    return graph.compile()


def _build_resume_graph():
    graph = StateGraph(NexusGraphState)
    graph.add_node("research", _node_research)
    graph.add_node("analysis", _node_analysis)
    graph.add_node("writer", _node_writer)
    graph.add_node("reviewer", _node_reviewer)
    graph.add_node("supervisor_finalize", _node_supervisor_finalize)
    graph.add_node("memory_store", _node_memory_store)

    graph.add_edge(START, "research")
    graph.add_edge("research", "analysis")
    graph.add_edge("analysis", "writer")
    graph.add_edge("writer", "reviewer")
    graph.add_conditional_edges(
        "reviewer",
        _route_after_reviewer,
        {"writer": "writer", "supervisor_finalize": "supervisor_finalize"},
    )
    graph.add_edge("supervisor_finalize", "memory_store")
    graph.add_edge("memory_store", END)
    return graph.compile()


def execute_nexus_workflow(task_id: str, resume_state: Optional[NexusGraphState] = None) -> None:
    """Execute the LangGraph pipeline synchronously inside a background worker thread."""
    t0 = time.perf_counter()
    with SessionLocal() as db:
        seed_agents_if_needed(db)
        task = db.get(Task, task_id)
        if not task or task.status == "cancelled":
            return
        task.status = "running"
        task.error_message = None
        db.commit()

        initial_state: NexusGraphState = resume_state or {
            "task_id": task_id,
            "user_id": task.user_id or "default_user",
            "description": task.description,
            "use_web_search": True,
            "require_approval_for_sensitive": True,
            "approval_granted": False,
        }

    _emit_event(task_id, "task_started", {"status": "running"})

    try:
        runner = _build_resume_graph() if resume_state is not None else _build_workflow_graph()
        final_state = runner.invoke(initial_state)

        if final_state.get("halted_for_approval"):
            return

        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if task and task.status != "cancelled":
                task.status = "completed"
                task.final_result = str(final_state.get("final_output", ""))
                task.execution_time_ms = total_ms
                task.completed_at = datetime.now(timezone.utc)
                db.commit()
            for a in AGENT_CATALOG:
                _set_agent_status(db, a["id"], "idle")

        _emit_event(task_id, "task_completed", {"status": "completed", "execution_time_ms": total_ms})
    except MissingAPIKeyError as exc:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if task:
                task.status = "failed"
                task.error_message = str(exc)
                task.completed_at = datetime.now(timezone.utc)
                db.commit()
            _set_agent_status(db, "supervisor", "failed")
        _emit_event(task_id, "task_failed", {"status": "failed", "error": str(exc)})
    except Exception as exc:
        with SessionLocal() as db:
            task = db.get(Task, task_id)
            if task and task.status != "cancelled":
                task.status = "failed"
                task.error_message = f"Workflow execution failed: {exc}"
                task.completed_at = datetime.now(timezone.utc)
                db.commit()
            for a in AGENT_CATALOG:
                ag = db.get(Agent, a["id"])
                if ag and ag.status == "running":
                    ag.status = "failed"
            db.commit()
        _emit_event(task_id, "task_failed", {"status": "failed", "error": str(exc)})
