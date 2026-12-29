"""Pydantic schemas for NEXUS AI API requests and responses."""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class TaskCreateRequest(BaseModel):
    description: str = Field(min_length=3, max_length=6000)
    title: Optional[str] = Field(default=None, max_length=200)
    user_id: str = Field(default="default_user", max_length=64)
    use_web_search: bool = True
    require_approval_for_sensitive: bool = True


class ApprovalDecisionRequest(BaseModel):
    decision: str = Field(pattern="^(approved|rejected)$")


class SettingsUpdateRequest(BaseModel):
    openai_model: Optional[str] = None
    auto_save_memory: Optional[bool] = None
    default_user_id: Optional[str] = None


class MemoryCreateRequest(BaseModel):
    content: str = Field(min_length=2, max_length=4000)
    category: str = Field(default="manual_note", max_length=64)
    user_id: str = Field(default="default_user", max_length=64)
