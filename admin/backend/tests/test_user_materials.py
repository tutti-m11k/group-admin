from fastapi.testclient import TestClient
from main import app
from services.admin_materials import logic
from models import User
from database import SessionLocal
from utils.security import hash_password

client = TestClient(app)

TEST_EMAIL = "wilq.tester+user1@gmail.com"
TEST_PASSWORD = "Qwerty12345"
TEST_FACILITY = "FC-001"


def ensure_test_user_exists():
    db = SessionLocal()
    user = db.query(User).filter_by(email=TEST_EMAIL).first()
    if not user:
        user = User(
            email=TEST_EMAIL,
            hashed_password=hash_password(TEST_PASSWORD),
            facility_code=TEST_FACILITY,
            role="nauczyciel",
        )
        db.add(user)
    else:
        user.hashed_password = hash_password(TEST_PASSWORD)
        user.facility_code = TEST_FACILITY
    db.commit()
    db.close()


def get_user_token():
    ensure_test_user_exists()
    res = client.post(
        "/users/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD, "facility_code": TEST_FACILITY},
    )
    assert res.status_code == 200
    return res.json()["access_token"]


def test_user_can_list_and_download_materials(tmp_path, monkeypatch):
    monkeypatch.setattr(logic, "MATERIALS_DIR", tmp_path)
    data = b"user material"
    (tmp_path / "u.pdf").write_bytes(data)

    token = get_user_token()
    headers = {"Authorization": f"Bearer {token}"}

    listed = client.get("/users/materials", headers=headers)
    assert listed.status_code == 200
    payload = listed.json()
    assert payload["total"] == 1
    assert payload["items"][0]["name"] == "u.pdf"

    stream = client.get("/users/materials/u.pdf", headers=headers)
    assert stream.status_code == 200
    assert stream.content == data
    assert stream.headers["Accept-Ranges"] == "bytes"
    assert stream.headers["Content-Length"] == str(len(data))
    assert "Content-Disposition" not in stream.headers

    partial_headers = headers | {"Range": "bytes=2-5"}
    partial = client.get("/users/materials/u.pdf?download=false", headers=partial_headers)
    assert partial.status_code == 206
    assert partial.content == data[2:6]
    assert partial.headers["Content-Range"] == f"bytes 2-5/{len(data)}"
    assert partial.headers["Content-Length"] == "4"

    download = client.get("/users/materials/u.pdf?download=true", headers=headers)
    assert download.status_code == 200
    assert download.headers["Content-Disposition"].startswith("attachment; filename=")

    query_token_download = client.get(f"/users/materials/u.pdf?token={token}")
    assert query_token_download.status_code == 200
    assert query_token_download.content == data
