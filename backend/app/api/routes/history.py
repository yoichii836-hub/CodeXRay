from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ...core.debugging.suggestion_engine import analyze
from ...core.sandbox.resource_limiter import check_trace
from ...database.repositories import history_repository as repo
from ...schemas.schemas import SessionIn
from ..dependencies import get_db

router = APIRouter(prefix="/api/history", tags=["history"])


def _summary(s):
    return {"id": s.id, "title": s.project.name, "step_count": s.step_count,
            "created_at": s.created_at, "has_error": s.error is not None}


def _find(db, session_id):
    session = repo.get(db, session_id)
    if not session:
        raise HTTPException(404, "Session not found")
    return session


@router.get("")
def list_sessions(db: Session = Depends(get_db)):
    return [_summary(s) for s in repo.list_all(db)]


@router.post("", status_code=201)
def save_session(body: SessionIn, db: Session = Depends(get_db)):
    try:
        check_trace(body.steps, body.output)
    except ValueError as exc:
        raise HTTPException(413, str(exc))
    return _summary(repo.create(db, body.model_dump(), analyze(body.code)["issues"]))


@router.get("/{session_id}")
def get_session(session_id: int, db: Session = Depends(get_db)):
    s = _find(db, session_id)
    return {**_summary(s), "code": s.code, "inputs": s.inputs, "output": s.output,
            "error": s.error, "truncated": s.truncated,
            "steps": [f.data for f in s.frames],
            "issues": s.report.issues if s.report else []}


@router.delete("/{session_id}", status_code=204)
def delete_session(session_id: int, db: Session = Depends(get_db)):
    repo.remove(db, _find(db, session_id))


@router.delete("", status_code=204)
def clear_history(db: Session = Depends(get_db)):
    repo.clear(db)
