"""Standalone automated tests for NEXUS AI backend, LangGraph workflow, HITL approvals, and ChromaDB memory."""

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

from main import app  # noqa: E402
from orchestration import workflow  # noqa: E402
from config.settings import settings  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_agents_and_missing_key_handling(client: TestClient, monkeypatch):
    h = client.get("/api/health").json()
    assert h["status"] == "ok"
    assert h["memory"]["chromadb_available"] is True

    agents = client.get("/api/agents").json()["agents"]
    assert len(agents) == 6
    assert {a["id"] for a in agents} == {"supervisor", "memory", "research", "analysis", "writer", "reviewer"}

    # With no API key, task creation must fail honestly rather than faking AI execution
    monkeypatch.setattr(settings, "openai_api_key", "")
    res = client.post("/api/tasks", json={"description": "Research Quantum Computing"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "failed"
    assert "OPENAI_API_KEY" in (body["error_message"] or "")


def test_chromadb_user_isolated_memory_lifecycle(client: TestClient):
    m1 = client.post("/api/memory", json={"content": "User alpha uses React and FastAPI", "category": "project_context", "user_id": "alpha"}).json()
    client.post("/api/memory", json={"content": "User beta secret context", "category": "project_context", "user_id": "beta"}).json()

    alpha_list = client.get("/api/memory?q=React&user_id=alpha").json()["items"]
    assert any(item["id"] == m1["id"] for item in alpha_list)
    assert all(item["user_id"] == "alpha" for item in alpha_list)

    del_resp = client.delete(f"/api/memory/{m1['id']}?user_id=alpha")
    assert del_resp.status_code == 200
    client.delete("/api/memory?user_id=beta")


def test_langgraph_orchestration_with_hitl_approval_and_resume(client: TestClient, monkeypatch):
    """Verify Supervisor decomposition, HITL approval pause, Approve resume, and Reviewer/Writer completion."""
    monkeypatch.setattr(settings, "openai_api_key", "sk-test-key")

    def fake_invoke(agent_id: str, user_prompt: str, temperature: float = 0.2) -> str:
        if agent_id == "supervisor" and "Analyze the following user task" in user_prompt:
            return json.dumps({
                "subtasks": ["Check prior memory", "Gather evidence", "Analyze risk", "Write deployment brief"],
                "needs_research": False,
                "sensitive_action": True,
                "approval_summary": "Deploy staging service configuration",
            })
        if agent_id == "research":
            return "Verified findings from test prompt."
        if agent_id == "analysis":
            return "Analysis complete: zero blockers identified."
        if agent_id == "writer":
            return "# Deployment Report\n\n- Step 1: Verified\n- Step 2: Ready"
        if agent_id == "reviewer":
            return "APPROVED: Matches user goal clearly."
        if agent_id == "supervisor":
            return "# Final Approved Report\n\nAll agents completed successfully."
        return "Memory stored."

    monkeypatch.setattr(workflow, "invoke_agent_llm", fake_invoke)

    created = client.post(
        "/api/tasks",
        json={"description": "Deploy the updated microservice report to production", "use_web_search": False, "user_id": "test_runner"},
    ).json()
    task_id = created["id"]

    # Poll until paused for Human Approval
    detail = None
    for _ in range(30):
        detail = client.get(f"/api/tasks/{task_id}").json()
        if detail["status"] in ("waiting_approval", "completed", "failed"):
            break
        time.sleep(0.1)

    assert detail is not None
    assert detail["status"] == "waiting_approval"
    assert any(a["status"] == "pending" for a in detail["approvals"])

    # Approve and verify full pipeline completes cleanly
    client.post(f"/api/tasks/{task_id}/approve", json={"decision": "approved"})
    for _ in range(40):
        detail = client.get(f"/api/tasks/{task_id}").json()
        if detail["status"] in ("completed", "failed"):
            break
        time.sleep(0.1)

    assert detail["status"] == "completed"
    assert "Final Approved Report" in detail["final_result"]
    assert len(detail["executions"]) >= 5

    # Analytics reflects completed tasks cleanly
    an = client.get("/api/analytics").json()
    assert an["completed_tasks"] >= 1
    client.delete("/api/memory?user_id=test_runner")
