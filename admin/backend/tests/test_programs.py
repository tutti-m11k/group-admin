"""Program wydarzenia i wymagania składu sekcji (MVP-13–14).

Lata sezonów nie pokrywają się z `test_seasons.py`, bo baza testowa jest wspólna dla sesji.
"""

import uuid

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, Event, EventProgramItem, EventSectionRequirement, InstitutionSection
from models.workforce import Organization, OrganizationMember
from scripts.seed_demo_filharmonia import ADMIN_PASSWORD, EMAIL_DOMAIN, ORG_SLUG, seed_demo_filharmonia
from utils.security import hash_admin_password

client = TestClient(app)
PASSWORD = "Qwerty12345"

PROGRAM = [
    {"composer": "Gustav Mahler", "title": "Symfonia nr 1 D-dur „Tytan”", "duration_min": 55},
    {"composer": "  ", "title": "Hymn instytucji", "notes": "na bis"},
    {"composer": "Wojciech Kilar", "title": "Orawa", "duration_min": 9},
]


def _login(email: str, password: str) -> dict:
    response = client.post("/admin/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _headers(login: str) -> dict:
    return _login(f"{login}@{EMAIL_DOMAIN}", ADMIN_PASSWORD)


def _org_id() -> int:
    seed_demo_filharmonia()
    db = SessionLocal()
    try:
        return db.query(Organization.id).filter(Organization.slug == ORG_SLUG).scalar()
    finally:
        db.close()


def _sections(org_id: int, kind: str) -> list[int]:
    db = SessionLocal()
    try:
        rows = (
            db.query(InstitutionSection.id)
            .filter(InstitutionSection.organization_id == org_id, InstitutionSection.kind == kind)
            .order_by(InstitutionSection.sort_order)
            .all()
        )
        return [row.id for row in rows]
    finally:
        db.close()


def _other_org() -> tuple[int, dict]:
    suffix = uuid.uuid4().hex[:8]
    email = f"owner-{suffix}@example.com"
    db = SessionLocal()
    org = Organization(name=f"Inna orkiestra {suffix}", slug=f"inna-{suffix}", status="active")
    admin = Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role="worker")
    db.add_all([org, admin])
    db.flush()
    db.add(OrganizationMember(organization_id=org.id, admin_id=admin.id, role="owner"))
    db.commit()
    org_id = org.id
    db.close()
    return org_id, _login(email, PASSWORD)


def _season_event(org_id: int, year: int) -> int:
    inspector = _headers("inspektor")
    season = client.post(
        "/admin/seasons",
        headers=inspector,
        json={"organization_id": org_id, "name": f"Sezon {year} {uuid.uuid4().hex[:4]}", "starts_on": f"{year}-09-01", "ends_on": f"{year + 1}-06-30"},
    )
    assert season.status_code == 201, season.text
    event = client.post(
        "/admin/add-event",
        headers=inspector,
        json={
            "title": "Koncert symfoniczny — Mahler",
            "season_id": season.json()["id"],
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
    return event.json()["id"]


def test_program_is_replaced_in_order():
    org_id = _org_id()
    event_id = _season_event(org_id, 2051)
    inspector = _headers("inspektor")
    url = f"/admin/events/{event_id}/program"

    empty = client.get(url, headers=inspector)
    assert empty.status_code == 200 and empty.json()["items"] == [] and empty.json()["can_edit"] is True

    saved = client.put(url, headers=inspector, json={"items": PROGRAM})
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert [(row["position"], row["composer"], row["title"]) for row in body["items"]] == [
        (1, "Gustav Mahler", "Symfonia nr 1 D-dur „Tytan”"),
        (2, None, "Hymn instytucji"),
        (3, "Wojciech Kilar", "Orawa"),
    ]
    assert body["total_duration_min"] == 64

    reordered = client.put(url, headers=inspector, json={"items": [PROGRAM[2], PROGRAM[0]]})
    assert [row["title"] for row in reordered.json()["items"]] == ["Orawa", "Symfonia nr 1 D-dur „Tytan”"]
    assert [row["title"] for row in client.get(url, headers=inspector).json()["items"]] == ["Orawa", "Symfonia nr 1 D-dur „Tytan”"]

    db = SessionLocal()
    try:
        assert db.query(Event).filter(Event.id == event_id).one().program == (
            "Wojciech Kilar – Orawa\nGustav Mahler – Symfonia nr 1 D-dur „Tytan”"
        )
        assert db.query(EventProgramItem).filter(EventProgramItem.event_id == event_id).count() == 2
    finally:
        db.close()

    for invalid in ({"title": " "}, {"title": "Utwór", "duration_min": 0}):
        assert client.put(url, headers=inspector, json={"items": [invalid]}).status_code == 422, invalid

    cleared = client.put(url, headers=inspector, json={"items": []})
    assert cleared.status_code == 200 and cleared.json()["items"] == []


def test_section_requirements():
    org_id = _org_id()
    event_id = _season_event(org_id, 2053)
    inspector = _headers("inspektor")
    url = f"/admin/events/{event_id}/requirements"
    orchestra = _sections(org_id, "orchestra")
    office = _sections(org_id, "office")

    listed = client.get(url, headers=inspector).json()
    assert [row["section_id"] for row in listed["items"]] == orchestra
    assert all(row["required_count"] == 0 for row in listed["items"]) and listed["total_required"] == 0
    assert listed["items"][0]["staff_count"] > 0

    first, second, third = orchestra[:3]
    saved = client.put(url, headers=inspector, json={"items": [
        {"section_id": first, "required_count": 12, "notes": "z koncertmistrzem"},
        {"section_id": second, "required_count": 10},
        {"section_id": third, "required_count": 0},
    ]})
    assert saved.status_code == 200, saved.text
    counts = {row["section_id"]: row["required_count"] for row in saved.json()["items"]}
    assert (counts[first], counts[second], counts[third], saved.json()["total_required"]) == (12, 10, 0, 22)

    updated = client.put(url, headers=inspector, json={"items": [
        {"section_id": second, "required_count": 8},
        {"section_id": third, "required_count": 6},
    ]})
    counts = {row["section_id"]: row["required_count"] for row in updated.json()["items"]}
    assert (counts[first], counts[second], counts[third]) == (0, 8, 6)
    db = SessionLocal()
    try:
        stored = db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event_id).all()
        assert sorted(row.section_id for row in stored) == sorted([second, third])
    finally:
        db.close()

    other_org_id, _ = _other_org()
    db = SessionLocal()
    foreign = InstitutionSection(organization_id=other_org_id, name="Skrzypce I", kind="orchestra")
    db.add(foreign)
    db.commit()
    foreign_id = foreign.id
    db.close()
    for invalid in (
        [{"section_id": office[0], "required_count": 1}],
        [{"section_id": foreign_id, "required_count": 1}],
        [{"section_id": first, "required_count": 1}, {"section_id": first, "required_count": 2}],
        [{"section_id": first, "required_count": -1}],
    ):
        assert client.put(url, headers=inspector, json={"items": invalid}).status_code == 422, invalid

    # Usunięcie wydarzenia usuwa jego program i wymagania.
    client.put(f"/admin/events/{event_id}/program", headers=inspector, json={"items": PROGRAM})
    assert client.delete(f"/admin/events/{event_id}", headers=inspector).status_code == 200
    db = SessionLocal()
    try:
        assert db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event_id).count() == 0
        assert db.query(EventProgramItem).filter(EventProgramItem.event_id == event_id).count() == 0
    finally:
        db.close()


