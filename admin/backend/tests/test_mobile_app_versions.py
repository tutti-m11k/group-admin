from fastapi.testclient import TestClient
from main import app
from database import SessionLocal
from models import MobileAppVersion

client = TestClient(app)


def admin_headers():
    res = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def clear_versions():
    db = SessionLocal()
    db.query(MobileAppVersion).delete()
    db.commit()
    db.close()


def test_mobile_app_version_admin_and_public_flow():
    clear_versions()
    headers = admin_headers()

    payload = {
        "platform": "android",
        "latest_version": "1.1.0",
        "store_url": "https://play.google.com/app",
    }
    resp = client.put("/admin/mobile-app/versions", headers=headers, json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["platform"] == "android"
    assert data["latest_version"] == "1.1.0"
    assert data["store_url"].endswith("google.com/app")

    # listing via admin
    listing = client.get("/admin/mobile-app/versions", headers=headers)
    assert listing.status_code == 200
    items = listing.json()["items"]
    assert len(items) == 1
    assert items[0]["latest_version"] == "1.1.0"

    # public listing mirrors admin data
    public_listing = client.get("/mobile-app/versions")
    assert public_listing.status_code == 200
    assert public_listing.json() == listing.json()

    # public single platform
    single = client.get("/mobile-app/versions/android")
    assert single.status_code == 200
    assert single.json()["latest_version"] == "1.1.0"

    # check endpoint with outdated client
    check_payload = {"platform": "android", "current_version": "1.0.0"}
    check_resp = client.post("/mobile-app/versions/check", json=check_payload)
    assert check_resp.status_code == 200
    check_data = check_resp.json()
    assert check_data["update_required"] is True
    assert check_data["latest_version"] == "1.1.0"
    assert "Aktualizacja" in check_data["message"]

    # update version and ensure check reports up-to-date
    update_payload = {"platform": "android", "latest_version": "1.1.1"}
    update_resp = client.put(
        "/admin/mobile-app/versions", headers=headers, json=update_payload
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["latest_version"] == "1.1.1"

    ok_resp = client.post(
        "/mobile-app/versions/check",
        json={"platform": "android", "current_version": "1.1.1"},
    )
    ok_data = ok_resp.json()
    assert ok_data["update_required"] is False
    assert ok_data["message"] == "Wersja aktualna"

    clear_versions()


def test_mobile_app_version_check_not_found():
    clear_versions()
    resp = client.post(
        "/mobile-app/versions/check",
        json={"platform": "ios", "current_version": "1.0"},
    )
    assert resp.status_code == 404
    clear_versions()
