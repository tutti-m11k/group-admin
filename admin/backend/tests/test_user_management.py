from fastapi.testclient import TestClient
from main import app
import random
import pytest
from unittest.mock import AsyncMock
from utils.security import generate_reset_code

client = TestClient(app)


def get_auth_token():
    resp = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    assert resp.status_code == 200
    return resp.json()["access_token"]


@pytest.fixture
def temp_user():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)
    email = f"user_{rand}@test.com"
    user_id = None

    # create
    resp = client.post("/admin/add-user", headers=headers, json={
        "email": email,
        "password": "Qwerty12345",
        "facility_code": "FC-001",
        "role": "nauczyciel"
    })
    assert resp.status_code == 200
    user = resp.json()
    user_id = user["id"]

    yield headers, email, user_id

    # cleanup
    if user_id:
        client.delete(f"/admin/users/{user_id}", headers=headers)


def test_add_get_update_delete_user(temp_user):
    headers, email, user_id = temp_user

    # Get all
    list_resp = client.get("/admin/users", headers=headers)
    assert list_resp.status_code == 200
    assert any(u["id"] == user_id for u in list_resp.json())

    # Get one
    single = client.get(f"/admin/users/{user_id}", headers=headers)
    assert single.status_code == 200
    assert single.json()["email"] == email

    # Update
    update = client.put(f"/admin/users/{user_id}", headers=headers, json={
        "email": email,
        "facility_code": "FC-001",
        "role": "nauczyciel"
    })
    assert update.status_code == 200
    assert update.json()["role"] == "nauczyciel"


def test_remind_user_password(monkeypatch):
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    test_code = "TESTCODE456"

    monkeypatch.setattr("utils.security.generate_reset_code", lambda length=12: test_code)
    monkeypatch.setattr("utils.mailer.send_email", AsyncMock())

    resp = client.post("/admin/remind-user-password", headers=headers, json={
        "email": "wilq.tester+user1@gmail.com"
    })
    assert resp.status_code == 200

def test_add_user_duplicate_email(temp_user):
    headers, email, _ = temp_user

    resp = client.post("/admin/add-user", headers=headers, json={
        "email": email.upper(),  # sprawdzamy czy .upper() nie obchodzi walidacji
        "password": "AnotherPass123",
        "facility_code": "FC-001",
        "role": "rodzic"
    })

    assert resp.status_code == 409
    assert "istnieje" in resp.text

def test_add_user_facility_code_normalization():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)
    email = f"fcuser_{rand}@test.com"

    resp = client.post("/admin/add-user", headers=headers, json={
        "email": email,
        "password": "Qwerty12345",
        "facility_code": "  fc-001  ",  # z odstępami i małymi literami
        "role": "nauczyciel"
    })

    assert resp.status_code == 200
    assert resp.json()["facility_code"] == "FC-001"

    # Cleanup
    client.delete(f"/admin/users/{resp.json()['id']}", headers=headers)

def test_remind_password_invalid_email(monkeypatch):
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    monkeypatch.setattr("utils.mailer.send_email", AsyncMock())

    resp = client.post("/admin/remind-user-password", headers=headers, json={
        "email": "nonexistentuser@test.com"
    })
    assert resp.status_code in (404, 400)
    assert "nie znaleziono" in resp.text.lower()

def test_add_user_missing_email():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    resp = client.post("/admin/add-user", headers=headers, json={
        # brak email
        "password": "Qwerty12345",
        "facility_code": "FC-001",
        "role": "rodzic"
    })
    assert resp.status_code == 422  # unprocessable entity (walidacja Pydantic)


def test_send_user_password_email(monkeypatch):
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    monkeypatch.setattr("utils.mailer.send_email", AsyncMock())

    resp = client.post(
        "/admin/send-user-password-email",
        headers=headers,
        json={"email": "wilq.tester+user1@gmail.com", "password": "NoweHaslo123"},
    )

    assert resp.status_code == 200
