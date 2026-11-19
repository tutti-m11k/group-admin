"""Przełączniki pustego, pełnego i błędnego kalendarza oraz obsady."""

from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from main import app
from services.mock_config.store import reset

client = TestClient(app)


@pytest.fixture(autouse=True)
def mock_enabled(monkeypatch, tmp_path):
    monkeypatch.setenv("MOCK_CONFIG", "1")
    monkeypatch.setenv("MOCK_CONFIG_PATH", str(tmp_path / "mock-config.json"))
    if "Authorization" not in client.headers:
        response = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
        assert response.status_code == 200, response.text
        client.headers["Authorization"] = f"Bearer {response.json()['access_token']}"
    reset()
    yield
    reset()


def test_mock_is_off_without_flag_and_requires_admin(monkeypatch):
    client.put("/config/state", json={"calendar": "full", "staffing": "extras"})
    anonymous = TestClient(app)
    assert anonymous.get("/admin/events").status_code == 401
    assert anonymous.get("/admin/workforce/events/10005/positions").status_code == 401
    assert anonymous.post("/admin/workforce/positions/100051/engagements", json={"performer_id": 8100}).status_code == 401
    assert anonymous.get("/admin/events", headers={"Authorization": "Bearer nonsense"}).status_code == 401

    assert client.post("/admin/workforce/positions/100051/engagements", json=[1]).status_code == 422
    assert client.post("/admin/workforce/positions/100051/engagements", json={"performer_id": "x"}).status_code == 422

    monkeypatch.setenv("MOCK_CONFIG", "0")
    assert client.get("/config").status_code == 404
    assert "X-Mock-Mode" not in client.get("/admin/events").headers
    monkeypatch.setenv("MOCK_CONFIG", "1")
    monkeypatch.setenv("CI_ENV", "production")
    assert client.get("/config").status_code == 404


def test_config_starts_on_real_data():
    page = client.get("/config")
    assert page.status_code == 200
    assert "Pusty" in page.text and "Zróżnicowana i z doangażami" in page.text
    assert client.get("/config/state").json() == {"calendar": "real", "staffing": "real"}
    events = client.get("/admin/events")
    assert "X-Mock-Mode" not in events.headers


def test_calendar_empty_full_and_error():
    assert client.put("/config/state", json={"calendar": "empty"}).status_code == 200
    assert client.get("/admin/events").json() == []
    assert client.get("/admin/seasons").json() == []
    assert client.get("/admin/events").headers["X-Mock-Mode"] == "calendar:empty"

    client.put("/config/state", json={"calendar": "full"})
    events = client.get("/admin/events").json()
    titles = {row["title"] for row in events}
    assert any("Koncert" in title for title in titles)
    assert any("Wystąpienie" in title for title in titles)
    assert any(row["role"] == "rehearsal" for row in events)
    assert {
        "chamber_concert", "festival", "gala", "masterclass", "audition", "meeting", "soundcheck", "travel"
    } <= {row["event_type"] for row in events}
    role_for = {"travel": "rehearsal", "soundcheck": "rehearsal", "meeting": "rehearsal", "audition": "rehearsal", "masterclass": "education", "gala": "concert", "festival": "concert", "chamber_concert": "concert"}
    assert all(row["role"] == role_for.get(row["event_type"], row["role"]) for row in events)
    concerts = [row for row in events if row["event_type"] == "concert"]
    rehearsals = [row for row in events if row["event_type"] in ("section_rehearsal", "tutti_rehearsal", "dress_rehearsal")]
    assert {
        "Próba sekcyjna — smyczki", "Próba sekcyjna — dęte drewniane", "Próba sekcyjna — dęte blaszane", "Próba sekcyjna — perkusja"
    } <= {row["title"] for row in rehearsals}
    education = [row for row in events if row["event_type"] == "education"]
    assert concerts and all(date.fromisoformat(row["event_date"]).weekday() in (4, 5) for row in concerts)
    away = [row for row in concerts if date.fromisoformat(row["event_date"]).weekday() == 5]
    assert away and all(
        row["place_kind"] == "away" and row["departure_time"] and row["city"] != "Jelenia Góra" and row["series"] == "Koncerty wyjazdowe"
        for row in away
    )
    client.put("/config/state", json={"staffing": "full"})
    plan = client.get(f"/admin/workforce/events/{away[0]['id']}/day-plan").json()
    assert [item["title"] for item in plan] == ["Wyjazd autokarem", "Próba akustyczna", "Koncert", "Powrót autokarem"]
    client.put("/config/state", json={"staffing": "real"})
    assert rehearsals and all(
        date.fromisoformat(row["event_date"]).weekday() in (1, 2, 3, 4)
        and datetime.strptime(row["start_time"], "%H:%M:%S").hour < 12
        for row in rehearsals
    )
    assert education and all(
        row["venue_name"] == "Mała sala kameralna"
        and row["facility_code"] == "FILH-MALA-SALA"
        and datetime.strptime(row["start_time"], "%H:%M:%S").hour < 12
        for row in education
    )
    seasons = client.get("/admin/seasons").json()
    assert seasons[0]["name"] == "Sezon mock"
    assert seasons[0]["event_count"] == len(events)
    assert {row["season_id"] for row in events} == {seasons[0]["id"]}

    assert client.put("/config/state", json={"calendar": "error"}).status_code == 200
    failed = client.get("/admin/seasons")
    assert failed.status_code == 500
    assert "kalendarza" in failed.json()["detail"]
    assert client.get("/ping").status_code == 200


