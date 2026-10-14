from datetime import date, timedelta

from fastapi.testclient import TestClient

from main import app


client = TestClient(app)


def get_headers() -> dict[str, str]:
    response = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_event_template_crud_and_event_snapshot():
    headers = get_headers()
    template_id = None
    event_id = None

    try:
        create = client.post(
            "/admin/event-templates",
            headers=headers,
            json={
                "name": "Testowy szablon edukacyjny",
                "role": "education",
                "title": "Muzyczna podróż",
                "description": "Gotowy opis wydarzenia",
                "program": "Program testowy",
                "default_start_time": "09:30",
                "active": True,
            },
        )
        assert create.status_code == 200, create.text
        template = create.json()
        template_id = template["id"]

        listed = client.get("/admin/event-templates", headers=headers)
        assert listed.status_code == 200
        assert any(item["id"] == template_id for item in listed.json())

        event_create = client.post(
            "/admin/add-event",
            headers=headers,
            json={
                "title": template["title"],
                "description": template["description"],
                "program": template["program"],
                "event_date": (date.today() + timedelta(days=10)).isoformat(),
                "start_time": "09:30",
                "facility_code": "FC-001",
                "role": "education",
                "event_template_id": template_id,
            },
        )
        assert event_create.status_code == 200, event_create.text
        event_id = event_create.json()["id"]
        assert event_create.json()["event_template_id"] == template_id
        assert event_create.json()["description"] == "Gotowy opis wydarzenia"

        update = client.put(
            f"/admin/event-templates/{template_id}",
            headers=headers,
            json={"description": "Zmieniony opis szablonu"},
        )
        assert update.status_code == 200

        event = client.get(f"/admin/events/{event_id}", headers=headers)
        assert event.status_code == 200
        assert event.json()["description"] == "Gotowy opis wydarzenia"
    finally:
        if event_id:
            client.delete(f"/admin/events/{event_id}", headers=headers)
        if template_id:
            client.delete(f"/admin/event-templates/{template_id}", headers=headers)


def test_education_event_requires_facility():
    headers = get_headers()
    response = client.post(
        "/admin/add-event",
        headers=headers,
        json={
            "title": "Brak placówki",
            "event_date": (date.today() + timedelta(days=5)).isoformat(),
            "start_time": "10:00",
            "role": "education",
        },
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "Wydarzenie edukacyjne wymaga placówki"


def test_bulk_event_table_creates_template_snapshots_atomically():
    headers = get_headers()
    template_id = None
    created_event_ids: list[int] = []

    try:
        template_response = client.post(
            "/admin/event-templates",
            headers=headers,
            json={
                "name": "Masowa tabela terminów",
                "role": "education",
                "title": "Audycja z tabeli",
                "description": "Opis kopiowany z szablonu",
                "program": "Program tabeli",
                "link": "https://example.com/materialy",
                "default_start_time": "10:00",
                "default_departure_time": "09:00",
                "active": True,
            },
        )
        assert template_response.status_code == 200, template_response.text
        template_id = template_response.json()["id"]

        first_date = (date.today() + timedelta(days=60)).isoformat()
        second_date = (date.today() + timedelta(days=61)).isoformat()
        response = client.post(
            "/admin/events/bulk",
            headers=headers,
            json={
                "event_template_id": template_id,
                "rows": [
                    {
                        "facility_code": "FC-001",
                        "event_date": first_date,
                        "start_time": "10:00",
                        "departure_time": "09:00",
                    },
                    {
                        "facility_code": "FC-001",
                        "event_date": second_date,
                        "start_time": "11:30",
                        "departure_time": "10:30",
                    },
                ],
            },
        )
        assert response.status_code == 200, response.text
        events = response.json()
        created_event_ids = [event["id"] for event in events]
        assert len(events) == 2
        assert all(event["title"] == "Audycja z tabeli" for event in events)
        assert all(event["description"] == "Opis kopiowany z szablonu" for event in events)
        assert all(event["event_template_id"] == template_id for event in events)

        duplicate = client.post(
            "/admin/events/bulk",
            headers=headers,
            json={
                "event_template_id": template_id,
                "rows": [
                    {
                        "facility_code": "FC-001",
                        "event_date": first_date,
                        "start_time": "10:00",
                    }
                ],
            },
        )
        assert duplicate.status_code == 409
        assert "Wiersz 1" in duplicate.json()["detail"]
    finally:
        for event_id in created_event_ids:
            client.delete(f"/admin/events/{event_id}", headers=headers)
        if template_id:
            client.delete(f"/admin/event-templates/{template_id}", headers=headers)


def test_bulk_event_table_rejects_invalid_row_without_partial_write():
    headers = get_headers()
    template_id = None

    try:
        template_response = client.post(
            "/admin/event-templates",
            headers=headers,
            json={
                "name": "Atomowy import terminów",
                "role": "education",
                "title": "Test atomowości",
                "active": True,
            },
        )
        assert template_response.status_code == 200, template_response.text
        template_id = template_response.json()["id"]

        event_date = (date.today() + timedelta(days=80)).isoformat()
        response = client.post(
            "/admin/events/bulk",
            headers=headers,
            json={
                "event_template_id": template_id,
                "rows": [
                    {
                        "facility_code": "FC-001",
                        "event_date": event_date,
                        "start_time": "09:00",
                    },
                    {
                        "facility_code": "NIE-ISTNIEJE",
                        "event_date": event_date,
                        "start_time": "12:00",
                    },
                ],
            },
        )
        assert response.status_code == 404

        events = client.get("/admin/events", headers=headers)
        assert events.status_code == 200
        assert not any(
            event["title"] == "Test atomowości" and event["event_date"] == event_date
            for event in events.json()
        )
    finally:
        if template_id:
            client.delete(f"/admin/event-templates/{template_id}", headers=headers)
