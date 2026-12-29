"""Standalone FastAPI entry point for NEXUS AI – Multi-Agent Orchestration Platform."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from config.settings import BASE_DIR, settings
from database.db import Base, SessionLocal, engine
from models import db_models  # noqa: F401
from orchestration.workflow import seed_agents_if_needed, set_main_event_loop
from routes.api import router as api_router

FRONTEND_DIST = BASE_DIR / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_agents_if_needed(db)
    set_main_event_loop(asyncio.get_running_loop())
    yield


app = FastAPI(
    title="NEXUS AI – Multi-Agent Orchestration Platform",
    version=settings.version,
    description="Standalone LangGraph + OpenAI + ChromaDB + FastAPI multi-agent orchestration platform.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="nexus-assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        if full_path.startswith(("api/", "docs", "openapi.json")):
            return {"detail": "Not Found"}
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def root_info():
        return {"app": settings.app_name, "docs": "/docs", "health": "/api/health"}
