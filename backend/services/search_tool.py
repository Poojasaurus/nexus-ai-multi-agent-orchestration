"""Real web search service for the Research Agent (Tavily API or DuckDuckGo fallback).

Never fabricates URLs or search results when offline or rate-limited.
"""

from __future__ import annotations

from typing import Any, Dict, List
import httpx

from config.settings import settings


def run_web_search(query: str, max_results: int = 5) -> Dict[str, Any]:
    """Query Tavily (if key configured) or DuckDuckGo and return verified snippets + URLs."""
    clean_query = query.strip()[:300]
    if not clean_query:
        return {"provider": "none", "results": [], "error": "Empty search query."}

    # 1. Preferred: Tavily Search API if TAVILY_API_KEY is configured
    if settings.tavily_api_key:
        try:
            resp = httpx.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": settings.tavily_api_key,
                    "query": clean_query,
                    "max_results": max_results,
                    "include_answer": False,
                },
                timeout=15.0,
            )
            resp.raise_for_status()
            data = resp.json()
            items: List[Dict[str, str]] = [
                {
                    "title": str(r.get("title", "")),
                    "url": str(r.get("url", "")),
                    "snippet": str(r.get("content", ""))[:450],
                }
                for r in data.get("results", [])
                if r.get("url")
            ]
            return {"provider": "tavily", "results": items, "error": None}
        except Exception as exc:
            # Fall through to DuckDuckGo if Tavily call fails
            tavily_err = str(exc)
        else:
            tavily_err = None
    else:
        tavily_err = None

    # 2. Keyless Fallback: DuckDuckGo Search
    try:
        from duckduckgo_search import DDGS

        with DDGS() as ddgs:
            raw = list(ddgs.text(clean_query, max_results=max_results))
        items = [
            {
                "title": str(r.get("title", "")),
                "url": str(r.get("href", "")),
                "snippet": str(r.get("body", ""))[:450],
            }
            for r in raw
            if r.get("href")
        ]
        return {"provider": "duckduckgo", "results": items, "error": None}
    except Exception as exc:
        err_msg = f"Search unavailable ({exc})"
        if tavily_err:
            err_msg = f"Tavily error: {tavily_err}; {err_msg}"
        return {"provider": "unavailable", "results": [], "error": err_msg}
