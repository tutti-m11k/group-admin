"""Grafik muzyka: gra (pełne szczegóły) vs reszta orkiestry (szare koncerty)."""

import uuid
from datetime import date, timedelta

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Season
from models.institution import InstitutionSection, StaffMember
from models.programs import EventProgramItem
from models.workforce import Organization
from scripts.seed_demo_filharmonia import EMAIL_DOMAIN, ORG_SLUG, USER_PASSWORD, seed_demo_filharmonia

client = TestClient(app)


def _user(login: str) -> dict:
    response = client.post("/users/login", json={"email": f"{login}@{EMAIL_DOMAIN}", "password": USER_PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _admin(login: str) -> dict:
    from scripts.seed_demo_filharmonia import ADMIN_PASSWORD

    response = client.post("/admin/login", json={"email": f"{login}@{EMAIL_DOMAIN}", "password": ADMIN_PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _org_id() -> int:
    seed_demo_filharmonia()
    db = SessionLocal()
    try:
        return db.query(Organization.id).filter(Organization.slug == ORG_SLUG).scalar()
    finally:
        db.close()


def _section(org_id: int, name: str) -> int:
    db = SessionLocal()
    try:
        return (
            db.query(InstitutionSection.id)
            .filter(InstitutionSection.organization_id == org_id, InstitutionSection.name == name)
            .scalar()
        )
    finally:
        db.close()


def _staff_id(login: str) -> int:
    db = SessionLocal()
    try:
        return db.query(StaffMember.id).filter(StaffMember.email == f"{login}@{EMAIL_DOMAIN}").scalar()
    finally:
        db.close()


def _make_event(
    org_id: int,
    *,
    season_id: int,
    title: str,
    day: date,
    event_type: str = "concert",
    parent_event_id: int | None = None,
) -> int:
    payload = {
        "title": title,
        "season_id": season_id,
        "event_date": day.isoformat(),
        "start_time": "19:00",
        "end_time": "21:00",
        "event_type": event_type,
        "place_kind": "away",
        "venue_name": "Filharmonia Sudecka",
        "address": "ul. Słowackiego 4",
        "postal_code": "58-300",
        "city": "Wałbrzych",
        "departure_time": "16:30",
        "dress_code": "frak",
    }
    if parent_event_id is not None:
        payload["parent_event_id"] = parent_event_id
        payload["start_time"] = "10:00"
        payload["end_time"] = "12:00"
    response = client.post("/admin/add-event", headers=_admin("inspektor"), json=payload)
    assert response.status_code == 200, response.text
    return response.json()["id"]


def _publish_lineup(event_id: int, section_id: int, staff_ids: list[int]) -> None:
    inspector = _admin("inspektor")
    base = f"/admin/lineups/events/{event_id}/sections/{section_id}"
    assert client.put(f"/admin/events/{event_id}/requirements", headers=inspector, json={
        "items": [{"section_id": section_id, "required_count": max(len(staff_ids), 1)}]
    }).status_code == 200
    assert client.put(base, headers=inspector, json={"staff_ids": staff_ids}).status_code == 200
    assert client.post(f"{base}/submit", headers=inspector).status_code == 200
    assert client.post(f"{base}/approve", headers=inspector).status_code == 200
    assert client.post(f"{base}/publish", headers=inspector).status_code == 200


def _season(org_id: int, year: int, *, published: bool) -> int:
    inspector = _admin("inspektor")
    season = client.post(
        "/admin/seasons",
        headers=inspector,
        json={
            "organization_id": org_id,
            "name": f"Grafik {year} {uuid.uuid4().hex[:4]}",
            "starts_on": f"{year}-09-01",
            "ends_on": f"{year + 1}-06-30",
        },
    )
    assert season.status_code == 201, season.text
    season_id = season.json()["id"]
    if published:
        db = SessionLocal()
        try:
            db.query(Season).filter(Season.id == season_id).update({"status": "published"})
            db.commit()
        finally:
            db.close()
    return season_id


def test_schedule_playing_vs_other_and_draft_hidden():
    org_id = _org_id()
    violins = _section(org_id, "Skrzypce I")
    muzyk = _staff_id("muzyk")
    year = 2081
    published_season = _season(org_id, year, published=True)
    draft_season = _season(org_id, year + 1, published=False)

    day_play = date(year, 11, 10)
    day_other = date(year, 11, 20)
    day_draft = date(year + 1, 11, 5)

    playing_id = _make_event(org_id, season_id=published_season, title="Koncert w którym gra", day=day_play)
    other_id = _make_event(org_id, season_id=published_season, title="Koncert orkiestry bez skrzypiec", day=day_other)
    draft_id = _make_event(org_id, season_id=draft_season, title="Sezon draft", day=day_draft)
    rehearsal_id = _make_event(
        org_id,
        season_id=published_season,
        title="Próba tutti",
        day=day_play - timedelta(days=1),
        event_type="tutti_rehearsal",
        parent_event_id=playing_id,
    )

    db = SessionLocal()
    try:
        db.add(EventProgramItem(event_id=playing_id, position=0, composer="Beethoven", title="V symfonia"))
        db.add(EventProgramItem(event_id=other_id, position=0, composer="Mozart", title="Requiem"))
        db.commit()
    finally:
        db.close()

    _publish_lineup(playing_id, violins, [muzyk])

    headers = _user("muzyk")
    listed = client.get(
        "/users/schedule",
        headers=headers,
        params={"from": f"{year}-09-01", "to": f"{year + 2}-06-30"},
    )
    assert listed.status_code == 200, listed.text
    items = {row["id"]: row for row in listed.json()["items"]}

    assert draft_id not in items
    assert items[playing_id]["participation"] == "playing"
    assert items[playing_id]["dress_code"] == "frak"
    assert "Beethoven" in (items[playing_id]["program_summary"] or "")
    assert items[other_id]["participation"] == "other"
    assert "dress_code" not in items[other_id]
    assert "venue_name" not in items[other_id]
    assert "Mozart" in (items[other_id]["program_summary"] or "")
    assert items[rehearsal_id]["participation"] == "playing"

    detail = client.get(f"/users/schedule/{playing_id}", headers=headers)
    assert detail.status_code == 200, detail.text
    assert detail.json()["dress_code"] == "frak"
    assert any(item["title"] == "V symfonia" for item in detail.json()["program"])

    forbidden = client.get(f"/users/schedule/{other_id}", headers=headers)
    assert forbidden.status_code == 403

    missing = client.get(f"/users/schedule/{draft_id}", headers=headers)
    assert missing.status_code in (403, 404)


def test_schedule_pulls_parent_concert_outside_window():
    """Próba w oknie dat → API dociąga koncert-rodzica poza oknem (grupa ma tytuł)."""
    org_id = _org_id()
    violins = _section(org_id, "Skrzypce I")
    muzyk = _staff_id("muzyk")
    year = 2083
    season_id = _season(org_id, year, published=True)
    concert_day = date(year, 12, 5)
    rehearsal_day = date(year, 12, 4)
    concert_id = _make_event(org_id, season_id=season_id, title="Koncert poza oknem", day=concert_day)
    rehearsal_id = _make_event(
        org_id,
        season_id=season_id,
        title="Próba w oknie",
        day=rehearsal_day,
        event_type="tutti_rehearsal",
        parent_event_id=concert_id,
    )
    _publish_lineup(concert_id, violins, [muzyk])

    headers = _user("muzyk")
    listed = client.get(
        "/users/schedule",
        headers=headers,
        params={"from": rehearsal_day.isoformat(), "to": rehearsal_day.isoformat()},
    )
    assert listed.status_code == 200, listed.text
    items = {row["id"]: row for row in listed.json()["items"]}
    assert rehearsal_id in items
    assert concert_id in items
    assert items[concert_id]["participation"] == "playing"
    assert items[rehearsal_id]["parent_event_id"] == concert_id
