from fastapi.testclient import TestClient
from unittest.mock import AsyncMock
from main import app
from database import SessionLocal
from models import User, UserResetCode

client = TestClient(app)

TEST_EMAIL = "newuser@example.com"
TEST_PASSWORD = "Qwerty12345"
TEST_FACILITY = "FC-001"

def cleanup():
    db = SessionLocal()
    db.query(User).filter_by(email=TEST_EMAIL).delete()
    db.query(UserResetCode).filter_by(email=TEST_EMAIL).delete()
    db.commit()
    db.close()

def test_user_registration_flow(monkeypatch):
    cleanup()

    # Zostaw patch mailera (sprawdzamy, że poszedł mail z odpowiednim szablonem)
    mock_send = AsyncMock()
    monkeypatch.setattr("utils.mailer.send_email", mock_send)

    # 1) Poproś o kod
    resp = client.post(
        "/users/registration-code",
        json={"email": TEST_EMAIL, "facility_code": TEST_FACILITY},
    )
    assert resp.status_code == 200
    assert mock_send.await_count == 1
    assert mock_send.await_args.kwargs["html_template"] == "register_code.html"

    # 2) Pobierz REALNY kod z DB zamiast polegać na monkeypatchu generate_reset_code
    db = SessionLocal()
    rec = db.query(UserResetCode).filter_by(email=TEST_EMAIL).first()
    assert rec is not None, "Brak rekordu z kodem w UserResetCode"
    real_code = rec.code
    db.close()

    # 3) Rejestracja z kodem z DB
    resp2 = client.post(
        "/users/register",
        json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "facility_code": TEST_FACILITY,
            "role": "rodzic",
            "verify_code": real_code,
        },
    )
    assert resp2.status_code == 200

    # 4) Sprzątanie
    db = SessionLocal()
    user = db.query(User).filter_by(email=TEST_EMAIL).first()
    assert user is not None
    db.delete(user)
    db.commit()
    db.close()
