from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import MobileGame


client = TestClient(app)


def admin_headers():
    response = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def reset_games():
    db = SessionLocal()
    db.query(MobileGame).delete()
    db.commit()
    db.close()


def test_public_catalog_defaults_to_memory_only():
    reset_games()

    response = client.get("/mobile-app/games")

    assert response.status_code == 200
    assert [item["id"] for item in response.json()["items"]] == ["memory"]


def test_admin_can_enable_game_for_mobile_app():
    reset_games()
    headers = admin_headers()

    listing = client.get("/admin/mobile-app/games", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()["items"]) == 5

    update = client.patch(
        "/admin/mobile-app/games/sky_symphony",
        headers=headers,
        json={"is_available": True},
    )
    assert update.status_code == 200
    assert update.json()["is_available"] is True

    public = client.get("/mobile-app/games")
    assert [item["id"] for item in public.json()["items"]] == [
        "memory",
        "sky_symphony",
    ]


def test_admin_cannot_enable_unknown_game():
    response = client.patch(
        "/admin/mobile-app/games/not-a-game",
        headers=admin_headers(),
        json={"is_available": True},
    )
    assert response.status_code == 404
