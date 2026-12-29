"""FastAPI REST + Server-Sent Events (SSE) routes for NEXUS AI."""

from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response, StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from config.settings import settings
from database.db import get_db
from memory.vector_store import (
    clear_user_memories,
    delete_single_memory,
    get_memory_backend_status,
    search_memories,
    store_memory,
)
from models.db_models import Agent, AgentExecution, Approval, Memory, Task, User
from models.schemas import (
    ApprovalDecisionRequest,
    MemoryCreateRequest,
    SettingsUpdateRequest,
    TaskCreateRequest,
)
from orchestration.workflow import (
    register_task_subscriber,
    seed_agents_if_needed,
    unregister_task_subscriber,
)
from services.report_pdf import build_task_pdf_bytes
from services.task_queue import dispatch_workflow_task

router = APIRouter(prefix="/api", tags=["NEXUS AI Orchestration API"])


def _serialize_task(task: Task, include_details: bool = False) -> Dict[str, Any]:
    data: Dict[str, Any] = {
        "id": task.id,
        "user_id": task.user_id,
        "title": task.title,
        "description": task.description,
        "status": task.status,
        "final_result": task.final_result,
        "error_message": task.error_message,
        "subtasks": task.subtasks_json or [],
        "agents_involved": task.agents_involved or [],
        "execution_time_ms": task.execution_time_ms,
        "created_at": task.created_at.isoformat() if task.created_at else "",
        "completed_at": task.completed_at.isoformat() if task.completed_at else None,
    }
    if include_details:
        data["executions"] = [
            {
                "id": ex.id,
                "agent_id": ex.agent_id,
                "input": ex.input,
                "output": ex.output,
                "status": ex.status,
                "execution_time": ex.execution_time,
                "created_at": ex.created_at.isoformat() if ex.created_at else "",
            }
            for ex in (task.executions or [])
        ]
        data["approvals"] = [
            {
                "id": ap.id,
                "agent_id": ap.agent_id,
                "action": ap.action,
                "reason": ap.reason,
                "status": ap.status,
                "created_at": ap.created_at.isoformat() if ap.created_at else "",
                "decided_at": ap.decided_at.isoformat() if ap.decided_at else None,
            }
            for ap in (task.approvals or [])
        ]
    return data


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> Dict[str, Any]:
    seed_agents_if_needed(db)
    provider, api_key, _, model_name = settings.resolve_llm_config()
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.version,
        "database_dialect": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
        "llm_provider": provider,
        "openai_configured": bool(api_key),
        "openai_model": model_name,
        "search_provider": "tavily" if settings.tavily_api_key else "duckduckgo_keyless",
        "memory": get_memory_backend_status(),
        "queue_mode": "celery" if settings.use_celery else "in_process_async",
    }


