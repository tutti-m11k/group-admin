"""Kontrakt B: konto wykonawcy bez placówki, kod placówki opcjonalny."""

from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import User, UserResetCode
from utils.security import hash_password

client = TestClient(app)

PASSWORD = "Qwerty12345"


def _cleanup(email: str):
    db = SessionLocal()
    db.query(User).filter_by(email=email).delete()
    db.query(UserResetCode).filter_by(email=email).delete()
    db.commit()
    db.close()


def _register(email: str, facility_code=None, monkeypatch=None):
    payload = {"email": email}
    if facility_code is not None:
        payload["facility_code"] = facility_code
    resp = client.post("/users/registration-code", json=payload)
    if resp.status_code != 200:
        return resp
    db = SessionLocal()
    code = db.query(UserResetCode).filter_by(email=email).first().code
    db.close()
    body = {"email": email, "password": PASSWORD, "verify_code": code}
    if facility_code is not None:
        body["facility_code"] = facility_code
    return client.post("/users/register", json=body)


@pytest.fixture(autouse=True)
def _no_mail(monkeypatch):
    monkeypatch.setattr("utils.mailer.send_email", AsyncMock())


def test_register_without_facility_code_and_login():
    email = "muzyk.bez.org@example.com"
    _cleanup(email)

    resp = _register(email)
    assert resp.status_code == 200, resp.text

    db = SessionLocal()
    user = db.query(User).filter_by(email=email).first()
    assert user is not None and user.facility_code is None
    db.close()

    login = client.post("/users/login", json={"email": email, "password": PASSWORD})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    me = client.get("/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["facility_code"] is None

    # Miejsca zakładające placówkę nie mogą się wywracać na None.
    assert client.get("/users/announcements", headers=headers).status_code == 200

    # Kod podany przy logowaniu konta bez placówki nie pasuje.
    wrong = client.post("/users/login", json={"email": email, "password": PASSWORD, "facility_code": "FC-001"})
    assert wrong.status_code == 403
    _cleanup(email)


def test_register_with_empty_facility_code_is_treated_as_missing():
    email = "muzyk.pusty.kod@example.com"
    _cleanup(email)
    resp = _register(email, facility_code="  ")
    assert resp.status_code == 200, resp.text
    db = SessionLocal()
    assert db.query(User).filter_by(email=email).first().facility_code is None
    db.close()
    _cleanup(email)


def test_register_with_facility_code_keeps_previous_behaviour():
    email = "muzyk.z.kodem@example.com"
    _cleanup(email)
    resp = _register(email, facility_code=" fc-001 ")
    assert resp.status_code == 200, resp.text
    db = SessionLocal()
    assert db.query(User).filter_by(email=email).first().facility_code == "FC-001"
    db.close()

    with_code = client.post("/users/login", json={"email": email, "password": PASSWORD, "facility_code": "FC-001"})
    assert with_code.status_code == 200
    without_code = client.post("/users/login", json={"email": email, "password": PASSWORD})
    assert without_code.status_code == 200
    _cleanup(email)


def test_register_with_invalid_facility_code_fails():
    email = "muzyk.zly.kod@example.com"
    _cleanup(email)
    resp = client.post("/users/registration-code", json={"email": email, "facility_code": "NIE-MA"})
    assert resp.status_code == 404

    db = SessionLocal()
    db.add(UserResetCode(email=email, code="ABC123ABC123"))
    db.commit()
    db.close()
    reg = client.post(
        "/users/register",
        json={"email": email, "password": PASSWORD, "facility_code": "NIE-MA", "verify_code": "ABC123ABC123"},
    )
    assert reg.status_code == 404
    db = SessionLocal()
    assert db.query(User).filter_by(email=email).first() is None
    db.close()
    _cleanup(email)


def test_login_without_code_for_legacy_account():
    email = "konto.z.placowka@example.com"
    _cleanup(email)
    db = SessionLocal()
    db.add(User(email=email, hashed_password=hash_password(PASSWORD), facility_code="FC-001", role="rodzic"))
    db.commit()
    db.close()
    assert client.post("/users/login", json={"email": email, "password": PASSWORD}).status_code == 200
    assert client.post("/users/login", json={"email": email, "password": "zle-haslo"}).status_code == 401
    _cleanup(email)


def test_google_login_new_account_without_code(monkeypatch):
    email = "google.muzyk@example.com"
    _cleanup(email)
    monkeypatch.setattr(
        "services.user_auth.logic.verify_google_id_token",
        lambda _: {"email": email, "email_verified": True},
    )
    resp = client.post("/users/google-login", json={"id_token": "test-double"})
    assert resp.status_code == 200
    assert resp.json()["is_new"] is True
    db = SessionLocal()
    assert db.query(User).filter_by(email=email).first().facility_code is None
    db.close()

    # Istniejące konto bez placówki loguje się ponownie bez kodu.
    again = client.post("/users/google-login", json={"id_token": "test-double"})
    assert again.status_code == 200
    assert again.json()["is_new"] is False

    invalid = client.post("/users/google-login", json={"id_token": "test-double", "facility_code": "NIE-MA"})
    assert invalid.status_code == 404
    _cleanup(email)
