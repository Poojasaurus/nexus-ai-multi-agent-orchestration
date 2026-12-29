"""Environment configuration loader for standalone NEXUS AI backend."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = Path(os.getenv("NEXUS_DATA_DIR", str(BACKEND_DIR / "data")))
DEFAULT_DATA_DIR.mkdir(parents=True, exist_ok=True)

load_dotenv(BASE_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")


def _normalize_db_url(raw_url: str) -> str:
    # PostgreSQL URLs from Neon/Supabase/Render often start with postgres://; normalize for SQLAlchemy 2 + psycopg3
    if raw_url.startswith("postgres://"):
        return "postgresql+psycopg://" + raw_url[len("postgres://"):]
    if raw_url.startswith("postgresql://") and "+psycopg" not in raw_url:
        return "postgresql+psycopg://" + raw_url[len("postgresql://"):]
    return raw_url


@dataclass
class Settings:
    app_name: str = "NEXUS AI – Multi-Agent Orchestration Platform"
    version: str = "1.2.0"
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8001"))
    database_url: str = _normalize_db_url(
        os.getenv("DATABASE_URL", f"sqlite:///{(DEFAULT_DATA_DIR / 'nexus.db').as_posix()}")
    )
    chroma_persist_dir: str = os.getenv("CHROMA_PERSIST_DIR", str(DEFAULT_DATA_DIR / "chroma_db"))
    chroma_host: str = os.getenv("CHROMA_HOST", "").strip()
    chroma_port: int = int(os.getenv("CHROMA_PORT", "8000"))
    chroma_ssl: bool = os.getenv("CHROMA_SSL", "true").lower() == "true"
    chroma_api_key: str = os.getenv("CHROMA_API_KEY", "").strip()
    cors_origins: tuple[str, ...] = tuple(
        item.strip()
        for item in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5174,http://127.0.0.1:5174,http://localhost:8001,http://127.0.0.1:8001,https://poojasaurus.github.io",
        ).split(",")
        if item.strip()
    )
    # Zero-cost OpenAI-compatible presets (Groq Free / Gemini Free / Ollama) + standard OpenAI support
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "").strip()
    groq_api_key: str = os.getenv("GROQ_API_KEY", "").strip()
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
    openai_base_url: str = os.getenv("OPENAI_BASE_URL", "").strip()
    tavily_api_key: str = os.getenv("TAVILY_API_KEY", "").strip()
    use_celery: bool = os.getenv("USE_CELERY", "false").lower() == "true"
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    def resolve_llm_config(self) -> tuple[str, str, str, str]:
        """Return (provider_name, api_key, base_url, model_name) favoring configured keys without billing."""
        if self.openai_api_key:
            provider = "ollama" if "11434" in self.openai_base_url else "openai_compatible"
            return provider, self.openai_api_key, self.openai_base_url, self.openai_model
        if self.groq_api_key:
            model = self.openai_model
            if not model or model.startswith(("gpt-", "gemini-")):
                model = "llama-3.1-8b-instant"
            return "groq_free_tier", self.groq_api_key, "https://api.groq.com/openai/v1", model
        if self.gemini_api_key:
            model = self.openai_model
            if not model or model.startswith(("gpt-", "llama")):
                model = "gemini-2.0-flash"
            return "gemini_free_tier", self.gemini_api_key, "https://generativelanguage.googleapis.com/v1beta/openai/", model
        return "unconfigured", "", "", self.openai_model


settings = Settings()
