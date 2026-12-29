"""SQLAlchemy ORM models for Users, Tasks, Agents, Executions, Memories, and Approvals."""

from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from database.db import Base


def _utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    tasks = relationship("Task", back_populates="user")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(32), default="pending", nullable=False)  # pending | running | waiting_approval | completed | failed | cancelled
    final_result = Column(Text, default="", nullable=False)
    error_message = Column(Text, nullable=True)
    subtasks_json = Column(JSON, default=list, nullable=False)
    agents_involved = Column(JSON, default=list, nullable=False)
    workflow_state_json = Column(JSON, default=dict, nullable=False)
    execution_time_ms = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="tasks")
    executions = relationship(
        "AgentExecution",
        back_populates="task",
        cascade="all, delete-orphan",
        order_by="AgentExecution.created_at",
    )
    approvals = relationship(
        "Approval",
        back_populates="task",
        cascade="all, delete-orphan",
        order_by="Approval.created_at",
    )


class Agent(Base):
    __tablename__ = "agents"

    id = Column(String(64), primary_key=True)
    name = Column(String(100), nullable=False)
    role = Column(String(120), nullable=False)
    responsibility = Column(Text, nullable=False)
    status = Column(String(32), default="idle", nullable=False)  # idle | running | completed | failed | waiting_approval
    completed_tasks = Column(Integer, default=0, nullable=False)
    last_execution_at = Column(DateTime(timezone=True), nullable=True)

    executions = relationship("AgentExecution", back_populates="agent")
    approvals = relationship("Approval", back_populates="agent")


class AgentExecution(Base):
    __tablename__ = "agent_executions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    task_id = Column(String(64), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    agent_id = Column(String(64), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False, index=True)
    input = Column(Text, default="", nullable=False)
    output = Column(Text, default="", nullable=False)
    status = Column(String(32), default="completed", nullable=False)  # running | completed | failed | waiting_approval | skipped
    execution_time = Column(Float, default=0.0, nullable=False)  # milliseconds
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    task = relationship("Task", back_populates="executions")
    agent = relationship("Agent", back_populates="executions")


class Memory(Base):
    __tablename__ = "memories"

    id = Column(String(64), primary_key=True)
    user_id = Column(String(64), default="default_user", nullable=False, index=True)
    task_id = Column(String(64), nullable=True, index=True)
    content = Column(Text, nullable=False)
    category = Column(String(64), default="task_context", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Approval(Base):
    __tablename__ = "approvals"

    id = Column(String(64), primary_key=True)
    task_id = Column(String(64), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    agent_id = Column(String(64), ForeignKey("agents.id", ondelete="CASCADE"), nullable=False)
    action = Column(String(255), nullable=False)
    reason = Column(Text, default="", nullable=False)
    status = Column(String(32), default="pending", nullable=False)  # pending | approved | rejected
    requires_decision = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    decided_at = Column(DateTime(timezone=True), nullable=True)

    task = relationship("Task", back_populates="approvals")
    agent = relationship("Agent", back_populates="approvals")
