"""Sezony instytucji i nowe pola wydarzeń: typ, miejsce, koniec, strój (MVP-08–10).

Każdy test używa innego roku, bo sezony jednej instytucji nie mogą się nakładać,
a baza testowa jest wspólna dla całej sesji.
"""

import uuid

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, Event, Facility
from models.institution import StaffMember
from models.workforce import Notification, Organization, OrganizationMember
from scripts.seed_demo_filharmonia import ADMIN_PASSWORD, EMAIL_DOMAIN, ORG_SLUG, seed_demo_filharmonia
from services.institution.api import CURRENT_STATUSES
from utils.security import hash_admin_password

client = TestClient(app)
PASSWORD = "Qwerty12345"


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


def _admin_in(org_id: int, role: str) -> dict:
    email = f"{role}-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    admin = Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role="worker")
    db.add(admin)
    db.flush()
    db.add(OrganizationMember(organization_id=org_id, admin_id=admin.id, role=role))
    db.commit()
    db.close()
    return _login(email, PASSWORD)


def _other_org() -> tuple[int, dict]:
    suffix = uuid.uuid4().hex[:8]
    db = SessionLocal()
    org = Organization(name=f"Inna orkiestra {suffix}", slug=f"inna-{suffix}", status="active")
    db.add(org)
    db.commit()
    org_id = org.id
    db.close()
    return org_id, _admin_in(org_id, "owner")


def _facility(org_id: int) -> str:
    code = f"SALA-{uuid.uuid4().hex[:6].upper()}"
    db = SessionLocal()
    db.add(
        Facility(
            code=code,
            name="Sala koncertowa im. Stefana Strahla",
            city="Jelenia Góra",
            address="ul. Józefa Piłsudskiego 60",
            email="sala@example.com",
            organization_id=org_id,
        )
    )
    db.commit()
    db.close()
    return code