def test_program_permissions_and_isolation():
    org_id = _org_id()
    event_id = _season_event(org_id, 2055)
    program_url = f"/admin/events/{event_id}/program"
    requirements_url = f"/admin/events/{event_id}/requirements"
    requirement = {"items": [{"section_id": _sections(org_id, "orchestra")[0], "required_count": 4}]}

    # Dyrektor artystyczny nie edytuje wydarzeń sezonu, ale układa program i wymagania.
    artistic = _headers("dyrektor.artystyczny")
    assert client.put(f"/admin/events/{event_id}", headers=artistic, json={"title": "Zmiana"}).status_code == 403
    assert client.put(program_url, headers=artistic, json={"items": PROGRAM}).status_code == 200
    assert client.put(requirements_url, headers=artistic, json=requirement).status_code == 200
    assert client.put(program_url, headers=_headers("dyrektor"), json={"items": PROGRAM[:1]}).status_code == 200

    for login in ("kadry", "biblioteka"):
        headers = _headers(login)
        program = client.get(program_url, headers=headers)
        assert program.status_code == 200 and program.json()["can_edit"] is False, login
        assert len(program.json()["items"]) == 1
        requirements = client.get(requirements_url, headers=headers)
        assert requirements.status_code == 200 and requirements.json()["total_required"] == 4, login
        assert client.put(program_url, headers=headers, json={"items": []}).status_code == 403, login
        assert client.put(requirements_url, headers=headers, json={"items": []}).status_code == 403, login

    other_org_id, other_owner = _other_org()
    for url in (program_url, requirements_url):
        assert client.get(url, headers=other_owner).status_code == 404
        assert client.put(url, headers=other_owner, json={"items": []}).status_code == 404
    assert client.get("/admin/events/999999/program", headers=artistic).status_code == 404

    # Wydarzenie bez sezonu: program edytuje każdy członek organizacji, jak resztę wydarzenia.
    legacy = client.post(
        "/admin/add-event", headers=other_owner,
        json={"title": "Koncert bez sezonu", "event_date": "2055-10-10", "start_time": "19:00", "role": "concert", "organization_id": other_org_id},
    )
    assert legacy.status_code == 200, legacy.text
    saved = client.put(f"/admin/events/{legacy.json()['id']}/program", headers=other_owner, json={"items": PROGRAM})
    assert saved.status_code == 200 and len(saved.json()["items"]) == 3
    assert client.get(f"/admin/events/{legacy.json()['id']}/requirements", headers=other_owner).json()["items"] == []
