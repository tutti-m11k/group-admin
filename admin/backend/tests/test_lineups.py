"""Składy sekcji: zgłoszenie, zatwierdzenie, zwrot i publikacja (MVP-16–18).

Lata sezonów (2071+) nie pokrywają się z innymi testami, bo baza testowa jest wspólna dla sesji.
"""

import uuid

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Season
from models.institution import InstitutionSection, StaffMember
from models.lineups import LineupSection
from models.workforce import Notification, Organization
from scripts.seed_demo_filharmonia import ADMIN_PASSWORD, EMAIL_DOMAIN, ORG_SLUG, USER_PASSWORD, seed_demo_filharmonia
from services.lineups import api as lineups_api
from services.lineups import logic as lineups_logic

client = TestClient(app)


def _admin(login: str) -> dict:
    response = client.post("/admin/login", json={"email": f"{login}@{EMAIL_DOMAIN}", "password": ADMIN_PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _user(login: str) -> dict:
    response = client.post("/users/login", json={"email": f"{login}@{EMAIL_DOMAIN}", "password": USER_PASSWORD})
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


def _section_staff(section_id: int) -> list[int]:
    db = SessionLocal()
    try:
        rows = db.query(StaffMember.id).filter(StaffMember.section_id == section_id).order_by(StaffMember.id).all()
        return [row.id for row in rows]
    finally:
        db.close()


def _staff_id(login: str) -> int:
    db = SessionLocal()
    try:
        return db.query(StaffMember.id).filter(StaffMember.email == f"{login}@{EMAIL_DOMAIN}").scalar()
    finally:
        db.close()


def _event(org_id: int, year: int, *, published: bool = False) -> tuple[int, int]:
    inspector = _admin("inspektor")
    season = client.post(
        "/admin/seasons",
        headers=inspector,
        json={
            "organization_id": org_id,
            "name": f"Sezon {year} {uuid.uuid4().hex[:4]}",
            "starts_on": f"{year}-09-01",
            "ends_on": f"{year + 1}-06-30",
        },
    )
    assert season.status_code == 201, season.text
    season_id = season.json()["id"]
    event = client.post(
        "/admin/add-event",
        headers=inspector,
        json={
            "title": "Koncert symfoniczny",
            "season_id": season_id,
            "event_date": f"{year}-11-20",
            "start_time": "19:00",
            "end_time": "21:00",
            "event_type": "concert",
            "place_kind": "away",
            "venue_name": "Filharmonia Sudecka",
            "address": "ul. Słowackiego 4",
            "postal_code": "58-300",
            "city": "Wałbrzych",
            "departure_time": "16:30",
        },
    )
    assert event.status_code == 200, event.text
    if published:
        db = SessionLocal()
        try:
            db.query(Season).filter(Season.id == season_id).update({"status": "published"})
            db.commit()
        finally:
            db.close()
    return event.json()["id"], season_id


def _require(event_id: int, counts: dict[int, int]) -> None:
    response = client.put(
        f"/admin/events/{event_id}/requirements",
        headers=_admin("inspektor"),
        json={"items": [{"section_id": section_id, "required_count": count} for section_id, count in counts.items()]},
    )
    assert response.status_code == 200, response.text


def _notifications(kind: str, login: str, link: str | None = None) -> list[Notification]:
    db = SessionLocal()
    try:
        staff = db.query(StaffMember).filter(StaffMember.email == f"{login}@{EMAIL_DOMAIN}").one()
        query = db.query(Notification).filter(Notification.kind == kind, Notification.user_id == staff.user_id)
        if link is not None:
            query = query.filter(Notification.link == link)
        return query.order_by(Notification.id).all()
    finally:
        db.close()


def _section_payload(payload: dict, section_id: int) -> dict:
    return next(item for item in payload["sections"] if item["section_id"] == section_id)


def test_requirements_create_and_prune_draft_lineups():
    org_id = _org_id()
    violins, cellos = _section(org_id, "Skrzypce I"), _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2071)
    _require(event_id, {violins: 8, cellos: 4})

    lineup = client.get(f"/admin/lineups/events/{event_id}", headers=_admin("inspektor"))
    assert lineup.status_code == 200, lineup.text
    sections = {item["section_id"]: item for item in lineup.json()["sections"]}
    assert set(sections) == {violins, cellos}
    assert sections[violins]["status"] == "draft"
    assert sections[violins]["required_count"] == 8
    assert sections[violins]["members"] == []
    assert sections[violins]["candidates"]
    assert sections[violins]["can_edit"] and sections[violins]["can_review"]

    _require(event_id, {violins: 8})
    remaining = client.get(f"/admin/lineups/events/{event_id}", headers=_admin("inspektor")).json()
    assert [item["section_id"] for item in remaining["sections"]] == [violins]

    assert lineups_api.event_lineup(SessionLocal(), event_id) == {
        violins: {"status": "draft", "required": 8, "staff_ids": []}
    }


def test_full_flow_with_return_and_notifications():
    org_id = _org_id()
    cellos = _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2073, published=True)
    _require(event_id, {cellos: 3})
    lineup_link = f"groupadmin://lineups/{event_id}"
    assert _notifications("lineup_needed", "kierownik.wiolonczel", lineup_link), "kierownik dostaje prośbę o skład"
    inspector_before = len(_notifications("lineup_submitted", "inspektor"))

    leader = _user("kierownik.wiolonczel")
    inspector = _admin("inspektor")
    base = f"/users/lineups/events/{event_id}/sections/{cellos}"
    people = _section_staff(cellos)[:3]

    mine = client.get("/users/lineups/mine", headers=leader)
    assert mine.status_code == 200, mine.text
    assert any(item["event_id"] == event_id and item["status"] == "draft" for item in mine.json()["items"])

    empty_submit = client.post(f"{base}/submit", headers=leader)
    assert empty_submit.status_code == 422

    saved = client.put(base, headers=leader, json={"staff_ids": people})
    assert saved.status_code == 200, saved.text
    assert [member["staff_id"] for member in saved.json()["section"]["members"]] == people

    submitted = client.post(f"{base}/submit", headers=leader)
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["section"]["status"] == "submitted"
    assert len(_notifications("lineup_submitted", "inspektor")) == inspector_before + 1

    locked = client.put(base, headers=leader, json={"staff_ids": people[:1]})
    assert locked.status_code == 409

    admin_base = f"/admin/lineups/events/{event_id}/sections/{cellos}"
    assert client.post(f"{admin_base}/publish", headers=inspector).status_code == 409
    assert client.post(f"{admin_base}/return", headers=inspector, json={"note": "  "}).status_code == 422

    returned = client.post(f"{admin_base}/return", headers=inspector, json={"note": "Zamień drugi pulpit"})
    assert returned.status_code == 200, returned.text
    section = _section_payload(returned.json(), cellos)
    assert section["status"] == "draft" and section["note"] == "Zamień drugi pulpit"
    assert _notifications("lineup_returned", "kierownik.wiolonczel", lineup_link)

    client.put(base, headers=leader, json={"staff_ids": list(reversed(people))})
    resubmitted = client.post(f"{base}/submit", headers=leader)
    assert resubmitted.json()["section"]["note"] is None

    assert client.post(f"{admin_base}/approve", headers=inspector).json()
    published = client.post(f"{admin_base}/publish", headers=inspector)
    assert published.status_code == 200, published.text
    assert _section_payload(published.json(), cellos)["status"] == "published"

    db = SessionLocal()
    try:
        assert lineups_api.published_staff_ids(db, event_id) == sorted(people)
    finally:
        db.close()
    for login in ("kierownik.wiolonczel", "muzyk"):
        expected = _staff_id(login) in people
        assert bool(_notifications("lineup_published", login, f"groupadmin://schedule/{event_id}")) == expected

    changed = client.put(base, headers=leader, json={"staff_ids": people[:2]})
    assert changed.json()["section"]["status"] == "draft"
    db = SessionLocal()
    try:
        assert lineups_api.published_staff_ids(db, event_id) == []
    finally:
        db.close()


