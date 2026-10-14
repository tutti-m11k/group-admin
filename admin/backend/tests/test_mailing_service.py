from __future__ import annotations
import random
from contextlib import contextmanager
from uuid import uuid4

import pytest
from fastapi import BackgroundTasks, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func
from sqlalchemy.orm import Session
from unittest.mock import AsyncMock

from database import SessionLocal
from main import app
from models import Facility, User
from services.mailing import logic
from utils.security import hash_password


client = TestClient(app)


def _unique_user_email_count() -> int:
    with SessionLocal() as session:
        return len({row[0] for row in session.query(User.email).all() if row[0]})


def _unique_facility_email_count() -> int:
    with SessionLocal() as session:
        return len({row[0] for row in session.query(Facility.email).all() if row[0]})


@contextmanager
def _without_users_with_role(role: str):
    session = SessionLocal()
    backups: list[dict] = []
    try:
        existing = session.query(User).filter(func.lower(User.role) == role.lower()).all()
        for user in existing:
            backups.append(
                {
                    "id": user.id,
                    "email": user.email,
                    "hashed_password": user.hashed_password,
                    "facility_code": user.facility_code,
                    "role": user.role,
                }
            )
            session.delete(user)
        session.commit()
        yield
    finally:
        session = SessionLocal()
        for b in backups:
            if not session.query(User).filter_by(id=b["id"]).first():
                session.add(User(**b))
        session.commit()


@pytest.fixture
def db_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()

@pytest.fixture
def admin_headers():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    token = res.json().get("access_token")
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture
def mailer_mock(monkeypatch):
    mock = AsyncMock(return_value=True)
    monkeypatch.setattr("services.mailing.logic.send_general_notification_email", mock)
    return mock



@pytest.fixture
def facility_factory(db_session):
    created = []

    def _create(code: str = None, name: str = None, email: str = None):
        c = code or f"FAC-{uuid4().hex[:6]}"
        n = name or f"Facility {uuid4().hex[:6]}"
        e = email if email is not None else f"fac_{uuid4().hex[:6]}@example.com"
        fac = Facility(code=c, name=n, email=e)
        db_session.add(fac)
        db_session.commit()
        db_session.refresh(fac)
        created.append(fac)
        return fac

    yield _create

    for f in created:
        db_session.delete(f)
    db_session.commit()


@pytest.fixture
def user_factory(db_session, facility_factory):
    created = []

    def _create(email: str = None, role: str = "rodzic", facility_code: str = None):
        e = email or f"user_{uuid4().hex[:6]}@example.com"
        fc = facility_code
        if not fc:
            fac = facility_factory()
            fc = fac.code
        u = User(email=e, hashed_password=hash_password("Pass123!"), facility_code=fc, role=role)
        db_session.add(u)
        db_session.commit()
        db_session.refresh(u)
        created.append(u)
        return u

    yield _create

    for u in created:
        db_session.delete(u)
    db_session.commit()


def test_logic_send_mail_to_all_users_success(db_session):
    tasks = BackgroundTasks()
    result = logic.send_mail_to_all_users(
        "Temat ogólny",
        "Treść ogólna",
        db_session,
        tasks,
    )
    user_emails = {
        row[0] for row in db_session.query(User.email).all() if row[0]
    }
    assert "Zaplanowano" in result["detail"]
    assert len(tasks.tasks) == len(user_emails)


def test_logic_send_mail_to_users_by_role_success(user_factory, db_session):
    u1 = user_factory(role="nauczyciel")
    u2 = user_factory(role="nauczyciel")
    tasks = BackgroundTasks()
    result = logic.send_mail_to_users_by_role(
        "nauczyciel",
        "Dla nauczycieli",
        "Treść",
        db_session,
        tasks,
    )
    assert "Zaplanowano" in result["detail"]
    assert len(tasks.tasks) >= 2


def test_logic_send_mail_to_users_by_role_not_found(db_session):
    with _without_users_with_role("nauczyciel"):
        tasks = BackgroundTasks()
        with pytest.raises(HTTPException) as exc:
            logic.send_mail_to_users_by_role(
                "nauczyciel",
                "Temat",
                "Treść",
                db_session,
                tasks,
            )
        assert "Nie znaleziono użytkowników" in str(exc.value)


def test_logic_send_mail_to_single_user_success(user_factory, db_session):
    u = user_factory()
    tasks = BackgroundTasks()
    result = logic.send_mail_to_single_user(
        u.id,
        "Temat",
        "Treść",
        db_session,
        tasks,
    )
    assert "Zaplanowano" in result["detail"]
    assert len(tasks.tasks) == 1


def test_logic_send_mail_to_single_user_not_found(db_session):
    tasks = BackgroundTasks()
    with pytest.raises(HTTPException) as exc:
        logic.send_mail_to_single_user(
            999999,
            "Temat",
            "Treść",
            db_session,
            tasks,
        )
    assert "Nie znaleziono użytkownika" in str(exc.value)


def test_logic_send_mail_to_all_facilities_success(db_session):
    tasks = BackgroundTasks()
    result = logic.send_mail_to_all_facilities(
        "Temat placówek",
        "Komunikat",
        db_session,
        tasks,
    )
    facility_emails = {
        row[0] for row in db_session.query(Facility.email).all() if row[0]
    }
    assert "Zaplanowano" in result["detail"]
    assert len(tasks.tasks) == len(facility_emails)