@router.post("/tasks")
def create_task(payload: TaskCreateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    seed_agents_if_needed(db)

    # Ensure user row exists for clean foreign-key linkage
    user = db.get(User, payload.user_id)
    if not user:
        user = User(id=payload.user_id, name=payload.user_id, email=f"{payload.user_id}@local.nexus")
        db.add(user)
        db.commit()

    task_id = f"tsk_{uuid.uuid4().hex[:10]}"
    title = (payload.title or "").strip() or payload.description.strip().splitlines()[0][:80]

    task = Task(
        id=task_id,
        user_id=payload.user_id,
        title=title,
        description=payload.description.strip(),
        status="pending",
        final_result="",
        agents_involved=[],
        workflow_state_json={
            "task_id": task_id,
            "user_id": payload.user_id,
            "description": payload.description.strip(),
            "use_web_search": payload.use_web_search,
            "require_approval_for_sensitive": payload.require_approval_for_sensitive,
        },
    )
    db.add(task)
    db.commit()

    provider, api_key, _, model_name = settings.resolve_llm_config()
    if not api_key:
        task.status = "failed"
        task.error_message = (
            "No LLM API key configured (OPENAI_API_KEY, free GROQ_API_KEY, or free GEMINI_API_KEY missing). "
            "Configure a zero-cost key in NEXUS-AI/.env or backend env vars to run LangGraph agents."
        )
        task.completed_at = datetime.now(timezone.utc)
        db.commit()
        return _serialize_task(task, include_details=True)

    dispatch_workflow_task(
        task_id,
        resume_state=None,
    )
    # Wait up to 0.1s only to reflect immediate running transition cleanly
    db.refresh(task)
    return _serialize_task(task, include_details=True)


@router.get("/tasks")
def list_tasks(
    search: str = Query(default=""),
    status: str = Query(default=""),
    limit: int = Query(default=40, ge=1, le=200),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    q = db.query(Task)
    if status:
        q = q.filter(Task.status == status)
    if search.strip():
        pattern = f"%{search.strip()}%"
        q = q.filter((Task.title.ilike(pattern)) | (Task.description.ilike(pattern)))
    rows = q.order_by(desc(Task.created_at)).limit(limit).all()
    return {"total": len(rows), "items": [_serialize_task(r, include_details=False) for r in rows]}


@router.get("/tasks/{task_id}")
def get_task_detail(task_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")
    return _serialize_task(task, include_details=True)


@router.get("/tasks/{task_id}/pdf")
def export_task_pdf(task_id: str, db: Session = Depends(get_db)):
    """Generate and stream a structured ReportLab PDF dossier for the specified task."""
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found.")
    pdf_bytes = build_task_pdf_bytes(task)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="nexus_{task_id}.pdf"'},
    )


@router.get("/tasks/{task_id}/stream")
async def stream_task_events(task_id: str):
    """Server-Sent Events stream for real-time LangGraph agent updates."""
    queue = register_task_subscriber(task_id)

    async def event_generator():
        try:
            yield f"data: {json.dumps({'type': 'connected', 'task_id': task_id})}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"data: {json.dumps(msg)}\n\n"
                    if msg.get("type") in ("task_completed", "task_failed", "task_cancelled"):
                        break
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            unregister_task_subscriber(task_id, queue)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/tasks/{task_id}/cancel")
def cancel_task(task_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if task.status in ("completed", "failed", "cancelled"):
        return _serialize_task(task, include_details=True)
    task.status = "cancelled"
    task.error_message = "Task stopped by user request."
    task.completed_at = datetime.now(timezone.utc)
    for agent in db.query(Agent).all():
        if agent.status in ("running", "waiting_approval"):
            agent.status = "idle"
    db.commit()
    return _serialize_task(task, include_details=True)


@router.post("/tasks/{task_id}/approve")
def decide_task_approval(
    task_id: str,
    payload: ApprovalDecisionRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    pending = (
        db.query(Approval)
        .filter(Approval.task_id == task_id, Approval.status == "pending")
        .order_by(desc(Approval.created_at))
        .first()
    )
    if not pending:
        raise HTTPException(status_code=400, detail="No pending approval gate exists for this task.")

    pending.status = payload.decision
    pending.decided_at = datetime.now(timezone.utc)

    if payload.decision == "rejected":
        task.status = "cancelled"
        task.error_message = f"Rejected at Human Approval gate: {pending.action}"
        task.completed_at = datetime.now(timezone.utc)
        sup = db.get(Agent, "supervisor")
        if sup:
            sup.status = "idle"
        db.commit()
        return _serialize_task(task, include_details=True)

    # Approved -> resume LangGraph pipeline cleanly from stored state
    saved_state = dict(task.workflow_state_json or {})
    saved_state["approval_granted"] = True
    saved_state["needs_approval"] = False
    saved_state["halted_for_approval"] = False
    task.status = "running"
    db.commit()

    dispatch_workflow_task(task_id, resume_state=saved_state)
    return _serialize_task(task, include_details=True)


@router.delete("/tasks")
def clear_task_history(db: Session = Depends(get_db)) -> Dict[str, Any]:
    deleted = db.query(Task).delete()
    db.commit()
    return {"deleted_tasks": deleted}


@router.get("/agents")
@router.get("/agents/status")
def get_agents_status(db: Session = Depends(get_db)) -> Dict[str, Any]:
    seed_agents_if_needed(db)
    agents = db.query(Agent).all()
    return {
        "agents": [
            {
                "id": a.id,
                "name": a.name,
                "role": a.role,
                "responsibility": a.responsibility,
                "status": a.status,
                "completed_tasks": a.completed_tasks,
                "last_execution_at": a.last_execution_at.isoformat() if a.last_execution_at else None,
            }
            for a in agents
        ]
    }


@router.get("/memory")
def list_or_search_memory(
    q: str = Query(default=""),
    category: Optional[str] = Query(default=None),
    user_id: str = Query(default="default_user"),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    items = search_memories(db, query=q, user_id=user_id, category=category or None, limit=30)
    return {"user_id": user_id, "total": len(items), "items": items, "backend": get_memory_backend_status()}


@router.post("/memory")
def create_manual_memory(payload: MemoryCreateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    return store_memory(db, content=payload.content, category=payload.category, user_id=payload.user_id)


@router.delete("/memory/{memory_id}")
def delete_memory_item(
    memory_id: str,
    user_id: str = Query(default="default_user"),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ok = delete_single_memory(db, memory_id=memory_id, user_id=user_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Memory item not found for this user.")
    return {"deleted": True, "id": memory_id}


@router.delete("/memory")
def clear_all_memory(user_id: str = Query(default="default_user"), db: Session = Depends(get_db)) -> Dict[str, Any]:
    count = clear_user_memories(db, user_id=user_id)
    return {"cleared": count, "user_id": user_id}


@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db)) -> Dict[str, Any]:
    seed_agents_if_needed(db)
    tasks = db.query(Task).order_by(desc(Task.created_at)).all()
    agents = db.query(Agent).all()
    execs = db.query(AgentExecution).order_by(desc(AgentExecution.created_at)).limit(100).all()

    total_tasks = len(tasks)
    completed = [t for t in tasks if t.status == "completed"]
    completion_rate = round((len(completed) / total_tasks) * 100.0, 1) if total_tasks else 0.0
    avg_exec_ms = (
        round(sum(t.execution_time_ms for t in completed) / len(completed), 1) if completed else 0.0
    )

    agent_perf = []
    for a in agents:
        a_execs = [e for e in execs if e.agent_id == a.id and e.status == "completed"]
        avg_a_ms = round(sum(e.execution_time for e in a_execs) / len(a_execs), 1) if a_execs else 0.0
        agent_perf.append(
            {
                "agent": a.name.replace(" Agent", ""),
                "agent_id": a.id,
                "completed_tasks": a.completed_tasks,
                "avg_latency_ms": avg_a_ms,
                "status": a.status,
            }
        )

    daily_counts: Dict[str, int] = {}
    for t in tasks:
        day = t.created_at.strftime("%Y-%m-%d") if t.created_at else "unknown"
        daily_counts[day] = daily_counts.get(day, 0) + 1
    daily_series = [{"date": k, "tasks": v} for k, v in sorted(daily_counts.items())[-14:]]

    return {
        "total_tasks": total_tasks,
        "completed_tasks": len(completed),
        "completion_rate": completion_rate,
        "active_agents": sum(1 for a in agents if a.status in ("running", "waiting_approval")),
        "total_agents": len(agents),
        "avg_execution_time_ms": avg_exec_ms,
        "agent_performance": agent_perf,
        "daily_activity": daily_series,
    }


@router.get("/settings")
def get_settings_info(db: Session = Depends(get_db)) -> Dict[str, Any]:
    provider, api_key, _, model_name = settings.resolve_llm_config()
    return {
        "llm_provider": provider,
        "openai_configured": bool(api_key),
        "openai_model": model_name,
        "available_models": ["gpt-4o-mini", "llama-3.1-8b-instant", "llama-3.3-70b-versatile", "gemini-2.0-flash", "gpt-4o"],
        "search_provider": "tavily" if settings.tavily_api_key else "duckduckgo",
        "memory": get_memory_backend_status(),
        "database_dialect": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
        "use_celery": settings.use_celery,
    }


@router.patch("/settings")
def update_settings_info(payload: SettingsUpdateRequest) -> Dict[str, Any]:
    if payload.openai_model:
        settings.openai_model = payload.openai_model.strip()
    provider, api_key, _, model_name = settings.resolve_llm_config()
    return {
        "llm_provider": provider,
        "openai_model": model_name,
        "openai_configured": bool(api_key),
    }