def _season(headers: dict, org_id: int, year: int) -> dict:
    response = client.post(
        "/admin/seasons",
        headers=headers,
        json={
            "organization_id": org_id,
            "name": f"Sezon {year}/{year + 1} {uuid.uuid4().hex[:4]}",
            "starts_on": f"{year}-09-01",
            "ends_on": f"{year + 1}-06-30",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _event(season_id: int, facility: str, event_date: str, **overrides) -> dict:
    payload = {
        "title": f"Koncert {uuid.uuid4().hex[:6]}",
        "season_id": season_id,
        "event_date": event_date,
        "start_time": "19:00",
        "end_time": "21:00",
        "event_type": "concert",
        "place_kind": "on_site",
        "facility_code": facility,
        "dress_code": "frak / czarna długa",
    }
    payload.update(overrides)
    return payload


AWAY = {
    "place_kind": "away",
    "facility_code": None,
    "venue_name": "Zdrojowy Teatr Animacji",
    "address": "Park Zdrojowy 1",
    "postal_code": "58-560",
    "city": "Jelenia Góra",
    "departure_time": "17:30",
}


def test_season_dates_are_checked_within_one_institution():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2031)
    assert season["status"] == "draft" and season["event_count"] == 0

    overlapping = {"organization_id": org_id, "name": "Nakłada się", "starts_on": "2032-01-01", "ends_on": "2032-12-31"}
    assert client.post("/admin/seasons", headers=inspector, json=overlapping).status_code == 422
    reversed_dates = {"organization_id": org_id, "name": "Odwrotnie", "starts_on": "2040-06-30", "ends_on": "2040-01-01"}
    assert client.post("/admin/seasons", headers=inspector, json=reversed_dates).status_code == 422

    # Inna instytucja ma własne sezony: te same daty nie kolidują, a sezonów filharmonii nie widzi.
    other_org_id, other_owner = _other_org()
    _season(other_owner, other_org_id, 2031)
    assert client.get("/admin/seasons", headers=other_owner, params={"organization_id": org_id}).status_code == 403
    assert all(row["organization_id"] == other_org_id for row in client.get("/admin/seasons", headers=other_owner).json())
    assert client.get(f"/admin/seasons/{season['id']}", headers=other_owner).status_code == 403

    hr = _headers("kadry")
    assert client.get(f"/admin/seasons/{season['id']}", headers=hr).status_code == 200
    assert client.patch(f"/admin/seasons/{season['id']}", headers=hr, json={"name": "Kadry"}).status_code == 403
    assert client.post("/admin/seasons", headers=_headers("biblioteka"), json={**overlapping, "starts_on": "2045-01-01", "ends_on": "2045-02-01"}).status_code == 403

    renamed = client.patch(f"/admin/seasons/{season['id']}", headers=_headers("dyrektor"), json={"name": "Sezon jubileuszowy"})
    assert renamed.status_code == 200 and renamed.json()["name"] == "Sezon jubileuszowy"

    facility = _facility(org_id)
    created = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2032-05-10"))
    assert created.status_code == 200, created.text
    narrowed = client.patch(f"/admin/seasons/{season['id']}", headers=inspector, json={"ends_on": "2032-04-30"})
    assert narrowed.status_code == 422
    assert [row["id"] for row in narrowed.json()["detail"]["events"]] == [created.json()["id"]]
    assert client.get(f"/admin/seasons/{season['id']}", headers=inspector).json()["event_count"] == 1


def test_season_event_type_and_place():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2033)
    facility = _facility(org_id)

    concert = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2033-10-10"))
    assert concert.status_code == 200, concert.text
    body = concert.json()
    assert (body["event_type"], body["role"], body["organization_id"]) == ("concert", "concert", org_id)
    assert (body["venue_name"], body["address"], body["city"]) == (
        "Sala koncertowa im. Stefana Strahla", "ul. Józefa Piłsudskiego 60", "Jelenia Góra",
    )
    assert body["dress_code"] == "frak / czarna długa" and body["status"] == "scheduled" and body["revision"] == 0

    rehearsal = client.post(
        "/admin/add-event", headers=inspector,
        json=_event(season["id"], facility, "2033-10-09", event_type="tutti_rehearsal", start_time="10:00", end_time="13:00"),
    )
    assert rehearsal.status_code == 200 and rehearsal.json()["role"] == "rehearsal"
    legacy_role = client.post(
        "/admin/add-event", headers=inspector, json={**_event(season["id"], facility, "2033-10-11", event_type=None), "role": "concert"},
    )
    assert legacy_role.json()["event_type"] == "concert"
    assert client.post(
        "/admin/add-event", headers=inspector, json={**_event(season["id"], facility, "2033-10-11", event_type=None), "role": "rehearsal"},
    ).status_code == 422

    # Obsada, rozliczenia i pulpit filtrują po role == "concert", więc nie widzą prób.
    listed = client.get("/admin/events", headers=inspector, params={"season_id": season["id"]}).json()
    assert {row["id"] for row in listed if row["role"] == "concert"} == {body["id"], legacy_role.json()["id"]}

    for day, event_type, role in (
        ("2033-10-12", "chamber_concert", "concert"),
        ("2033-10-13", "gala", "concert"),
        ("2033-10-14", "masterclass", "education"),
        ("2033-10-15", "meeting", "rehearsal"),
        ("2033-10-16", "travel", "rehearsal"),
    ):
        created = client.post(
            "/admin/add-event", headers=inspector,
            json=_event(season["id"], facility, day, event_type=event_type, start_time="10:00", end_time="12:00"),
        )
        assert created.status_code == 200, created.text
        assert created.json()["role"] == role

    away = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2033-11-19", **AWAY))
    assert away.status_code == 200, away.text
    assert (away.json()["facility_code"], away.json()["address"], away.json()["postal_code"]) == (None, "Park Zdrojowy 1", "58-560")
    no_address = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2033-11-19", **{**AWAY, "address": " "}))
    assert no_address.status_code == 422 and "adres" in no_address.json()["detail"]
    no_departure = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2033-11-19", **{**AWAY, "departure_time": None}))
    assert no_departure.status_code == 422 and "godzina wyjazdu" in no_departure.json()["detail"]

    other_org_id, _ = _other_org()
    for invalid in (
        {"facility_code": None},
        {"facility_code": _facility(other_org_id)},
        {"place_kind": None},
        {"event_date": "2034-07-01"},
        {"end_time": "18:00"},
    ):
        response = client.post("/admin/add-event", headers=inspector, json={**_event(season["id"], facility, "2033-12-01"), **invalid})
        assert response.status_code == 422, invalid

    moved = client.put(
        f"/admin/events/{body['id']}", headers=inspector,
        json={"place_kind": "away", **{key: AWAY[key] for key in ("venue_name", "address", "city", "departure_time")}},
    )
    assert moved.status_code == 200, moved.text
    assert (moved.json()["place_kind"], moved.json()["facility_code"], moved.json()["venue_name"]) == ("away", None, "Zdrojowy Teatr Animacji")


