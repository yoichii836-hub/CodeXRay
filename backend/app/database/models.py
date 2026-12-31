from datetime import datetime, timezone

from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class CodeProject(Base):
    __tablename__ = "code_projects"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    language: Mapped[str] = mapped_column(String(20), default="python")
    created_at: Mapped[str] = mapped_column(default=now)


class ExecutionSession(Base):
    __tablename__ = "execution_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("code_projects.id"))
    code: Mapped[str] = mapped_column(Text)
    inputs: Mapped[str] = mapped_column(Text, default="")
    output: Mapped[str] = mapped_column(Text, default="")
    error: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    truncated: Mapped[str | None] = mapped_column(nullable=True)
    step_count: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[str] = mapped_column(default=now)
    project: Mapped[CodeProject] = relationship()
    frames: Mapped[list["ExecutionFrame"]] = relationship(
        cascade="all, delete-orphan", order_by="ExecutionFrame.position")
    report: Mapped["DebugReport | None"] = relationship(cascade="all, delete-orphan")


class ExecutionFrame(Base):
    __tablename__ = "execution_frames"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("execution_sessions.id", ondelete="CASCADE"), index=True)
    position: Mapped[int]
    data: Mapped[dict] = mapped_column(JSON)


class DebugReport(Base):
    __tablename__ = "debug_reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("execution_sessions.id", ondelete="CASCADE"), unique=True)
    issues: Mapped[list] = mapped_column(JSON)


class LearningProgress(Base):
    __tablename__ = "learning_progress"
    lesson_id: Mapped[str] = mapped_column(String(60), primary_key=True)
    completed_at: Mapped[str] = mapped_column(default=now)


class ApplicationSetting(Base):
    __tablename__ = "application_settings"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[str] = mapped_column(String(200))
