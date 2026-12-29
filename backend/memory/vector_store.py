"""ChromaDB vector memory manager isolated per user_id and synchronized with SQLite."""

from __future__ import annotations

import logging
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import desc
from sqlalchemy.orm import Session

from config.settings import settings
from models.db_models import Memory

logger = logging.getLogger("nexus.memory")

_chroma_client = None
_chroma_collection = None
_chroma_error: Optional[str] = None


def _get_collection():
    global _chroma_client, _chroma_collection, _chroma_error
    if _chroma_collection is not None:
        return _chroma_collection, None
    try:
        import chromadb

        if settings.chroma_host:
            headers = {"Authorization": f"Bearer {settings.chroma_api_key}"} if settings.chroma_api_key else None
            _chroma_client = chromadb.HttpClient(
                host=settings.chroma_host,
                port=settings.chroma_port,
                ssl=settings.chroma_ssl,
                headers=headers,
            )
        else:
            persist_path = Path(settings.chroma_persist_dir)
            persist_path.mkdir(parents=True, exist_ok=True)
            _chroma_client = chromadb.PersistentClient(path=str(persist_path))
        _chroma_collection = _chroma_client.get_or_create_collection(
            name="nexus_project_memory",
            metadata={"description": "User-scoped long-term vector memory for NEXUS AI"},
        )
        _chroma_error = None
        return _chroma_collection, None
    except Exception as exc:
        _chroma_error = f"ChromaDB unavailable ({exc}); using SQLite text fallback."
        logger.warning(_chroma_error)
        return None, _chroma_error


def get_memory_backend_status() -> Dict[str, Any]:
    col, err = _get_collection()
    return {
        "chromadb_available": col is not None,
        "mode": "remote_http" if settings.chroma_host else "local_persistent",
        "persist_dir": settings.chroma_persist_dir,
        "count": col.count() if col is not None else 0,
        "error": err,
    }


def store_memory(
    db: Session,
    content: str,
    category: str = "task_context",
    user_id: str = "default_user",
    task_id: Optional[str] = None,
) -> Dict[str, Any]:
    mem_id = f"mem_{uuid.uuid4().hex[:10]}"
    clean_content = content.strip()

    row = Memory(
        id=mem_id,
        user_id=user_id,
        task_id=task_id,
        content=clean_content,
        category=category,
    )
    db.add(row)
    db.commit()

    col, _ = _get_collection()
    if col is not None:
        try:
            col.add(
                ids=[mem_id],
                documents=[clean_content],
                metadatas=[{"user_id": user_id, "category": category, "task_id": task_id or ""}],
            )
        except Exception as exc:
            logger.warning("Chroma add failed: %s", exc)

    return {
        "id": mem_id,
        "user_id": user_id,
        "task_id": task_id,
        "category": category,
        "content": clean_content,
        "created_at": row.created_at.isoformat() if row.created_at else "",
    }


def search_memories(
    db: Session,
    query: str = "",
    user_id: str = "default_user",
    category: Optional[str] = None,
    limit: int = 12,
) -> List[Dict[str, Any]]:
    clean_q = query.strip()
    col, _ = _get_collection()

    if clean_q and col is not None and col.count() > 0:
        try:
            where_filter: Dict[str, Any] = {"user_id": user_id}
            if category:
                where_filter = {"$and": [{"user_id": user_id}, {"category": category}]}
            res = col.query(
                query_texts=[clean_q],
                n_results=min(limit, col.count()),
                where=where_filter,
            )
            ids = (res.get("ids") or [[]])[0]
            docs = (res.get("documents") or [[]])[0]
            metas = (res.get("metadatas") or [[]])[0]
            dists = (res.get("distances") or [[]])[0]
            results = []
            for idx, mid in enumerate(ids):
                meta = metas[idx] if idx < len(metas) else {}
                dist = float(dists[idx]) if idx < len(dists) else None
                results.append(
                    {
                        "id": mid,
                        "user_id": meta.get("user_id", user_id),
                        "task_id": meta.get("task_id") or None,
                        "category": meta.get("category", "task_context"),
                        "content": docs[idx] if idx < len(docs) else "",
                        "relevance_distance": round(dist, 4) if dist is not None else None,
                    }
                )
            if results:
                return results
        except Exception as exc:
            logger.warning("Chroma semantic query fallback: %s", exc)

    # SQLite filtered lookup (default listing or substring search)
    q = db.query(Memory).filter(Memory.user_id == user_id)
    if category:
        q = q.filter(Memory.category == category)
    if clean_q:
        q = q.filter(Memory.content.ilike(f"%{clean_q}%"))
    rows = q.order_by(desc(Memory.created_at)).limit(limit).all()
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "task_id": r.task_id,
            "category": r.category,
            "content": r.content,
            "created_at": r.created_at.isoformat() if r.created_at else "",
            "relevance_distance": None,
        }
        for r in rows
    ]


def delete_single_memory(db: Session, memory_id: str, user_id: str = "default_user") -> bool:
    row = db.query(Memory).filter(Memory.id == memory_id, Memory.user_id == user_id).first()
    if not row:
        return False
    db.delete(row)
    db.commit()

    col, _ = _get_collection()
    if col is not None:
        try:
            col.delete(ids=[memory_id])
        except Exception:
            pass
    return True


def clear_user_memories(db: Session, user_id: str = "default_user") -> int:
    rows = db.query(Memory).filter(Memory.user_id == user_id).all()
    deleted_ids = [r.id for r in rows]
    count = len(deleted_ids)
    for r in rows:
        db.delete(r)
    db.commit()

    col, _ = _get_collection()
    if col is not None and deleted_ids:
        try:
            col.delete(ids=deleted_ids)
        except Exception:
            pass
    return count
