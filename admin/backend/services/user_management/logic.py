import random
import string
from sqlalchemy.orm import Session
from models import Facility, User
from services.user_management.schemas import UserCreate, UserUpdate
from utils.mailer import (
    send_user_temp_password_email,
    send_user_account_created_email,
)
from utils.security import hash_password
from fastapi import BackgroundTasks, HTTPException
from utils.logger import logger

from utils.helpers import normalize_email, normalize_facility_code


def _user_query(db: Session, organization_ids: list[int] | None = None):
    query = db.query(User)
    if organization_ids is not None:
        query = query.join(Facility, User.facility_code == Facility.code).filter(
            Facility.organization_id.in_(organization_ids or [-1])
        )
    return query


def _require_facility_code(db: Session, facility_code: str, organization_ids: list[int] | None) -> None:
    query = db.query(Facility).filter(Facility.code == facility_code)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    if not query.first():
        raise HTTPException(status_code=404, detail="Nie znaleziono placówki")


def create_user(data: UserCreate, db: Session, organization_ids: list[int] | None = None):
    normalized_email = normalize_email(data.email)
    logger.info("Creating user %s", normalized_email)
    normalized_facility = normalize_facility_code(data.facility_code)
    _require_facility_code(db, normalized_facility, organization_ids)

    if db.query(User).filter(User.email == normalized_email).first():
        raise HTTPException(status_code=409, detail="Użytkownik już istnieje.")

    user_data = data.model_dump()
    user_data["email"] = normalized_email
    user_data["facility_code"] = normalized_facility
    user_data["hashed_password"] = hash_password(data.password)
    user_data.pop("password", None)

    user = User(**user_data)
    db.add(user)
    db.commit()
    db.refresh(user)
    logger.info("User created id=%s", user.id)
    return user


def update_user(user_id: int, data: UserUpdate, db: Session, organization_ids: list[int] | None = None):
    user = _user_query(db, organization_ids).filter(User.id == user_id).first()
    if not user:
        logger.warning("User not found id=%s", user_id)
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika")

    update_data = data.model_dump(exclude_unset=True)

    if "email" in update_data:
        normalized_email = normalize_email(update_data["email"])
        existing_user = db.query(User).filter(User.email == normalized_email, User.id != user_id).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Podany adres e-mail jest już używany przez innego użytkownika")
        update_data["email"] = normalized_email

    if "facility_code" in update_data:
        update_data["facility_code"] = normalize_facility_code(update_data["facility_code"])
        _require_facility_code(db, update_data["facility_code"], organization_ids)

    for field, value in update_data.items():
        if field == "password":
            user.hashed_password = hash_password(value)
        elif field in ["email", "facility_code"]:
            setattr(user, field, normalize_email(value) if field == "email" else normalize_facility_code(value))
        else:
            setattr(user, field, value)

    db.commit()
    db.refresh(user)
    logger.info("User updated id=%s", user_id)
    return user


def delete_user(user_id: int, db: Session, organization_ids: list[int] | None = None):
    user = _user_query(db, organization_ids).filter(User.id == user_id).first()
    if not user:
        logger.warning("User not found id=%s", user_id)
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika")

    logger.info("Deleting user id=%s", user_id)
    db.delete(user)
    db.commit()
    logger.info("User deleted id=%s", user_id)
    return {"deleted": True, "id": user_id}


def get_user(user_id: int, db: Session, organization_ids: list[int] | None = None):
    user = _user_query(db, organization_ids).filter(User.id == user_id).first()
    if not user:
        logger.warning("User not found id=%s", user_id)
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika")
    return user


def get_all_users(db: Session, organization_ids: list[int] | None = None):
    users = _user_query(db, organization_ids).all()
    logger.info("Retrieved %d users", len(users))
    return users


def remind_user_password(email: str, db: Session, background_tasks: BackgroundTasks, organization_ids: list[int] | None = None):
    normalized_email = normalize_email(email)

    user = _user_query(db, organization_ids).filter(User.email == normalized_email).first()
    if not user:
        logger.warning("Password reminder requested for nonexistent user: %s", normalized_email)
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika.")

    temp_password = ''.join(random.choices(string.ascii_letters + string.digits, k=12))
    user.hashed_password = hash_password(temp_password)
    db.commit()

    background_tasks.add_task(send_user_temp_password_email, normalized_email, temp_password)

    logger.info("Temporary password generated for user %s", normalized_email)

    return {"detail": "Tymczasowe hasło zostało wysłane e-mailem."}


def send_account_created_email(
    email: str, new_password: str, db: Session, background_tasks: BackgroundTasks,
    organization_ids: list[int] | None = None,
):
    normalized_email = normalize_email(email)

    user = _user_query(db, organization_ids).filter(User.email == normalized_email).first()
    if not user:
        logger.warning(
            "Account creation email requested for nonexistent user: %s", normalized_email
        )
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika.")

    background_tasks.add_task(
        send_user_account_created_email, normalized_email, new_password
    )

    logger.info("Account creation email queued for user %s", normalized_email)

    return {"detail": "Hasło zostało wysłane e-mailem."}
