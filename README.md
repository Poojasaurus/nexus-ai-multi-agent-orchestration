<div align="center">

# NEXUS AI

### **Intelligence, Orchestrated.**

[![GitHub CI](https://img.shields.io/github/actions/workflow/status/Poojasaurus/nexus-ai-multi-agent-orchestration/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/Poojasaurus/nexus-ai-multi-agent-orchestration/actions)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-7C3AED?style=flat-square)](https://langchain-ai.github.io/langgraph/)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector_Memory-2563EB?style=flat-square)](https://www.trychroma.com/)

**Live Application (HTTPS):** https://buying-opponents-takes-theories.trycloudflare.com  
**One-Click Cloud Host (Render Docker Blueprint):** https://render.com/deploy?repo=https://github.com/Poojasaurus/nexus-ai-multi-agent-orchestration

</div>

---

## 1. Project Overview & Problem Statement

Single-prompt LLM interactions struggle to simultaneously plan subtasks, execute live research with verified URLs, analyze trade-offs, retrieve historical project memory, draft structured reports, review quality, and enforce human-in-the-loop safety checks.

**NEXUS AI** solves this by orchestrating **six specialized AI agents** inside an explicit **LangGraph `StateGraph`** backed by **FastAPI**, **OpenAI**, **ChromaDB vector memory**, and **SQLite / PostgreSQL** persistence—wrapped in a dark-mode AI SaaS interface inspired by Linear and modern developer consoles.

---

## 2. Features

- **Supervisor-Led Delegation:** Decomposes complex tasks into structured subtasks and routes across specialized agents.
- **Six Specialized Agents:** `Supervisor`, `Memory`, `Research`, `Analysis`, `Writer`, and `Reviewer`, each with an isolated system prompt, status indicator, and persisted execution log.
- **Grounded Web Search:** Integrates Tavily API or keyless DuckDuckGo (`duckduckgo-search`) without fabricating URLs.
- **Human-in-the-Loop Approvals:** Automatically pauses sensitive or consequential workflows (`waiting_approval`) until an operator clicks **Approve & Resume** or **Reject**.
- **ChromaDB Vector Memory Center:** Stores user-scoped task summaries and supports semantic search, single-item deletion, and full memory reset.
- **Real-Time Progress & Analytics:** Streams step updates via Server-Sent Events (`/api/tasks/{task_id}/stream`) and renders Recharts dashboards from real SQLite/PostgreSQL records.
- **Honest Failure Reporting:** Never simulates AI execution if `OPENAI_API_KEY` is missing or an upstream call fails.

---

## 3. Application Screenshots

| Landing Page | Orchestration Dashboard |
| :---: | :---: |
| ![NEXUS AI Landing](docs/screenshots/landing.png) | ![NEXUS AI Dashboard](docs/screenshots/dashboard.png) |

| AI Workspace | Interactive Agent Network | Mobile Responsive |
| :---: | :---: | :---: |
| ![NEXUS AI Workspace](docs/screenshots/workspace.png) | ![NEXUS AI Agent Network](docs/screenshots/network.png) | ![NEXUS AI Mobile](docs/screenshots/mobile.png) |

---

## 4. Architecture & Multi-Agent Workflow

```mermaid
flowchart TD
    UI["React + Vite + Tailwind UI"] -->|REST & SSE| API["FastAPI Backend (backend/main.py)"]
    API --> LG["LangGraph StateGraph (orchestration/workflow.py)"]
    LG --> SUP1["1. Supervisor Agent (Plan & Gate Check)"]
    SUP1 --> MEM1["2. Memory Agent (ChromaDB Query)"]
    MEM1 -->|Sensitive Action| HITL["Human Approval Gate (Approve / Reject)"]
    MEM1 -->|Standard Task| RES["3. Research Agent (Tavily / DuckDuckGo)"]
    HITL -->|Approved| RES
    RES --> ANA["4. Analysis Agent (Insights & Gaps)"]
    ANA --> WRI["5. Writer Agent (Markdown Report)"]
    WRI --> REV["6. Reviewer Agent (Audit)"]
    REV -->|Revision Needed| WRI
    REV -->|Approved| SUP2["Supervisor Final Review"]
    SUP2 --> MEM2["Memory Agent (Store in ChromaDB + SQLite)"]
    API --> DB["SQLite / PostgreSQL (models/db_models.py)"]
```

---

## 5. Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, Lucide React
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2 (`sqlite` locally / `postgresql+psycopg` in production)
- **AI & Orchestration:** LangGraph, LangChain, OpenAI Chat API (`langchain-openai`), Tavily / DuckDuckGo Search
- **Vector Memory:** ChromaDB (`chromadb.PersistentClient`) isolated per `user_id`
- **Optional Async Queue:** Celery + Redis toggle (`USE_CELERY=false` by default)

---

## 6. Local Installation & Running

### 1. Environment Variables
Copy `.env.example` to `.env` inside the root `NEXUS-AI/` directory:
```env
OPENAI_API_KEY=sk-your-openai-key
OPENAI_MODEL=gpt-4o-mini
TAVILY_API_KEY=                # optional; uses DuckDuckGo fallback if empty
```

### 2. Run Backend
```bash
cd backend
python -m venv ../.venv
../.venv/Scripts/activate       # or: source ../.venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001
```

### 3. Run or Build Frontend
```bash
cd frontend
npm install
npm run build     # FastAPI automatically serves frontend/dist at http://localhost:8001
# or for Vite dev server with proxy: npm run dev (http://localhost:5174)
```

### 4. Run Automated Tests
```bash
cd backend
pytest -v tests/test_nexus.py
```

---

## 7. Production Deployment

### Option A: Single-Service Docker / Render (Recommended)
1. Use the included [`Dockerfile`](Dockerfile) and [`render.yaml`](render.yaml) (or click the **One-Click Render Blueprint** link at the top).
2. Add `OPENAI_API_KEY` (and `DATABASE_URL` if using external/Render PostgreSQL) as environment secrets in Render.
3. Render automatically runs `/api/health` checks and serves both the built React frontend and FastAPI API over HTTPS.

### Option B: Split Frontend (Vercel / Netlify) + Backend (Render / Railway)
1. Deploy `frontend/` to **Vercel** (`frontend/vercel.json`) or **Netlify** (`netlify.toml`) and set `VITE_API_BASE_URL=https://your-backend.onrender.com`.
2. Deploy the Docker/FastAPI backend (`Dockerfile` / `render.yaml`) to **Render** or **Railway**, setting:
   - `OPENAI_API_KEY` (your OpenAI secret)
   - `DATABASE_URL` (PostgreSQL URI for persistent SQL records across restarts)
   - `CHROMA_HOST`, `CHROMA_PORT`, `CHROMA_API_KEY` (for persistent remote ChromaDB, or mount `/var/data` persistent disk on paid plans)
   - `CORS_ORIGINS=https://your-app.vercel.app`

---

## 8. API Documentation

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/api/tasks` | Create a multi-agent task and start LangGraph orchestration |
| `GET` | `/api/tasks` | Search, filter, and list persisted tasks |
| `GET` | `/api/tasks/{task_id}` | Retrieve full task details, agent trace logs, and approvals |
| `GET` | `/api/tasks/{task_id}/pdf` | Export a formatted ReportLab PDF report for any task |
| `GET` | `/api/tasks/{task_id}/stream` | Server-Sent Events stream for real-time agent updates |
| `POST` | `/api/tasks/{task_id}/cancel` | Stop an active task |
| `POST` | `/api/tasks/{task_id}/approve` | Submit `approved` or `rejected` for a pending Human Approval gate |
| `GET` | `/api/agents` / `/api/agents/status` | Live state of all 6 agents |
| `GET` / `POST` / `DELETE` | `/api/memory` | Semantic ChromaDB search, creation, single delete, or clear per user |
| `GET` | `/api/analytics` | Real task counts, completion rates, agent latencies & daily trends |
| `GET` / `PATCH` | `/api/settings` | Inspect API status and configure active OpenAI model |
| `GET` | `/api/health` | Service health check, database dialect, and ChromaDB readiness |

*(Swagger OpenAPI documentation is available at `/docs`.)*

---

## 9. Future Improvements

- Multi-user JWT authentication and role-based workspace teams.
- Parallel fan-out tool calling across multiple Research Agent branches.
- Distributed Celery + Redis worker scaling for high-concurrency queues.
- Role-based multi-tenant team permissions and audit exports.