def test_section_leader_edits_only_own_section():
    org_id = _org_id()
    violins, cellos = _section(org_id, "Skrzypce I"), _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2075, published=True)
    _require(event_id, {violins: 2, cellos: 2})
    leader = _user("kierownik.wiolonczel")

    foreign = client.put(
        f"/users/lineups/events/{event_id}/sections/{violins}", headers=leader, json={"staff_ids": _section_staff(violins)[:2]}
    )
    assert foreign.status_code == 403
    assert client.get(f"/users/lineups/events/{event_id}/sections/{violins}", headers=leader).status_code == 403

    wrong_people = client.put(
        f"/users/lineups/events/{event_id}/sections/{cellos}", headers=leader, json={"staff_ids": _section_staff(violins)[:1]}
    )
    assert wrong_people.status_code == 422

    musician = _user("muzyk")
    assert client.get(f"/users/lineups/events/{event_id}/sections/{cellos}", headers=musician).status_code == 403
    assert client.get("/users/lineups/mine", headers=musician).json() == {"items": []}

    mine = client.get("/users/lineups/mine", headers=leader).json()["items"]
    assert {item["section_id"] for item in mine if item["event_id"] == event_id} == {cellos}

    review = client.post(f"/admin/lineups/events/{event_id}/sections/{cellos}/approve", headers=_admin("kadry"))
    assert review.status_code == 403


