from __future__ import annotations
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session
from utils.security import get_current_admin
from database import get_db
from utils.tenancy import admin_organization_ids
from . import logic
from .schemas import (
    RemindPasswordRequest,
    SendPasswordEmailRequest,
    UserCreate,
    UserOut,
    UserUpdate,
)

router = APIRouter(prefix="/admin", tags=["User Management"])


def _user_organization_ids(db: Session, admin) -> list[int] | None:
    return admin_organization_ids(db, admin, {"owner", "manager"})

@router.post("/add-user", response_model=UserOut)
def add_user(data: UserCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return logic.create_user(data, db, _user_organization_ids(db, admin))

@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return logic.update_user(user_id, data, db, _user_organization_ids(db, admin))

@router.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return logic.get_all_users(db, _user_organization_ids(db, admin))

@router.get("/users/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return logic.get_user(user_id, db, _user_organization_ids(db, admin))

@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return logic.delete_user(user_id, db, _user_organization_ids(db, admin))

@router.post("/remind-user-password")
def remind_user_password_endpoint(
    data: RemindPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return logic.remind_user_password(data.email, db, background_tasks, _user_organization_ids(db, admin))


@router.post("/send-user-password-email")
def send_user_password_email_endpoint(
    data: SendPasswordEmailRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return logic.send_account_created_email(
        data.email, data.password, db, background_tasks, _user_organization_ids(db, admin)
    )
