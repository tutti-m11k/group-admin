from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session
from main import app
from models import User
from database import SessionLocal
from utils.security import hash_password
from unittest.mock import AsyncMock

client = TestClient(app)

TEST_EMAIL = "wilq.tester+user1@gmail.com"
TEST_PASSWORD = "Qwerty12345"
TEST_FACILITY = "FC-001"
TEST_ROLE = "nauczyciel"

LOGIN_PAYLOAD = {
    "email": TEST_EMAIL,
    "password": TEST_PASSWORD,
    "facility_code": TEST_FACILITY
}

def ensure_test_user_exists():
    db: Session = SessionLocal()
    user = db.query(User).filter_by(email=TEST_EMAIL).first()
    if not user:
        user = User(
            email=TEST_EMAIL,
            hashed_password=hash_password(TEST_PASSWORD),
            facility_code=TEST_FACILITY,
            role=TEST_ROLE
        )
        db.add(user)
    else:
        user.hashed_password = hash_password(TEST_PASSWORD)
        user.facility_code = TEST_FACILITY
    db.commit()
    db.close()

def test_user_login():
    ensure_test_user_exists()
    response = client.post("/users/login", json=LOGIN_PAYLOAD)
    assert response.status_code == 200
    assert "access_token" in response.json()


def test_google_login_creates_user(monkeypatch):
    google_email = "google.user@example.com"
    db = SessionLocal()
    db.query(User).filter(User.email == google_email).delete()
    db.commit()
    db.close()

    monkeypatch.setattr(
        "services.user_auth.logic.verify_google_id_token",
        lambda _: {"email": google_email, "email_verified": True},
    )

    response = client.post(
        "/users/google-login",
        json={"id_token": "verified-by-test-double", "facility_code": TEST_FACILITY},
    )
    assert response.status_code == 200
    assert "access_token" in response.json()

    me = client.get(
        "/users/me",
        headers={"Authorization": f"Bearer {response.json()['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == google_email

    db = SessionLocal()
    db.query(User).filter(User.email == google_email).delete()
    db.commit()
    db.close()


def test_user_can_delete_own_account():
    from models import QuizAttempt, UserResetCode

    delete_email = "delete.me@example.com"
    db = SessionLocal()
    existing = db.query(User).filter(User.email == delete_email).first()
    if existing:
        db.query(QuizAttempt).filter(QuizAttempt.user_id == existing.id).delete()
        db.delete(existing)
        db.commit()

    user = User(
        email=delete_email,
        hashed_password=hash_password(TEST_PASSWORD),
        facility_code=TEST_FACILITY,
        role="rodzic",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    db.add(QuizAttempt(user_id=user.id, quiz_id=999, answered_count=1))
    db.add(UserResetCode(email=delete_email, code="DELETE-ME"))
    db.commit()
    db.close()

    login = client.post(
        "/users/login",
        json={"email": delete_email, "password": TEST_PASSWORD, "facility_code": TEST_FACILITY},
    )
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    response = client.delete("/users/me", headers=headers)
    assert response.status_code == 200

    db = SessionLocal()
    assert db.query(User).filter(User.email == delete_email).first() is None
    assert db.query(UserResetCode).filter(UserResetCode.email == delete_email).first() is None
    assert db.query(QuizAttempt).filter(QuizAttempt.quiz_id == 999).first() is None
    db.close()

    assert client.get("/users/me", headers=headers).status_code == 401

def test_validate_facility():
    response = client.post("/users/validate-facility", json={"facility_code": TEST_FACILITY})
    assert response.status_code == 200
    assert response.json().get("valid") is True

def test_validate_facility_invalid():
    response = client.post("/users/validate-facility", json={"facility_code": "INVALID-CODE"})
    assert response.status_code in (400, 404)
    assert "Nieprawidłowy kod placówki" in response.text

def test_user_me():
    ensure_test_user_exists()
    login = client.post("/users/login", json=LOGIN_PAYLOAD)
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == TEST_EMAIL

def test_user_forgot_and_reset_password_flow(monkeypatch):
    ensure_test_user_exists()
    test_code = "TESTCODE123"

    monkeypatch.setattr("utils.security.generate_reset_code", lambda length=12: test_code)
    monkeypatch.setattr("utils.mailer.send_email", AsyncMock())

    # Step 1: Request reset
    resp = client.post("/users/forgot-password", json={"email": TEST_EMAIL})
    assert resp.status_code == 200

    # Step 2: Ręcznie zapisz kod resetujący
    from models import UserResetCode
    from datetime import datetime, timezone
    db = SessionLocal()
    existing = db.query(UserResetCode).filter_by(email=TEST_EMAIL).first()
    if existing:
        existing.code = test_code
        existing.created_at = datetime.now(timezone.utc)
    else:
        db.add(UserResetCode(
            email=TEST_EMAIL,
            code=test_code,
            created_at=datetime.now(timezone.utc)
        ))
    db.commit()
    db.close()

    # Step 3: Reset password using code
    reset = client.post("/users/reset-password", json={
        "email": TEST_EMAIL,
        "code": test_code,
        "new_password": TEST_PASSWORD
    })
    assert reset.status_code == 200

    # Step 4: Confirm login works again
    login = client.post("/users/login", json=LOGIN_PAYLOAD)
    assert login.status_code == 200
    assert "access_token" in login.json()

@pytest.mark.parametrize("email_variant, facility_variant", [
    (TEST_EMAIL.upper(), TEST_FACILITY),                     # email UPPER
    (TEST_EMAIL.capitalize(), TEST_FACILITY),                # email mixed
    (f"  {TEST_EMAIL}  ", TEST_FACILITY),                    # email with spaces
    (TEST_EMAIL, TEST_FACILITY.lower()),                     # facility lowercase
    (TEST_EMAIL, f"  {TEST_FACILITY}  "),                    # facility with spaces
])
def test_user_login_case_insensitive(email_variant, facility_variant):
    ensure_test_user_exists()
    res = client.post("/users/login", json={
        "email": email_variant,
        "password": TEST_PASSWORD,
        "facility_code": facility_variant
    })
    assert res.status_code == 200
    assert "access_token" in res.json()

def test_user_login_wrong_password():
    ensure_test_user_exists()
    res = client.post("/users/login", json={
        "email": TEST_EMAIL,
        "password": "ZleHaslo123",
        "facility_code": TEST_FACILITY
    })
    assert res.status_code == 401


def test_user_login_wrong_facility():
    ensure_test_user_exists()
    res = client.post("/users/login", json={
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD,
        "facility_code": "ZLA-FAC"
    })
    assert res.status_code == 403

def test_user_reset_password_wrong_code():
    ensure_test_user_exists()
    res = client.post("/users/reset-password", json={
        "email": TEST_EMAIL,
        "code": "WRONGCODE123",
        "new_password": TEST_PASSWORD
    })

    assert res.status_code == 200
    assert res.json()["detail"] == "Nie udało się zresetować hasła. Sprawdź dane i spróbuj ponownie."


def test_user_reset_password_nonexistent_email():
    res = client.post("/users/reset-password", json={
        "email": "nieistnieje@example.com",
        "code": "ANYCODE",
        "new_password": TEST_PASSWORD
    })

    assert res.status_code == 200
    assert res.json()["detail"] == "Nie udało się zresetować hasła. Sprawdź dane i spróbuj ponownie."

@pytest.mark.parametrize("code_variant", [
    TEST_FACILITY.upper(),
    TEST_FACILITY.lower(),
    f"  {TEST_FACILITY}  ",
])
def test_validate_facility_code_variants(code_variant):
    response = client.post("/users/validate-facility", json={"facility_code": code_variant})
    assert response.status_code == 200
    assert response.json().get("valid") is True

def test_user_login_too_short_password():
    ensure_test_user_exists()
    res = client.post("/users/login", json={
        "email": TEST_EMAIL,
        "password": "12",
        "facility_code": TEST_FACILITY
    })
    # API celowo nie rozróżnia powodów błędu logowania (bezpieczne podejście)
    assert res.status_code == 401
    assert res.json()["detail"] == "Błędny email lub hasło."

def test_user_login_empty_password():
    ensure_test_user_exists()
    res = client.post("/users/login", json={
        "email": TEST_EMAIL,
        "password": "",
        "facility_code": TEST_FACILITY
    })
    assert res.status_code == 401

def test_user_logout_and_token_revocation():
    # Logowanie
    res = client.post("/users/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345",
        "facility_code": "FC-001"
    })
    assert res.status_code == 200
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Sprawdzenie że działa
    res_me = client.get("/users/me", headers=headers)
    assert res_me.status_code == 200

    # Logout
    res_logout = client.post("/users/logout", headers=headers)
    assert res_logout.status_code == 200
    assert res_logout.json()["detail"] == "Wylogowano"

    # Sprawdzenie że już nie działa
    res_me_after = client.get("/users/me", headers=headers)
    assert res_me_after.status_code == 401
    assert res_me_after.json()["detail"] == "Brak dostępu"
