import pytest
from fastapi.testclient import TestClient
from main import app
from database import SessionLocal
from models.minigames import SkySymphonyLevel, AngryInstrumentsLevel

client = TestClient(app)


def get_admin_headers():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_sky_symphony_crud_and_public_api():
    headers = get_admin_headers()
    level_id = "test_level_vivaldi_spring"

    # Clean up existing test level if any
    db = SessionLocal()
    db.query(SkySymphonyLevel).filter(SkySymphonyLevel.id == level_id).delete()
    db.commit()
    db.close()

    # 1. Create level
    payload = {
        "id": level_id,
        "title": "Wiosna (Cztery Pory Roku)",
        "composer": "Antonio Vivaldi",
        "audio_url": "/api/v1/minigames/audio/vivaldi_wiosna.mp3",
        "duration_seconds": 195.0,
        "speed_multiplier": 0.85,
        "difficulty": "easy",
        "description": "Radosny, wiosenny klasyk!",
        "pattern_items": [
            {"time_sec": 3.5, "y_percent": 0.35, "type": "golden_note"},
            {"time_sec": 5.0, "y_percent": 0.50, "type": "golden_box"},
            {"time_sec": 7.2, "y_percent": 0.20, "type": "diamond_star"},
            {"time_sec": 9.0, "y_percent": 0.65, "type": "clef"},
            {"time_sec": 12.0, "y_percent": 0.50, "type": "music_arch"},
            {"time_sec": 15.0, "y_percent": 0.40, "type": "storm_cloud"}
        ],
        "status": "published"
    }

    res_create = client.post("/admin/minigames/sky-symphony/levels", json=payload, headers=headers)
    assert res_create.status_code == 201, res_create.text
    data = res_create.json()
    assert data["id"] == level_id
    assert len(data["pattern_items"]) == 6

    # 2. Get via public API endpoint (as consumed by Flutter app)
    res_pub = client.get("/api/v1/minigames/sky-symphony/levels")
    assert res_pub.status_code == 200
    pub_data = res_pub.json()
    assert any(item["id"] == level_id for item in pub_data)

    # 3. Update level
    update_payload = {
        "title": "Wiosna (Zaktualizowana)",
        "speed_multiplier": 0.90
    }
    res_update = client.put(f"/admin/minigames/sky-symphony/levels/{level_id}", json=update_payload, headers=headers)
    assert res_update.status_code == 200
    assert res_update.json()["title"] == "Wiosna (Zaktualizowana)"
    assert res_update.json()["speed_multiplier"] == 0.90

    # 4. Delete level
    res_delete = client.delete(f"/admin/minigames/sky-symphony/levels/{level_id}", headers=headers)
    assert res_delete.status_code == 204


def test_angry_instruments_crud_and_public_api():
    headers = get_admin_headers()

    # 1. Create level
    payload = {
        "title": "Poziom 1: Pierwsze Uderzenie",
        "cols": 32,
        "rows": 12,
        "slingshot": {"col": 5, "row": 8},
        "blocks": [
            {"type": "wood", "col": 18, "row": 7},
            {"type": "wood", "col": 19, "row": 7},
            {"type": "stone", "col": 17, "row": 8},
            {"type": "barrel", "col": 19, "row": 9},
            {"type": "bad_note", "col": 19, "row": 6}
        ],
        "status": "published"
    }

    res_create = client.post("/admin/minigames/angry-instruments/levels", json=payload, headers=headers)
    assert res_create.status_code == 201, res_create.text
    data = res_create.json()
    level_id = data["id"]
    assert data["cols"] == 32
    assert data["slingshot"] == {"col": 5, "row": 8}
    assert len(data["blocks"]) == 5

    # 2. Get via public API endpoint
    res_pub = client.get("/api/v1/minigames/angry-instruments/levels")
    assert res_pub.status_code == 200
    pub_data = res_pub.json()
    assert any(item["id"] == level_id for item in pub_data)

    # 3. Update level
    res_update = client.put(f"/admin/minigames/angry-instruments/levels/{level_id}", json={"title": "Poziom 1 Edytowany"}, headers=headers)
    assert res_update.status_code == 200
    assert res_update.json()["title"] == "Poziom 1 Edytowany"

    # 4. Delete level
    res_delete = client.delete(f"/admin/minigames/angry-instruments/levels/{level_id}", headers=headers)
    assert res_delete.status_code == 204


def test_angry_instruments_image_upload():
    headers = get_admin_headers()
    file_data = ("test_bg.png", b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4", "image/png")
    res = client.post("/admin/minigames/angry-instruments/image/upload", files={"file": file_data}, headers=headers)
    assert res.status_code == 200, res.text
    image_url = res.json()["image_url"]
    assert image_url.startswith("/api/v1/minigames/image/")

    # Fetch public image
    res_img = client.get(image_url)
    assert res_img.status_code == 200

