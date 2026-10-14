from datetime import datetime, timezone
import random
import re
import string
from fastapi.testclient import TestClient
import pytest
from database import SessionLocal, get_db
from main import app
from unittest.mock import AsyncMock

from models.admin import Admin, AdminResetCode
from utils.security import hash_admin_password

client = TestClient(app)


def random_email(prefix="admin"):
    suffix = ''.join(random.choices(string.ascii_lowercase + string.digits, k=6))
    return f"{prefix}_{suffix}@example.com"


def get_auth_token():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    assert res.status_code == 200
    return res.json()["access_token"]


def test_login_success():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    assert res.status_code == 200
    assert "access_token" in res.json()


def test_get_me():
    token = get_auth_token()
    res = client.get("/admin/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert "email" in res.json()


def test_add_and_delete_admin():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    email = random_email("newadmin")

    # Add admin
    add_resp = client.post("/admin/add-admin", headers=headers, json={
        "email": email,
        "password": "StrongPass123"
    })
    assert add_resp.status_code in [200, 201]
    admin_data = add_resp.json()
    assert admin_data["email"] == email
    admin_id = admin_data["id"]

    # Delete admin
    delete_resp = client.delete(f"/admin/admins/{admin_id}", headers=headers)
    assert delete_resp.status_code == 200


def test_reset_password_direct_injection():
    email = "wilq.tester@gmail.com"
    test_code = "MYRESET123"

    # Ręcznie dodajemy kod resetujący do bazy testowej
    db = SessionLocal()
    db.query(AdminResetCode).filter_by(email=email).delete()  # wyczyść jeśli istnieje
    db.add(AdminResetCode(email=email, code=test_code, created_at=datetime.now(timezone.utc)))
    db.commit()
    db.close()
    

    # Teraz reset hasła
    reset = client.post("/admin/reset-password", json={
        "email": email,
        "code": test_code,
        "new_password": "Qwerty12345"
    })
    assert reset.status_code == 200

def random_suffix(length=6):
    return ''.join(random.choices(string.digits, k=length))

@pytest.mark.parametrize("email_variation", [
    lambda: f"WILQ.TESTER+{random_suffix()}@GMAIL.COM",      # ALL UPPER
    lambda: f"wilq.tester+{random_suffix()}@gmail.com",      # all lower
    lambda: f"Wilq.Tester+{random_suffix()}@Gmail.Com",      # Mixed case
    lambda: f"  wilq.tester+{random_suffix()}@gmail.com  ",  # extra spaces
])
def test_login_case_insensitive_email(email_variation):
    email = email_variation()

    # Dodaj użytkownika testowego do bazy
    db = SessionLocal()
    db.query(Admin).filter_by(email=email.strip().lower()).delete()
    db.add(Admin(
        email=email.strip().lower(),
        hashed_password=hash_admin_password("Qwerty12345")
    ))
    db.commit()
    db.close()

    # Próba logowania z różną wersją zapisu
    res = client.post("/admin/login", json={
        "email": email,
        "password": "Qwerty12345"
    })
    assert res.status_code == 200
    assert "access_token" in res.json()

def test_login_wrong_password():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "ZleHaslo123"
    })
    assert res.status_code == 401

def test_login_nonexistent_email():
    res = client.post("/admin/login", json={
        "email": "nieistnieje@example.com",
        "password": "Qwerty12345"
    })
    assert res.status_code == 401

def test_reset_password_invalid_code():
    res = client.post("/admin/reset-password", json={
        "email": "wilq.tester@gmail.com",
        "code": "ZLYKOD",
        "new_password": "Qwerty12345"
    })
    assert res.status_code == 400
    
def test_add_admin_conflict():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}

    # Zakładamy, że taki e-mail już istnieje
    email = "wilq.tester@gmail.com"

    res = client.post("/admin/add-admin", headers=headers, json={
        "email": email,
        "password": "NoweHaslo123"
    })
    assert res.status_code == 409  # Konflikt

def test_login_too_short_password():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "ab"
    })
    assert res.status_code == 401
    assert res.json()["detail"] == "Błędny email lub hasło."

def test_login_empty_email():
    res = client.post("/admin/login", json={
        "email": "",
        "password": "Qwerty12345"
    })
    assert res.status_code == 422

def test_logout_and_token_revocation():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}

    # Sprawdź, że token działa
    res_me = client.get("/admin/me", headers=headers)
    assert res_me.status_code == 200

    # Wylogowanie
    logout_res = client.post("/admin/logout", headers=headers)
    assert logout_res.status_code == 200
    assert logout_res.json()["detail"] == "Wylogowano"

    # Sprawdź, że token już nie działa
    res_after_logout = client.get("/admin/me", headers=headers)
    assert res_after_logout.status_code == 401
    assert res_after_logout.json()["detail"] == "Brak dostępu"


def test_logout_without_token():
    res = client.post("/admin/logout")
    assert res.status_code == 401  # brak nagłówka Authorization

def test_cleanup_admin_test_accounts():
    db: pytest.Session = next(get_db())

    pattern = re.compile(r"^wilq\.tester\+\d{6}@gmail\.com$")
    to_delete = db.query(Admin).filter(Admin.email.op("REGEXP")("wilq\\.tester\\+\\d{6}@gmail\\.com")).all()

    # Jeśli REGEXP nie działa w Twojej bazie (np. SQLite), użyj prostszego podejścia:
    # to_delete = [admin for admin in db.query(Admin).all() if pattern.match(admin.email)]

    for admin in to_delete:
        db.delete(admin)
    db.commit()

    print(f"Usunięto {len(to_delete)} adminów testowych.")

