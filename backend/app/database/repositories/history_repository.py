from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..models import CodeProject, DebugReport, ExecutionFrame, ExecutionSession


def create(db: Session, data: dict, issues: list) -> ExecutionSession:
    name = data.pop("title").strip() or "Untitled"
    steps = data.pop("steps")
    project = db.scalar(select(CodeProject).where(CodeProject.name == name)) or CodeProject(name=name)
    session = ExecutionSession(
        project=project, step_count=len(steps),
        frames=[ExecutionFrame(position=i, data=s) for i, s in enumerate(steps)],
        report=DebugReport(issues=issues), **data)
    db.add(session)
    db.commit()
    return session


def list_all(db: Session):
    return db.scalars(select(ExecutionSession).order_by(ExecutionSession.id.desc()).limit(200)).all()


def get(db: Session, session_id: int):
    return db.get(ExecutionSession, session_id)


def remove(db: Session, session: ExecutionSession) -> None:
    db.delete(session)
    db.commit()


def clear(db: Session) -> None:
    for table in (ExecutionFrame, DebugReport, ExecutionSession, CodeProject):
        db.execute(delete(table))
    db.commit()
