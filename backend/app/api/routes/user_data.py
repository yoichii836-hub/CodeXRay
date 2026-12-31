"""Learning progress and application settings."""
from fastapi import APIRouter, Depends, Path
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...database.models import ApplicationSetting, LearningProgress
from ...schemas.schemas import SettingIn
from ..dependencies import get_db

router = APIRouter(prefix="/api", tags=["user data"])
LESSON = Path(pattern=r"^[a-z0-9-]{1,60}$")


@router.get("/progress")
def progress(db: Session = Depends(get_db)):
    return list(db.scalars(select(LearningProgress.lesson_id)))


@router.put("/progress/{lesson_id}", status_code=204)
def complete(lesson_id: str = LESSON, db: Session = Depends(get_db)):
    if not db.get(LearningProgress, lesson_id):
        db.add(LearningProgress(lesson_id=lesson_id))
        db.commit()


@router.get("/settings")
def settings(db: Session = Depends(get_db)):
    return {s.key: s.value for s in db.scalars(select(ApplicationSetting))}


@router.put("/settings/theme", status_code=204)
def set_theme(body: SettingIn, db: Session = Depends(get_db)):
    db.merge(ApplicationSetting(key="theme", value=body.value))
    db.commit()
