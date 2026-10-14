from fastapi.testclient import TestClient
from main import app


client = TestClient(app)


def admin_token():
    r = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert r.status_code == 200
    return r.json()["access_token"]


def user_token():
    r = client.post("/users/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345",
        "facility_code": "FC-001"
    })
    assert r.status_code == 200
    return r.json()["access_token"]


def test_admin_logout_blacklists_token():
    token = admin_token()
    h = {"Authorization": f"Bearer {token}"}
    # Logout
    r = client.post("/admin/logout", headers=h)
    assert r.status_code == 200
    # Try to access protected route
    r2 = client.get("/admin/materials", headers=h)
    assert r2.status_code == 401


def test_user_logout_blacklists_token():
    token = user_token()
    h = {"Authorization": f"Bearer {token}"}
    r = client.post("/users/logout", headers=h)
    assert r.status_code == 200
    # Try to access protected route
    r2 = client.get("/users/announcements", headers=h)
    assert r2.status_code == 401

