from __future__ import annotations
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin, get_current_user
from .schemas import (
    QuizCreate,
    QuizUpdate,
    QuizOutAdmin,
    QuizOutUser,
    QuizListItem,
    QuizListResponse,
    UserQuizListItem,
    UserQuizListResponse,
    UserQuizProgressUpdate,
    UserQuizProgressOut,
)
from .logic import (
    create_quiz,
    list_quizzes,
    list_active_quizzes,
    get_quiz,
    update_quiz,
    delete_quiz,
)
from .logic import _load_items, get_user_last_answered_count, set_user_last_answered_count


admin_router = APIRouter(prefix="/admin/quiz", tags=["Admin Quiz"])
user_router = APIRouter(prefix="/users/quizzes", tags=["User Quizzes"])


def _to_admin_quiz_out(q) -> QuizOutAdmin:
    return QuizOutAdmin(id=q.id, title=q.title, items=_load_items(q.content), active=q.active)


def _to_user_quiz_out(q) -> QuizOutUser:
    raw_items = _load_items(q.content)
    # Strip correct_index for user payload
    safe_items = [{"question": it.get("question"), "answers": it.get("answers", [])} for it in raw_items]
    return QuizOutUser(id=q.id, title=q.title, items=safe_items, active=q.active)


@admin_router.post("", response_model=QuizOutAdmin)
def admin_create_quiz(data: QuizCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    q = create_quiz(data, db)
    return _to_admin_quiz_out(q)


@admin_router.get("", response_model=QuizListResponse)
def admin_list_quizzes(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    items = [QuizListItem(id=q.id, title=q.title, active=q.active) for q in list_quizzes(db)]
    return {"items": items}


@admin_router.get("/{quiz_id}", response_model=QuizOutAdmin)
def admin_get_quiz(quiz_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    q = get_quiz(quiz_id, db)
    return _to_admin_quiz_out(q)


@admin_router.put("/{quiz_id}", response_model=QuizOutAdmin)
def admin_update_quiz(quiz_id: int, data: QuizUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    q = update_quiz(quiz_id, data, db)
    return _to_admin_quiz_out(q)

@admin_router.delete("/{quiz_id}")
def admin_delete_quiz(quiz_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_quiz(quiz_id, db)


@user_router.get("", response_model=UserQuizListResponse)
def user_list_quizzes(db: Session = Depends(get_db), user=Depends(get_current_user)):
    quizzes = list_active_quizzes(db)
    items: list[UserQuizListItem] = []
    for q in quizzes:
        question_count = len(_load_items(q.content))
        last_answered = get_user_last_answered_count(user.id, q.id, db)
        items.append(UserQuizListItem(id=q.id, title=q.title, question_count=question_count, last_answered_count=last_answered))
    return {"items": items}


@user_router.get("/{quiz_id}", response_model=QuizOutUser)
def user_get_quiz(quiz_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    q = get_quiz(quiz_id, db)
    if not q.active:
        # Hide inactive quizzes from users
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Quiz not found")
    return _to_user_quiz_out(q)


@user_router.post("/{quiz_id}/progress", response_model=UserQuizProgressOut)
def user_update_quiz_progress(
    quiz_id: int,
    data: UserQuizProgressUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    # Ensure quiz exists (and is visible to user only if active)
    q = get_quiz(quiz_id, db)
    if not q.active:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Quiz not found")
    stored = set_user_last_answered_count(user.id, quiz_id, data.answered_count, db)
    return UserQuizProgressOut(quiz_id=quiz_id, last_answered_count=stored)
