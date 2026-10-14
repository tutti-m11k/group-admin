from copy import deepcopy
from fastapi.testclient import TestClient
from main import app
from database import SessionLocal
from models import GameLevel

client = TestClient(app)


def admin_headers():
    res = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def clear_levels():
    db = SessionLocal()
    db.query(GameLevel).delete()
    db.commit()
    db.close()


def base_payload():
    return {
        "id": "level_story_1",
        "name": "Sala koncertowa",
        "status": "draft",
        "background_image_url": "https://cdn.groupadmin.pl/levels/bg.png",
        "tile_size_px": 40,
        "grid_width": 48,
        "grid_height": 27,
        "tiles": [
            {"col": 0, "row": 26, "type": "spawn", "layer": 1, "params": {}},
            {"col": 45, "row": 5, "type": "goal", "layer": 1, "params": {}},
            {"col": 5, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 6, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 7, "row": 20, "type": "note", "layer": 1, "params": {}},
        ],
        "special_objects": [
            {"type": "npc", "col": 2, "row": 25, "params": {"dialog": "Hi!"}}
        ],
    }


def level_payload(**overrides):
    payload = base_payload()
    payload.update({k: deepcopy(v) for k, v in overrides.items()})
    if "tiles" not in overrides:
        payload["tiles"] = deepcopy(payload["tiles"])
    if "special_objects" not in overrides and payload.get("special_objects"):
        payload["special_objects"] = deepcopy(payload["special_objects"])
    return payload


def test_admin_can_create_update_and_list_levels():
    clear_levels()
    headers = admin_headers()

    payload = level_payload()
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert data["id"] == payload["id"]
    assert data["name"] == payload["name"]
    assert data["status"] == "draft"
    assert len(data["tiles"]) == len(payload["tiles"])

    listing = client.get("/admin/levels", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()) == 1

    detail = client.get(f"/admin/levels/{payload['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["id"] == payload["id"]

    update_payload = level_payload(name="Sala koncertowa 2", status="published")
    update_payload.pop("id", None)
    update = client.put(
        f"/admin/levels/{payload['id']}", headers=headers, json=update_payload
    )
    assert update.status_code == 200
    assert update.json()["name"] == "Sala koncertowa 2"
    assert update.json()["status"] == "published"

    clear_levels()


def test_level_validation_rejects_invalid_note_count():
    clear_levels()
    headers = admin_headers()

    payload = level_payload(
        id="level_invalid_notes",
        tiles=[
            {"col": 0, "row": 26, "type": "spawn", "layer": 1, "params": {}},
            {"col": 45, "row": 5, "type": "goal", "layer": 1, "params": {}},
            {"col": 5, "row": 20, "type": "note", "layer": 1, "params": {}},
        ],
    )
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 400
    assert "3 do 6" in resp.json()["detail"]

    clear_levels()


def test_level_validation_requires_spawn_and_goal():
    clear_levels()
    headers = admin_headers()

    payload = level_payload(
        id="level_no_spawn",
        tiles=[
            {"col": 5, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 6, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 7, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 8, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 10, "row": 5, "type": "goal", "layer": 1, "params": {}},
        ],
    )
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 400
    assert "spawn" in resp.json()["detail"]

    payload["tiles"][0] = {"col": 0, "row": 25, "type": "spawn", "layer": 1, "params": {}}
    payload["tiles"] = payload["tiles"][:-1]  # remove goal
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 400
    assert "mety" in resp.json()["detail"]

    clear_levels()


def test_level_validation_rejects_incorrect_grid_dimensions():
    clear_levels()
    headers = admin_headers()

    payload = level_payload(
        id="level_wrong_grid",
        grid_width=40,
        grid_height=30,
    )
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 400
    assert "siatki" in resp.json()["detail"]

    clear_levels()


def test_admin_can_delete_level():
    clear_levels()
    headers = admin_headers()

    resp = client.post("/admin/levels", headers=headers, json=level_payload())
    assert resp.status_code == 201
    level_id = resp.json()["id"]

    delete_resp = client.delete(f"/admin/levels/{level_id}", headers=headers)
    assert delete_resp.status_code == 204

    get_resp = client.get(f"/admin/levels/{level_id}", headers=headers)
    assert get_resp.status_code == 404

    clear_levels()


def test_tiles_on_different_layers_can_share_same_position():
    clear_levels()
    headers = admin_headers()

    # Warstwa 1: spawn na (0,26), Warstwa 2: platforma na tej samej komórce (0,26)
    payload = level_payload(
        tiles=[
            {"col": 0, "row": 26, "type": "spawn", "layer": 1, "params": {}},
            {"col": 0, "row": 26, "type": "solid", "layer": 2, "params": {}},
            {"col": 45, "row": 5, "type": "goal", "layer": 1, "params": {}},
            {"col": 5, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 6, "row": 20, "type": "note", "layer": 1, "params": {}},
            {"col": 7, "row": 20, "type": "note", "layer": 1, "params": {}},
        ]
    )
    resp = client.post("/admin/levels", headers=headers, json=payload)
    assert resp.status_code == 201

    clear_levels()


def test_public_api_returns_only_published_levels():
    clear_levels()
    headers = admin_headers()
    api_key_headers = {"x-api-key": "test-game-api-key"}

    client.post("/admin/levels", headers=headers, json=level_payload(status="draft"))
    published = level_payload(id="level_pub", status="published")
    client.post("/admin/levels", headers=headers, json=published)

    resp = client.get("/api/levels", headers=api_key_headers)
    assert resp.status_code == 200
    ids = [lvl["id"] for lvl in resp.json()]
    assert "level_pub" in ids
    assert "level_story_1" not in ids

    detail = client.get("/api/levels/level_pub", headers=api_key_headers)
    assert detail.status_code == 200
    assert detail.json()["id"] == "level_pub"

    draft_detail = client.get("/api/levels/level_story_1", headers=api_key_headers)
    assert draft_detail.status_code == 404

    no_key = client.get("/api/levels")
    assert no_key.status_code == 422

    bad_key = client.get("/api/levels", headers={"x-api-key": "wrong"})
    assert bad_key.status_code == 403

    clear_levels()