def test_logic_send_mail_to_single_facility_missing_email(facility_factory, db_session):
    facility = facility_factory(email="")
    tasks = BackgroundTasks()
    with pytest.raises(HTTPException) as exc:
        logic.send_mail_to_single_facility(
            facility.id,
            "Temat",
            "Treść",
            db_session,
            tasks,
        )
    assert "Placówka nie ma przypisanego adresu e-mail" in str(exc.value)


def test_logic_send_mail_to_facility_group_missing_ids(db_session):
    tasks = BackgroundTasks()
    with pytest.raises(HTTPException) as exc:
        logic.send_mail_to_facility_group(
            [123456],
            "Temat",
            "Treść",
            db_session,
            tasks,
        )
    assert "Nie znaleziono placówek" in str(exc.value)


def test_logic_send_mail_to_facility_group_success(facility_factory, db_session):
    facility_one = facility_factory()
    facility_two = facility_factory()
    tasks = BackgroundTasks()
    result = logic.send_mail_to_facility_group(
        [facility_one.id, facility_two.id],
        "Temat",
        "Treść",
        db_session,
        tasks,
    )
    assert "Zaplanowano" in result["detail"]
    assert len(tasks.tasks) == 2


# -----------------------
# Tests routera mailingu
# -----------------------


def test_router_send_to_all_users(admin_headers, mailer_mock):
    users_count = _unique_user_email_count()
    response = client.post(
        "/admin/mailing/users/all",
        headers=admin_headers,
        data={"subject": "Ogłoszenie", "message": "Treść wiadomości"},
    )
    assert response.status_code == 200
    assert "Zaplanowano" in response.json()["detail"]
    assert mailer_mock.await_count == users_count


def test_router_send_to_users_by_role_not_found(admin_headers, mailer_mock):
    with _without_users_with_role("nauczyciel"):
        response = client.post(
            "/admin/mailing/users/role",
            headers=admin_headers,
            data={
                "role": "nauczyciel",
                "subject": "Temat",
                "message": "Brak odbiorców",
            },
        )
    assert response.status_code == 404
    assert "Nie znaleziono użytkowników" in response.json()["detail"]
    assert mailer_mock.await_count == 0


def test_router_send_to_single_user_success(admin_headers, user_factory, mailer_mock):
    user = user_factory()
    response = client.post(
        f"/admin/mailing/users/{user.id}",
        headers=admin_headers,
        data={"subject": "Info", "message": "Wiadomość"},
    )
    assert response.status_code == 200
    assert response.json()["detail"] == "Zaplanowano wysyłkę wiadomości do wybranego użytkownika."
    assert mailer_mock.await_count == 1


def test_router_send_to_single_user_not_found(admin_headers, mailer_mock):
    response = client.post(
        "/admin/mailing/users/987654",
        headers=admin_headers,
        data={"subject": "Info", "message": "Wiadomość"},
    )
    assert response.status_code == 404
    assert "Nie znaleziono użytkownika" in response.json()["detail"]
    assert mailer_mock.await_count == 0


def test_router_send_to_all_facilities(admin_headers, mailer_mock):
    facilities_count = _unique_facility_email_count()
    response = client.post(
        "/admin/mailing/facilities/all",
        headers=admin_headers,
        data={"subject": "Komunikat", "message": "Treść"},
    )
    assert response.status_code == 200
    assert "Zaplanowano" in response.json()["detail"]
    assert mailer_mock.await_count == facilities_count


def test_router_send_to_single_facility_missing_email(admin_headers, facility_factory, mailer_mock):
    facility = facility_factory(email="")
    response = client.post(
        f"/admin/mailing/facilities/{facility.id}",
        headers=admin_headers,
        data={"subject": "Temat", "message": "Treść"},
    )
    assert response.status_code == 400
    assert "Placówka nie ma przypisanego adresu e-mail" in response.json()["detail"]
    assert mailer_mock.await_count == 0


def test_router_send_to_facility_group_success(admin_headers, facility_factory, mailer_mock):
    facility_one = facility_factory()
    facility_two = facility_factory()
    response = client.post(
        "/admin/mailing/facilities/bulk",
        headers=admin_headers,
        data={
            "facility_ids": f"{facility_one.id},{facility_two.id}",
            "subject": "Temat",
            "message": "Treść",
        },
    )
    assert response.status_code == 200
    assert "Zaplanowano" in response.json()["detail"]
    assert mailer_mock.await_count == 2


def test_router_send_to_facility_group_missing(admin_headers, mailer_mock):
    response = client.post(
        "/admin/mailing/facilities/bulk",
        headers=admin_headers,
        data={
            "facility_ids": "999999",
            "subject": "Temat",
            "message": "Treść",
        },
    )
    assert response.status_code == 404
    assert "Nie znaleziono placówek" in response.json()["detail"]
    assert mailer_mock.await_count == 0


def test_router_send_to_facility_group_duplicate_ids_validation(admin_headers, mailer_mock):
    with SessionLocal() as session:
        facility_id = session.query(Facility.id).first()[0]
    response = client.post(
        "/admin/mailing/facilities/bulk",
        headers=admin_headers,
        data={
            "facility_ids": f"{facility_id},{facility_id}",
            "subject": "Temat",
            "message": "Treść",
        },
    )
    assert response.status_code == 200  # Duplicate IDs in comma separated string are deduped
    assert mailer_mock.await_count == 1
