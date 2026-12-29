"""Agent definitions, system prompts, and real OpenAI LLM invocation for NEXUS AI."""

from __future__ import annotations

from typing import Any, Dict, List
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from config.settings import settings

AGENT_CATALOG: List[Dict[str, str]] = [
    {
        "id": "supervisor",
        "name": "Supervisor Agent",
        "role": "Orchestration & Delegation Lead",
        "responsibility": "Decomposes complex goals, delegates subtasks, detects approval gates, and consolidates final outputs.",
    },
    {
        "id": "memory",
        "name": "Memory Agent",
        "role": "Vector Context & History Keeper",
        "responsibility": "Retrieves relevant prior project context and stores verified task takeaways isolated per user in ChromaDB.",
    },
    {
        "id": "research",
        "name": "Research Agent",
        "role": "Information & Source Gatherer",
        "responsibility": "Queries real web search tools, organizes factual findings, and cites verified source URLs.",
    },
    {
        "id": "analysis",
        "name": "Analysis Agent",
        "role": "Pattern & Risk Evaluator",
        "responsibility": "Evaluates research findings, highlights trade-offs, identifies patterns, and flags uncertainties.",
    },
    {
        "id": "writer",
        "name": "Writer Agent",
        "role": "Structured Report Author",
        "responsibility": "Transforms verified analysis into clear Markdown documents with headings, bullet points, and tables.",
    },
    {
        "id": "reviewer",
        "name": "Reviewer Agent",
        "role": "Quality & Completeness Auditor",
        "responsibility": "Audits drafts for completeness, consistency, and unsupported claims before final Supervisor sign-off.",
    },
]

SYSTEM_PROMPTS: Dict[str, str] = {
    "supervisor": (
        "You are the Supervisor Agent of NEXUS AI. Your job is to understand user tasks, decompose them into clear "
        "subtasks for specialized agents (Research, Analysis, Writer, Memory, Reviewer), detect if any action is sensitive "
        "or external/consequential requiring Human Approval, and produce final consolidated guidance."
    ),
    "research": (
        "You are the Research Agent of NEXUS AI. Organize verified findings clearly. Cite ONLY exact source URLs "
        "provided in the search results. If search results are empty or offline, explicitly state what could not be retrieved "
        "and never invent URLs, statistics, or citations."
    ),
    "analysis": (
        "You are the Analysis Agent of NEXUS AI. Evaluate collected findings critically, compare key patterns, extract actionable "
        "insights, and clearly highlight gaps, contradictions, or uncertain assumptions."
    ),
    "writer": (
        "You are the Writer Agent of NEXUS AI. Convert analysis into a polished, beginner-readable Markdown report using clean "
        "headings, structured bullet lists, and Markdown tables where helpful. Preserve cited URLs accurately."
    ),
    "memory": (
        "You are the Memory Agent of NEXUS AI. Summarize the essential reusable context and outcomes of this task concisely "
        "so future tasks in the same workspace can build on it without mixing unrelated users' data."
    ),
    "reviewer": (
        "You are the Reviewer Agent of NEXUS AI. Compare the draft report against the original user goal. Verify clarity, "
        "accuracy, and citation integrity. Reply with either 'APPROVED: <brief verification note>' or "
        "'REVISION_NEEDED: <specific missing points>'."
    ),
}


class MissingAPIKeyError(RuntimeError):
    """Raised cleanly when no LLM API key is configured so execution never fakes AI results."""


def build_chat_model(temperature: float = 0.2) -> ChatOpenAI:
    provider, api_key, base_url, model_name = settings.resolve_llm_config()
    if not api_key:
        raise MissingAPIKeyError(
            "No LLM API key configured. Add a free-tier GROQ_API_KEY, GEMINI_API_KEY, local Ollama URL, "
            "or OPENAI_API_KEY to NEXUS-AI/.env to execute AI agents."
        )
    kwargs: Dict[str, Any] = {
        "model": model_name,
        "api_key": api_key,
        "temperature": temperature,
        "timeout": 45,
        "max_retries": 2,
    }
    if base_url:
        kwargs["base_url"] = base_url
    return ChatOpenAI(**kwargs)


def invoke_agent_llm(agent_id: str, user_prompt: str, temperature: float = 0.2) -> str:
    """Call OpenAI via LangChain with the specified agent's isolated system prompt."""
    llm = build_chat_model(temperature=temperature)
    sys_prompt = SYSTEM_PROMPTS[agent_id]
    response = llm.invoke([SystemMessage(content=sys_prompt), HumanMessage(content=user_prompt)])
    return str(response.content).strip()
