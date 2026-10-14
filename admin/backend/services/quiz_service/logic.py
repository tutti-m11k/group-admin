from __future__ import annotations
import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from fastapi import HTTPException
from models import Quiz, QuizAttempt
from utils.logger import logger


def _as_dict(item):
    if hasattr(item, "model_dump"):
        return item.model_dump()
    if isinstance(item, dict):
        return item
    # Fallback to best-effort
    return dict(item)


def _normalize_items(raw_items: list[dict]) -> list[dict]:
    normalized: list[dict] = []
    for it in raw_items:
        q = it.get("question")
        answers = it.get("answers", []) or []
        ci = it.get("correct_index")
        if answers:
            try:
                ci_int = int(ci) if ci is not None else 0
            except Exception:
                ci_int = 0
            if not (0 <= ci_int < len(answers)):
                ci_int = 0
            ci = ci_int
        else:
            ci = None
        normalized.append({"question": q, "answers": answers, "correct_index": ci})
    return normalized


def _dump_items(items) -> str:
    raw = [_as_dict(i) for i in items]
    norm = _normalize_items(raw)
    return json.dumps(norm, ensure_ascii=False)


def _load_items(s: str):
    try:
        raw = json.loads(s or "[]")
        # normalize for backward compatibility
        return _normalize_items(raw)
    except Exception:
        return []


def create_quiz(data, db: Session):
    q = Quiz(title=data.title, content=_dump_items(data.items), active=bool(data.active))
    db.add(q)
    db.commit()
    db.refresh(q)
    logger.info("Quiz created id=%s title=%s", q.id, q.title)
    return q


def list_quizzes(db: Session):
    return db.query(Quiz).order_by(Quiz.id.desc()).all()


def list_active_quizzes(db: Session):
    return db.query(Quiz).filter(Quiz.active.is_(True)).order_by(Quiz.id.desc()).all()


def get_quiz(quiz_id: int, db: Session):
    q = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not q:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return q


def update_quiz(quiz_id: int, data, db: Session):
    q = get_quiz(quiz_id, db)
    upd = data.model_dump(exclude_unset=True)
    if "items" in upd:
        q.content = _dump_items(upd.pop("items"))
    for k, v in upd.items():
        setattr(q, k, v)
    db.commit()
    db.refresh(q)
    logger.info("Quiz updated id=%s", quiz_id)
    return q


def delete_quiz(quiz_id: int, db: Session):
    q = get_quiz(quiz_id, db)
    db.delete(q)
    db.commit()
    logger.info("Quiz deleted id=%s", quiz_id)
    return {"deleted": True, "id": quiz_id}


def get_user_last_answered_count(user_id: int, quiz_id: int, db: Session) -> int:
    """Return how many questions the user answered last time for the quiz."""
    att = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user_id, QuizAttempt.quiz_id == quiz_id)
        .first()
    )
    return int(att.answered_count) if att else 0


def set_user_last_answered_count(user_id: int, quiz_id: int, answered_count: int, db: Session) -> int:
    """Upsert user's last answered count for a quiz. Returns the stored count."""
    att = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user_id, QuizAttempt.quiz_id == quiz_id)
        .first()
    )
    if att is None:
        att = QuizAttempt(
            user_id=user_id,
            quiz_id=quiz_id,
            answered_count=answered_count,
            updated_at=datetime.now(timezone.utc),
        )
        db.add(att)
    else:
        att.answered_count = answered_count
        att.updated_at = datetime.now(timezone.utc)
    db.commit()
    return int(att.answered_count)
