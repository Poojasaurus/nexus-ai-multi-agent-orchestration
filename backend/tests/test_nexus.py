"""Comprehensive production-readiness test suite for NEXUS AI:
1. Missing OPENAI_API_KEY fails honestly (zero fabricated results)
2. User-isolated ChromaDB vector memory persistence, retrieval, deletion & clear
3. Standard 6-agent LangGraph delegation without HITL pause (Supervisor, Memory, Research, Analysis, Writer, Reviewer)
4. Sensitive action Human-in-the-Loop Approval pause, Approve resume & Reject cancellation
5. Task History search, status filtering & ReportLab PDF export verification
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.settings import settings  # noqa: E402
from main import app  # noqa: E402
from orchestration import workflow  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _wait_for_task_status(client: TestClient, task_id: str, targets: tuple[str, ...], timeout_steps: int = 50) -> dict:
    detail = {}
    for _ in range(timeout_steps):
        detail = client.get(f"/api/tasks/{task_id}").json()
        if detail.get("status") in targets:
            return detail
        time.sleep(0.08)
    return detail


def test_health_agents_and_missing_key_handling(client: TestClient, monkeypatch):
    h = client.get("/api/health").json()
    assert h["status"] == "ok"
    assert h["memory"]["chromadb_available"] is True

    agents = client.get("/api/agents").json()["agents"]
    assert len(agents) == 6
    assert {a["id"] for a in agents} == {"supervisor", "memory", "research", "analysis", "writer", "reviewer"}

    monkeypatch.setattr(settings, "openai_api_key", "")
    monkeypatch.setattr(settings, "groq_api_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    res = client.post("/api/tasks", json={"description": "Research Quantum Computing"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "failed"
    assert "OPENAI_API_KEY" in (body["error_message"] or "")


def test_zero_cost_llm_provider_resolution(monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", "")
    monkeypatch.setattr(settings, "groq_api_key", "gsk_test_free_key")
    monkeypatch.setattr(settings, "gemini_api_key", "")
    monkeypatch.setattr(settings, "openai_model", "gpt-4o-mini")
    provider, key, base_url, model = settings.resolve_llm_config()
    assert provider == "groq_free_tier"
    assert key == "gsk_test_free_key"
    assert "api.groq.com" in base_url
    assert model == "llama-3.1-8b-instant"

    monkeypatch.setattr(settings, "groq_api_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "AIza_test_free_key")
    monkeypatch.setattr(settings, "openai_model", "llama-3.1-8b-instant")
    provider, key, base_url, model = settings.resolve_llm_config()
    assert provider == "gemini_free_tier"
    assert key == "AIza_test_free_key"
    assert "generativelanguage.googleapis.com" in base_url
    assert model == "gemini-2.0-flash"


def test_chromadb_user_isolated_memory_lifecycle(client: TestClient):
    m1 = client.post("/api/memory", json={"content": "User alpha uses React and FastAPI", "category": "project_context", "user_id": "alpha"}).json()
    client.post("/api/memory", json={"content": "User beta secret context", "category": "project_context", "user_id": "beta"}).json()

    alpha_list = client.get("/api/memory?q=React&user_id=alpha").json()["items"]
    assert any(item["id"] == m1["id"] for item in alpha_list)
    assert all(item["user_id"] == "alpha" for item in alpha_list)

    del_resp = client.delete(f"/api/memory/{m1['id']}?user_id=alpha")
    assert del_resp.status_code == 200
    client.delete("/api/memory?user_id=beta")


def test_all_six_agents_langgraph_delegation_history_and_pdf_export(client: TestClient, monkeypatch):
    """Execute all 6 agents through compiled LangGraph StateGraph + Reviewer revision + PDF export + History search."""
    monkeypatch.setattr(settings, "openai_api_key", "sk-test-key")
    reviewer_calls = {"count": 0}

    def fake_invoke(agent_id: str, user_prompt: str, temperature: float = 0.2) -> str:
        if agent_id == "supervisor" and "Analyze the following user task" in user_prompt:
            return json.dumps({
                "subtasks": ["Recall memory", "Search AI trends", "Synthesize patterns", "Draft & review report"],
                "needs_research": True,
                "sensitive_action": False,
                "approval_summary": "",
            })
        if agent_id == "research":
            return "Research Agent findings on LangGraph, RAG, and multi-agent architectures."
        if agent_id == "analysis":
            return "Analysis Agent comparison: modular delegation improves traceability."
        if agent_id == "writer":
            return "# Generative AI Report\n\n## Findings\n- Multi-agent orchestration improves quality."
        if agent_id == "reviewer":
            reviewer_calls["count"] += 1
            if reviewer_calls["count"] == 1:
                return "REVISION_NEEDED: Add a concise summary table."
            return "APPROVED: Complete and grounded."
        if agent_id == "supervisor":
            return "# Final Consolidated Generative AI Report\n\n- Executive Overview verified by Reviewer."
        return "Summary saved."

    monkeypatch.setattr(workflow, "invoke_agent_llm", fake_invoke)
    monkeypatch.setattr(
        workflow,
        "run_web_search",
        lambda q, max_results=5: {
            "provider": "duckduckgo",
            "results": [{"title": "Agentic AI Guide", "url": "https://example.org/agents", "snippet": "LangGraph state machine patterns."}],
            "error": None,
        },
    )

    created = client.post(
        "/api/tasks",
        json={"description": "Research trends in Generative AI and prepare a report", "user_id": "runner_6ag"},
    ).json()
    task_id = created["id"]

    detail = _wait_for_task_status(client, task_id, ("completed", "failed"), timeout_steps=60)
    assert detail["status"] == "completed"
    assert "Final Consolidated Generative AI Report" in detail["final_result"]

    executed_agents = {ex["agent_id"] for ex in detail["executions"]}
    assert executed_agents == {"supervisor", "memory", "research", "analysis", "writer", "reviewer"}
    assert reviewer_calls["count"] == 2  # Verified conditional revision routing!

    # Task History search & status filtering
    hist = client.get("/api/tasks?search=Generative%20AI&status=completed").json()
    assert any(item["id"] == task_id for item in hist["items"])

    # Real ReportLab PDF export endpoint
    pdf_resp = client.get(f"/api/tasks/{task_id}/pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")
    assert len(pdf_resp.content) > 1200

    # Memory Agent automatically persisted task outcome in ChromaDB + SQLite
    mem = client.get("/api/memory?q=Generative%20AI&user_id=runner_6ag").json()
    assert mem["total"] >= 1
    client.delete("/api/memory?user_id=runner_6ag")


def test_hitl_approval_pause_approve_and_reject(client: TestClient, monkeypatch):
    """Verify sensitive actions pause at Approval Gate, resume on Approve, and cancel on Reject."""
    monkeypatch.setattr(settings, "openai_api_key", "sk-test-key")

    def fake_invoke(agent_id: str, user_prompt: str, temperature: float = 0.2) -> str:
        if agent_id == "supervisor" and "Analyze the following user task" in user_prompt:
            return json.dumps({
                "subtasks": ["Verify preconditions", "Deploy update"],
                "needs_research": False,
                "sensitive_action": True,
                "approval_summary": "Deploy production configuration",
            })
        if agent_id == "reviewer":
            return "APPROVED: Ready."
        if agent_id == "supervisor":
            return "Final Approved Deliverable."
        return f"Output from {agent_id}"

    monkeypatch.setattr(workflow, "invoke_agent_llm", fake_invoke)

    # 1. Approve flow
    t1 = client.post(
        "/api/tasks",
        json={"description": "Deploy service changes to production", "use_web_search": False, "user_id": "hitl_u"},
    ).json()
    d1 = _wait_for_task_status(client, t1["id"], ("waiting_approval", "completed", "failed"))
    assert d1["status"] == "waiting_approval"

    client.post(f"/api/tasks/{t1['id']}/approve", json={"decision": "approved"})
    d1_done = _wait_for_task_status(client, t1["id"], ("completed", "failed"))
    assert d1_done["status"] == "completed"

    # 2. Reject flow
    t2 = client.post(
        "/api/tasks",
        json={"description": "Delete staging records from database", "use_web_search": False, "user_id": "hitl_u"},
    ).json()
    d2 = _wait_for_task_status(client, t2["id"], ("waiting_approval", "completed", "failed"))
    assert d2["status"] == "waiting_approval"

    rej = client.post(f"/api/tasks/{t2['id']}/approve", json={"decision": "rejected"}).json()
    assert rej["status"] == "cancelled"
    assert "Rejected" in (rej["error_message"] or "")
    client.delete("/api/memory?user_id=hitl_u")