def test_staffing_empty_full_and_extras():
    client.put("/config/state", json={"staffing": "empty"})
    assert client.get("/admin/workforce/events/15/positions").json() == []
    assert client.get("/admin/workforce/events/15/engagements").json() == []
    assert client.get("/admin/workforce/events/15/day-plan").json() == []
    assert client.get("/admin/workforce/events/15/hotels").json() == []

    client.put("/config/state", json={"staffing": "full"})
    positions = client.get("/admin/workforce/events/15/positions").json()
    assert positions and all(row["accepted_count"] == row["quantity"] for row in positions)
    names = [row["performer_name"] for row in client.get("/admin/workforce/events/15/engagements").json()]
    assert names and all(not name.startswith("Doangaż") for name in names)
    assert all(row["employment_type"] == "employment" for row in client.get("/admin/workforce/events/15/engagements").json())

    client.put("/config/state", json={"calendar": "full", "staffing": "extras"})
    event_rows = [row for row in client.get("/admin/events").json() if row["role"] in ("concert", "education")]
    profiles = set()
    education_checked = False
    for event in event_rows:
        event_positions = client.get(f"/admin/workforce/events/{event['id']}/positions").json()
        event_engagements = client.get(f"/admin/workforce/events/{event['id']}/engagements").json()
        names = [row["performer_name"] for row in event_engagements]
        if any(row["accepted_count"] < row["quantity"] for row in event_positions):
            profiles.add("missing")
        elif any(name.startswith("Doangaż") for name in names):
            profiles.add("extras")
            assert all(row["accepted_count"] == row["quantity"] for row in event_positions)
        else:
            profiles.add("full")
        if event["role"] == "education" and not education_checked:
            assert sum(row["quantity"] for row in event_positions) == 4
            education_checked = True
        if profiles == {"full", "missing", "extras"} and education_checked:
            break
    assert profiles == {"full", "missing", "extras"}
    assert education_checked

    educators = client.get("/admin/workforce/performers", params={"instrument": "edukator muzyczny", "city": "Warszawa"}).json()
    assert len(educators) == 3
    assert all(any(item["name"] == "edukator muzyczny" for item in row["instruments"]) for row in educators)
    trumpets = client.get("/admin/workforce/performers", params={"instrument": "trąbka", "max_rate": 490}).json()
    assert [row["last_name"] for row in trumpets] == ["Kowalczyk"]

    missing = next(
        position
        for event in event_rows
        for position in client.get(f"/admin/workforce/events/{event['id']}/positions").json()
        if position["accepted_count"] < position["quantity"]
    )
    invited = client.post(f"/admin/workforce/positions/{missing['id']}/engagements", json={"performer_id": trumpets[0]["id"], "fee": 480})
    assert invited.status_code == 201
    assert invited.json()["status"] == "sent"
    assert invited.json()["performer_name"] == "Doangaż — Paweł Kowalczyk"
    assert invited.json()["employment_type"] is None
    listed = client.get(f"/admin/workforce/events/{missing['event_id']}/engagements").json()
    assert any(row["id"] == invited.json()["id"] and row["status"] == "sent" for row in listed)
    again = client.post(f"/admin/workforce/positions/{missing['id']}/engagements", json={"performer_id": trumpets[0]["id"]})
    assert again.status_code == 409

    withdrawn = client.post(f"/admin/workforce/engagements/{invited.json()['id']}/cancel")
    assert withdrawn.status_code == 200 and withdrawn.json()["status"] == "cancelled"
    listed = client.get(f"/admin/workforce/events/{missing['event_id']}/engagements").json()
    assert next(row for row in listed if row["id"] == invited.json()["id"])["status"] == "cancelled"
    assert client.post(f"/admin/workforce/positions/{missing['id']}/engagements", json={"performer_id": trumpets[0]["id"]}).status_code == 201

    client.put("/config/state", json={"calendar": "real", "staffing": "real"})
    assert "X-Mock-Mode" not in client.get("/admin/workforce/events/15/positions").headers
