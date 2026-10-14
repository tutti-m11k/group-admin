import pytest
from fastapi.testclient import TestClient
from main import app
import random
import string
from datetime import date, timedelta

client = TestClient(app)


def get_token():
    response = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    assert response.status_code == 200, "Login failed"
    return response.json()["access_token"]


def generate_title():
    return "Wydarzenie " + ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))


def test_create_update_get_delete_event():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    event_id = None  # będziemy czyścić po teście

    try:
        # 1. CREATE
        event_data = {
            "title": generate_title(),
            "description": "Test opis",
            "event_date": (date.today() + timedelta(days=3)).isoformat(),
            "start_time": "12:00",
            "location": "Test room",
            "link": "https://example.com",
            "facility_code": "FC-001",
            "role": "concert"
        }

        create = client.post("/admin/add-event", headers=headers, json=event_data)
        assert create.status_code == 200, create.text
        event = create.json()
        event_id = event["id"]

        # 2. GET
        get_resp = client.get(f"/admin/events/{event_id}", headers=headers)
        assert get_resp.status_code == 200
        assert get_resp.json()["role"] == "concert"

        # 3. UPDATE
        update_data = {
            "title": event_data["title"] + " - edycja",
            "description": "Zmodyfikowany opis",
            "event_date": (date.today() + timedelta(days=4)).isoformat(),
            "start_time": "14:00",
            "location": "Nowa sala",
            "link": "https://new-link.com",
            "facility_code": "FC-001",
            "role": "education"
        }
        update = client.put(f"/admin/events/{event_id}", headers=headers, json=update_data)
        assert update.status_code == 200
        assert update.json()["role"] == "education"

        # 4. LIST
        listed = client.get("/admin/events", headers=headers)
        assert listed.status_code == 200
        assert any(e["id"] == event_id for e in listed.json())

    finally:
        # 5. DELETE – zawsze, nawet jeśli coś wyżej padnie
        if event_id:
            client.delete(f"/admin/events/{event_id}", headers=headers)


def test_invalid_event_create():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    # brak pola 'title' → 422
    bad_data = {
        "event_date": "2025-07-20",
        "start_time": "11:00",
        "facility_code": "FC-001",
        "role": "concert"
    }
    response = client.post("/admin/add-event", headers=headers, json=bad_data)
    assert response.status_code == 422


def test_invalid_role_value():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    bad_data = {
        "title": "Złe wydarzenie",
        "event_date": "2025-07-21",
        "start_time": "13:00",
        "facility_code": "FC-001",
        "role": "invalid",  # powinien być tylko concert/education
    }
    response = client.post("/admin/add-event", headers=headers, json=bad_data)
    assert response.status_code == 422


def test_event_not_found():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}
    fake_id = 999999

    get_resp = client.get(f"/admin/events/{fake_id}", headers=headers)
    assert get_resp.status_code == 404

    delete_resp = client.delete(f"/admin/events/{fake_id}", headers=headers)
    assert delete_resp.status_code == 404


def test_update_nonexistent_event():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    data = {
        "title": "Nothing",
        "event_date": (date.today() + timedelta(days=1)).isoformat(),
        "start_time": "10:00",
        "facility_code": "FC-001",
        "role": "concert",
    }
    resp = client.put("/admin/events/999999", headers=headers, json=data)
    assert resp.status_code == 404


def test_events_list_ordering():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    ids = []
    try:
        for offset in [2, 1]:
            data = {
                "title": generate_title(),
                "event_date": (date.today() + timedelta(days=offset)).isoformat(),
                "start_time": "12:0" + str(offset),
                "facility_code": "FC-001",
                "role": "education",
            }
            res = client.post("/admin/add-event", headers=headers, json=data)
            ids.append(res.json()["id"])

        resp = client.get("/admin/events", headers=headers)
        assert resp.status_code == 200
        events = resp.json()
        assert len(events) >= 2
        # ensure chronological order
        assert events[0]["event_date"] <= events[1]["event_date"]
    finally:
        for _id in ids:
            client.delete(f"/admin/events/{_id}", headers=headers)


def test_unauthorized_access():
    """Bez tokena"""
    resp = client.get("/admin/events")
    assert resp.status_code in [401, 403]
