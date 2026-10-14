from fastapi.testclient import TestClient
from main import app


client = TestClient(app)


def admin_token():
    res = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert res.status_code == 200
    return res.json()["access_token"]


def user_token():
    res = client.post("/users/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345",
        "facility_code": "FC-001"
    })
    assert res.status_code == 200
    return res.json()["access_token"]


def test_admin_materials_type_regex_validation():
    h = {"Authorization": f"Bearer {admin_token()}"}
    r = client.get("/admin/materials", params={"type": "foobar"}, headers=h)
    assert r.status_code == 422


def test_user_materials_type_regex_validation():
    h = {"Authorization": f"Bearer {user_token()}"}
    r = client.get("/users/materials", params={"type": "foobar"}, headers=h)
    assert r.status_code == 422


def test_user_materials_traversal_blocked():
    h = {"Authorization": f"Bearer {user_token()}"}
    r = client.get("/users/materials/../../etc/passwd", headers=h)
    assert r.status_code in (400, 404)