def test_draft_season_is_hidden_in_app():
    org_id = _org_id()
    cellos = _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2077)
    _require(event_id, {cellos: 2})
    assert not _notifications_for_event("lineup_needed", event_id)

    leader = _user("kierownik.wiolonczel")
    assert client.get(f"/users/lineups/events/{event_id}/sections/{cellos}", headers=leader).status_code == 404
    assert all(item["event_id"] != event_id for item in client.get("/users/lineups/mine", headers=leader).json()["items"])


def _notifications_for_event(kind: str, event_id: int) -> list[Notification]:
    db = SessionLocal()
    try:
        return (
            db.query(Notification)
            .filter(Notification.kind == kind, Notification.link == f"groupadmin://lineups/{event_id}")
            .all()
        )
    finally:
        db.close()


def test_absent_musician_is_flagged_and_does_not_block(monkeypatch):
    org_id = _org_id()
    cellos = _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2079)
    _require(event_id, {cellos: 2})
    people = _section_staff(cellos)[:2]
    monkeypatch.setattr(lineups_logic, "absent_staff_ids", lambda *args, **kwargs: {people[0]})

    inspector = _admin("inspektor")
    base = f"/admin/lineups/events/{event_id}/sections/{cellos}"
    saved = client.put(base, headers=inspector, json={"staff_ids": people})
    section = _section_payload(saved.json(), cellos)
    assert section["absent_count"] == 1
    assert [member["absent"] for member in section["members"]] == [True, False]
    assert client.post(f"{base}/submit", headers=inspector).status_code == 200


def test_season_overview_and_access():
    org_id = _org_id()
    violins, cellos = _section(org_id, "Skrzypce I"), _section(org_id, "Wiolonczele")
    event_id, season_id = _event(org_id, 2081)
    _require(event_id, {violins: 6, cellos: 3})
    inspector = _admin("inspektor")
    client.put(
        f"/admin/lineups/events/{event_id}/sections/{cellos}",
        headers=inspector,
        json={"staff_ids": _section_staff(cellos)[:2]},
    )

    overview = client.get(f"/admin/lineups/seasons/{season_id}/overview", headers=inspector)
    assert overview.status_code == 200, overview.text
    body = overview.json()
    assert {section["id"] for section in body["sections"]} == {violins, cellos}
    row = next(item for item in body["events"] if item["id"] == event_id)
    assert row["cells"][str(cellos)] == {"status": "draft", "required": 3, "filled": 2}

    from tests.test_programs import _other_org

    _, outsider = _other_org()
    assert client.get(f"/admin/lineups/seasons/{season_id}/overview", headers=outsider).status_code == 404
    assert client.get(f"/admin/lineups/events/{event_id}", headers=outsider).status_code == 404

    db = SessionLocal()
    try:
        assert db.query(LineupSection).filter(LineupSection.event_id == event_id).count() == 2
    finally:
        db.close()