def test_season_events_require_institution_roles():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2035)
    facility = _facility(org_id)
    payload = _event(season["id"], facility, "2035-10-10")

    for login in ("kadry", "biblioteka", "dyrektor.artystyczny"):
        assert client.post("/admin/add-event", headers=_headers(login), json=payload).status_code == 403, login
    assert client.post("/admin/add-event", headers=_headers("dyrektor"), json=payload).status_code == 200
    event_id = client.post("/admin/add-event", headers=inspector, json=payload).json()["id"]

    hr = _headers("kadry")
    assert client.put(f"/admin/events/{event_id}", headers=hr, json={"address": "Inny adres"}).status_code == 403
    assert client.delete(f"/admin/events/{event_id}", headers=hr).status_code == 403

    other_org_id, other_owner = _other_org()
    assert client.put(f"/admin/events/{event_id}", headers=other_owner, json={"title": "Obcy"}).status_code == 404
    assert client.post("/admin/add-event", headers=other_owner, json=payload).status_code == 403

    # Wydarzenia bez sezonu zostają przy sprawdzaniu członkostwa: zwykły członek organizacji je edytuje.
    legacy = client.post(
        "/admin/add-event", headers=other_owner,
        json={"title": "Koncert bez sezonu", "event_date": "2035-10-10", "start_time": "19:00", "role": "concert", "organization_id": other_org_id},
    )
    assert legacy.status_code == 200, legacy.text
    member = _admin_in(other_org_id, "member")
    edited = client.put(f"/admin/events/{legacy.json()['id']}", headers=member, json={"title": "Zmieniony przez członka"})
    assert edited.status_code == 200, edited.text
    assert edited.json()["event_type"] == "concert"

    assert client.delete(f"/admin/events/{event_id}", headers=inspector).status_code == 200


def test_publish_season():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2037)
    facility = _facility(org_id)
    draft_event = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2037-10-10", end_time=None))
    assert draft_event.status_code == 200, draft_event.text
    event_id = draft_event.json()["id"]

    publish_url = f"/admin/seasons/{season['id']}/publish"
    for login in ("kadry", "biblioteka"):
        assert client.post(publish_url, headers=_headers(login)).status_code == 403, login
    blocked = client.post(publish_url, headers=inspector)
    assert blocked.status_code == 422
    assert blocked.json()["detail"]["events"] == [
        {"id": event_id, "title": draft_event.json()["title"], "event_date": "2037-10-10", "missing": ["end_time"]}
    ]
    assert client.put(f"/admin/events/{event_id}", headers=inspector, json={"end_time": "21:00"}).status_code == 200

    published = client.post(publish_url, headers=_headers("dyrektor.artystyczny"))
    assert published.status_code == 200, published.text
    assert published.json()["status"] == "published" and published.json()["published_by_staff_id"] is not None
    assert client.post(publish_url, headers=inspector).status_code == 409

    db = SessionLocal()
    try:
        with_accounts = (
            db.query(StaffMember)
            .filter(StaffMember.organization_id == org_id, StaffMember.user_id.isnot(None), StaffMember.status.in_(CURRENT_STATUSES))
            .count()
        )
        sent = db.query(Notification).filter(Notification.kind == "season_published", Notification.title.contains(season["name"])).count()
        assert sent == with_accounts >= 8
    finally:
        db.close()

    # Po publikacji wydarzenia nadal można dodawać, ale muszą być kompletne.
    assert client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2037-11-10", end_time=None)).status_code == 422
    added = client.post("/admin/add-event", headers=inspector, json=_event(season["id"], facility, "2037-11-10"))
    assert added.status_code == 200, added.text
    assert client.delete(f"/admin/events/{event_id}", headers=inspector).status_code == 409
    assert client.put(f"/admin/events/{event_id}", headers=inspector, json={"season_id": None}).status_code == 409

    empty = _season(inspector, org_id, 2039)
    assert client.post(f"/admin/seasons/{empty['id']}/publish", headers=_headers("dyrektor")).status_code == 200


def test_existing_events_without_season_keep_working():
    headers = _login("wilq.tester@gmail.com", PASSWORD)
    created = client.post(
        "/admin/add-event", headers=headers,
        json={"title": "Stare wydarzenie", "event_date": "2030-05-05", "start_time": "12:00", "facility_code": "FC-001", "role": "education"},
    )
    assert created.status_code == 200, created.text
    assert (created.json()["event_type"], created.json()["season_id"]) == ("education", None)
    updated = client.put(f"/admin/events/{created.json()['id']}", headers=headers, json={"role": "concert", "location": "Sala"})
    assert updated.status_code == 200
    assert (updated.json()["role"], updated.json()["event_type"]) == ("concert", "concert")
    db = SessionLocal()
    try:
        assert db.query(Event).filter(Event.id == created.json()["id"]).one().revision == 0
    finally:
        db.close()
    assert client.delete(f"/admin/events/{created.json()['id']}", headers=headers).status_code == 200
