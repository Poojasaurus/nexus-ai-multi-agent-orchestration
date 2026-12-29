<div align="center">

# NEXUS AI

### **Intelligence, Orchestrated.**

[![GitHub CI](https://img.shields.io/github/actions/workflow/status/Poojasaurus/nexus-ai-multi-agent-orchestration/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/Poojasaurus/nexus-ai-multi-agent-orchestration/actions)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-7C3AED?style=flat-square)](https://langchain-ai.github.io/langgraph/)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector_Memory-2563EB?style=flat-square)](https://www.trychroma.com/)

**Live Portfolio Frontend (₹0 GitHub Pages):** https://poojasaurus.github.io/nexus-ai-multi-agent-orchestration/  
**One-Click Zero-Cost Backend (Render Free Docker Blueprint):** https://render.com/deploy?repo=https://github.com/Poojasaurus/nexus-ai-multi-agent-orchestration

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

### 1. Environment Variables (₹0 / Free Tier Supported)
Copy `.env.example` to `.env` inside the root `NEXUS-AI/` directory. You can use a **100% free-tier LLM provider** (no paid OpenAI credits needed):
```env
# Option A: Groq Free Tier (Recommended - ₹0, no credit card)
GROQ_API_KEY=gsk_your_free_groq_key
OPENAI_MODEL=llama-3.1-8b-instant

# Option B: Google Gemini AI Studio Free Tier (₹0)
# GEMINI_API_KEY=AIza_your_free_gemini_key
# OPENAI_MODEL=gemini-2.0-flash

# Option C: Local Ollama (100% offline & free) or OpenAI
# OPENAI_API_KEY=ollama
# OPENAI_BASE_URL=http://localhost:11434/v1
# OPENAI_MODEL=llama3.2

TAVILY_API_KEY=                # optional; uses DuckDuckGo keyless search if empty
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

## 7. Strictly Zero-Cost (₹0) Deployment Architecture

NEXUS AI is configured so you can showcase the platform online at **₹0 cost with zero credit card required**:

### Option A: 24/7 Permanent Frontend on GitHub Pages (Already Configured — ₹0)
- **URL:** `https://poojasaurus.github.io/nexus-ai-multi-agent-orchestration/`
- Automatically built and deployed on every push to `main` via `.github/workflows/deploy-pages.yml` (`GITHUB_PAGES=true`).
- Open **Settings → Backend API Endpoint** inside the deployed site to connect any running FastAPI backend URL (Render Free, Hugging Face Spaces Free, or a local tunnel), stored locally in your browser (`localStorage`).

### Option B: Zero-Cost Backend Hosting (No Credit Card Required)
1. **Render Free Docker Web Service (`plan: free` in `render.yaml`)**
   - Click the **One-Click Zero-Cost Backend** link at the top, sign in to Render with GitHub, and deploy (`plan: free`).
   - Add either `GROQ_API_KEY` or `GEMINI_API_KEY` (free tier) in Render Environment Variables.
   - Copy your Render URL (`https://<your-service>.onrender.com`) and paste it into the GitHub Pages **Settings → Backend API Endpoint** field (or use the Render URL directly since FastAPI also serves the bundled React frontend).
2. **Hugging Face Spaces Free CPU Basic (`₹0`)**
   - Create a free Docker Space pointing to this repository's `Dockerfile` (`PORT=7860`, 2 vCPU / 16 GB RAM free).

### Free-Tier Hosting Limitations (Important)
| Component | Zero-Cost Limit / Behavior | Paid Upgrade Needed For |
| :--- | :--- | :--- |
| **GitHub Pages (Frontend)** | Static UI hosting only (24/7 online, ₹0) | Requires connecting an external FastAPI URL for live AI tasks |
| **Render Free Web Service** | Sleeps after **15 min inactivity** (~30–60s cold start), 512 MB RAM, **ephemeral disk** (local SQLite/ChromaDB reset on restart) | Always-on uptime + persistent SQLite/Chroma disk (`$7/mo` Starter + Disk) |
| **Free Database Persistence** | Connect an external free Postgres URI (`DATABASE_URL` via Neon/Supabase free tier) | Managed Render PostgreSQL after free trial expires |
| **LLM Inference** | Groq / Gemini AI Studio free tiers have per-minute rate limits | Higher rate limits or GPT-4o paid usage |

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
