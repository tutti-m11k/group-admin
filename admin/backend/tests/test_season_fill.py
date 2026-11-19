"""Uzupełnianie kalendarza sezonu: parser, podgląd, zapis, próby, braki i seed (MVP-08–10, 13).

Lata sezonów w testach ręcznych zaczynają się od 2061, żeby nie pokrywały się
z `test_seasons.py` i `test_programs.py`. Seed używa prawdziwego sezonu 2026/2027.
"""

import json
import urllib.error
import uuid
from io import BytesIO

from fastapi.testclient import TestClient
from openpyxl import Workbook

from database import SessionLocal
from main import app
from models import Event, EventChange, Facility
from models.institution import StaffMember
from models.programs import EventProgramItem, EventSectionRequirement
from models.workforce import Notification, Organization
from scripts.seed_demo_filharmonia import ADMIN_PASSWORD, EMAIL_DOMAIN, ORG_SLUG, seed_demo_filharmonia
from services.calendar_management.import_export import COLUMNS
from services.calendar_management.seed import seed_events_and_lineups
from services.calendar_management.sources.filharmonia_dolnoslaska import SNAPSHOT_PATH, parse

client = TestClient(app)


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


def _facility(org_id: int) -> str:
    code = f"SALA-{uuid.uuid4().hex[:6].upper()}"
    db = SessionLocal()
    db.add(Facility(code=code, name="Sala testowa", city="Jelenia Góra", address="ul. Testowa 1", email=f"{code.lower()}@example.com", organization_id=org_id))
    db.commit()
    db.close()
    return code


def _season(headers: dict, org_id: int, year: int) -> dict:
    response = client.post(
        "/admin/seasons",
        headers=headers,
        json={"organization_id": org_id, "name": f"Sezon {year} {uuid.uuid4().hex[:4]}", "starts_on": f"{year}-09-01", "ends_on": f"{year + 1}-06-30"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _settings(facility: str) -> dict:
    return {
        "source_url": "https://filharmoniadolnoslaska.pl/repertuar",
        "rehearsal_room": "Sala domowa",
        "rooms": {
            "Sala domowa": {"place_kind": "on_site", "facility_code": facility},
            "Teatr": {
                "place_kind": "away",
                "venue_name": "Teatr",
                "address": "Rynek 1",
                "city": "Jelenia Góra",
                "departure_time": "16:30",
            },
        },
        "series": {
            "Koncert symfoniczny": {
                "event_type": "concert",
                "dress_code": "frak / czarna długa",
                "duration_min": 120,
                "uses_orchestra": True,
                "rehearsals": [
                    {"event_type": "section_rehearsal", "days_before": 2, "start_time": "10:00", "end_time": "13:00"},
                    {"event_type": "tutti_rehearsal", "days_before": 1, "start_time": "10:00", "end_time": "13:00"},
                    {"event_type": "dress_rehearsal", "days_before": 0, "start_time": "10:00", "end_time": "13:00"},
                ],
                "requirements": [{"section_name": "Skrzypce I", "required_count": 10}],
            }
        },
    }


def _row(external_id: str, day: str, room: str = "Sala domowa", hour: str = "19:00", **extra) -> dict:
    row = {
        "external_id": external_id,
        "title": extra.pop("title", "Koncert testowy"),
        "starts_at": f"{day}T{hour}",
        "series": "Koncert symfoniczny",
        "room": room,
        "orchestra": True,
        "program": [{"composer": "Gustav Mahler", "title": "Symfonia nr 1"}],
        "performers": [{"name": "Anna Nowak", "role": "fortepian"}],
    }
    row.update(extra)
    return row


def _count(season_id: int) -> int:
    db = SessionLocal()
    try:
        return db.query(Event.id).filter(Event.season_id == season_id).count()
    finally:
        db.close()


def test_parser_reads_saved_html_without_network():
    html_path = SNAPSHOT_PATH.with_suffix(".html")
    rows = parse(html_path.read_text(encoding="utf-8"))
    snapshot = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))["events"]
    assert len(rows) == 41
    assert len({row["external_id"] for row in rows}) == 41
    assert [row["external_id"] for row in rows] == [row["external_id"] for row in snapshot]
    assert rows[0]["program"] == snapshot[0]["program"]
    assert rows[0]["performers"] == snapshot[0]["performers"]
    assert sum(row["orchestra"] for row in rows) == 9


def test_preview_statuses_do_not_write():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2061)
    facility = _facility(org_id)
    saved = client.put(f"/admin/seasons/{season['id']}/import-settings", headers=inspector, json=_settings(facility))
    assert saved.status_code == 200, saved.text

    url = f"/admin/seasons/{season['id']}/import/preview"
    first, second = "a-1", "a-2"
    payload = {"source": "rows", "rows": [_row(first, "2061-11-20"), _row(second, "2061-12-01", title="Drugi")]}
    before = _count(season["id"])
    preview = client.post(url, headers=inspector, json=payload)
    assert preview.status_code == 200, preview.text
    assert _count(season["id"]) == before
    assert {row["external_id"]: row["status"] for row in preview.json()["rows"]} == {first: "new", second: "new"}
    assert len(preview.json()["rows"][0]["rehearsals"]) == 3

    applied = client.post(f"/admin/seasons/{season['id']}/import/apply", headers=inspector, json=payload)
    assert applied.status_code == 200, applied.text
    assert applied.json()["added"] == 2 + 6

    same = client.post(url, headers=inspector, json=payload)
    assert {row["status"] for row in same.json()["rows"]} == {"unchanged"}

    changed = client.post(url, headers=inspector, json={"source": "rows", "rows": [_row(first, "2061-11-20", hour="20:00"), _row("pozniej", "2063-01-01"), _row("brak-sali", "2061-11-21", room="Nieznana")]})
    by_id = {row["external_id"]: row for row in changed.json()["rows"]}
    assert by_id[first]["status"] == "changed"
    assert any(diff["field"] == "start_time" and diff["new"] == "20:00" for diff in by_id[first]["diffs"])
    assert by_id["pozniej"]["status"] == "outside"
    assert by_id["brak-sali"]["status"] == "incomplete" and "place_kind" in by_id["brak-sali"]["missing"]
    assert by_id[second]["status"] == "disappeared"
    assert _count(season["id"]) == before + 8


def test_apply_is_idempotent_and_records_published_changes(monkeypatch):
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2063)
    facility = _facility(org_id)
    assert client.put(f"/admin/seasons/{season['id']}/import-settings", headers=inspector, json=_settings(facility)).status_code == 200
    payload = {"source": "rows", "rows": [_row("b-1", "2063-11-20"), _row("b-2", "2063-12-01", title="Zostaje")]}
    assert client.post(f"/admin/seasons/{season['id']}/import/apply", headers=inspector, json=payload).status_code == 200

    blocked = client.post(
        f"/admin/seasons/{season['id']}/import/apply",
        headers=inspector,
        json={"source": "rows", "rows": [_row("brak", "2063-11-21", room="Nieznana")], "external_ids": ["brak"]},
    )
    assert blocked.status_code == 422

    again = client.post(f"/admin/seasons/{season['id']}/import/apply", headers=inspector, json=payload)
    assert again.json()["added"] == 0 and again.json()["updated"] == 0

    without_one = client.post(
        f"/admin/seasons/{season['id']}/import/apply",
        headers=inspector,
        json={**payload, "skip_rehearsals": ["b-1#section_rehearsal"]},
    )
    assert without_one.status_code == 200
    db = SessionLocal()
    try:
        concert = db.query(Event).filter(Event.external_id == "b-1", Event.season_id == season["id"]).one()
        assert concert.role == "concert" and concert.dress_code == "frak / czarna długa"
        assert [item.title for item in concert.program_items] == ["Symfonia nr 1"]
        assert db.query(EventSectionRequirement).filter_by(event_id=concert.id).one().required_count == 10
        rehearsal_types = sorted(row.event_type for row in db.query(Event).filter(Event.parent_event_id == concert.id))
        assert rehearsal_types == ["dress_rehearsal", "section_rehearsal", "tutti_rehearsal"]
        assert all(row.role == "rehearsal" for row in db.query(Event).filter(Event.parent_event_id == concert.id))
    finally:
        db.close()

    # Druga tura usuwa próbę sekcyjną z listy skip, ale import jej nie kasuje.
    assert client.post(f"/admin/seasons/{season['id']}/publish", headers=inspector).status_code == 200
    db = SessionLocal()
    staff_id = db.query(StaffMember.id).filter(StaffMember.organization_id == org_id, StaffMember.email == f"muzyk@{EMAIL_DOMAIN}").scalar()
    db.close()
    monkeypatch.setattr("services.calendar_management.season_fill.published_staff_ids", lambda _db, _event_id: [staff_id])

    moved = client.post(
        f"/admin/seasons/{season['id']}/import/apply",
        headers=inspector,
        json={"source": "rows", "rows": [_row("b-1", "2063-11-20", hour="20:00")]},
    )
    assert moved.status_code == 200, moved.text
    assert moved.json()["updated"] == 1 and moved.json()["to_review"] >= 1
    db = SessionLocal()
    try:
        concert = db.query(Event).filter(Event.external_id == "b-1", Event.season_id == season["id"]).one()
        kept = db.query(Event).filter(Event.external_id == "b-2", Event.season_id == season["id"]).one()
        assert concert.start_time.strftime("%H:%M") == "20:00" and concert.revision == 1 and concert.status == "scheduled"
        assert kept.status == "scheduled"
        change = db.query(EventChange).filter(EventChange.event_id == concert.id).one()
        fields = json.loads(change.fields_json)
        assert fields["start_time"]["new"] == "20:00"
        notes = db.query(Notification).filter(Notification.kind == "event_changed", Notification.title.contains("Koncert testowy")).all()
        assert len(notes) == 1 and "20:00" in notes[0].body
        section = db.query(Event).filter(Event.external_id == "b-1#section_rehearsal").one()
        assert section.event_date.isoformat() == "2063-11-18"
    finally:
        db.close()


def test_source_outage_and_broken_settings_leave_the_calendar(monkeypatch):
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2064)
    facility = _facility(org_id)
    settings_url = f"/admin/seasons/{season['id']}/import-settings"
    assert client.put(settings_url, headers=inspector, json=_settings(facility)).status_code == 200

    def outage(*_args, **_kwargs):
        raise urllib.error.URLError("timeout")

    monkeypatch.setattr("services.calendar_management.sources.filharmonia_dolnoslaska.urllib.request.urlopen", outage)
    blocked = client.post(f"/admin/seasons/{season['id']}/import/preview", headers=inspector, json={"source": "website"})
    assert blocked.status_code == 422
    assert "Excela" in blocked.json()["detail"] and "bez zmian" in blocked.json()["detail"]

    from models import Season

    db = SessionLocal()
    row = db.get(Season, season["id"])
    row.import_settings_json = "{to nie jest json"
    db.commit()
    db.close()
    broken = client.post(
        f"/admin/seasons/{season['id']}/import/preview",
        headers=inspector,
        json={"source": "rows", "rows": [_row("cala-2064", "2064-11-13")]},
    )
    assert broken.status_code == 422 and "Zapisz je ponownie" in broken.json()["detail"]
    assert client.get("/admin/events", headers=inspector).status_code == 200
    assert client.put(settings_url, headers=inspector, json=_settings(facility)).status_code == 200


def test_settings_security_and_bulk_edit(monkeypatch):
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2065)
    facility = _facility(org_id)
    settings_url = f"/admin/seasons/{season['id']}/import-settings"
    assert client.put(settings_url, headers=inspector, json=_settings(facility)).status_code == 200

    no_address = _settings(facility)
    no_address["rooms"]["Teatr"] = {"place_kind": "away", "venue_name": "Teatr"}
    rejected = client.put(settings_url, headers=inspector, json=no_address)
    assert rejected.status_code == 422 and "adres" in rejected.json()["detail"]

    other_code = f"OBCA-{uuid.uuid4().hex[:6].upper()}"
    db = SessionLocal()
    other = Organization(name="Obca", slug=f"obca-{uuid.uuid4().hex[:6]}", status="active")
    db.add(other)
    db.flush()
    db.add(Facility(code=other_code, name="Sala obca", city="Wrocław", address="Rynek", email="obca@example.com", organization_id=other.id))
    db.commit()
    db.close()
    foreign_room = _settings(facility)
    foreign_room["rooms"]["Sala domowa"] = {"place_kind": "on_site", "facility_code": other_code}
    assert client.put(settings_url, headers=inspector, json=foreign_room).status_code == 422

    from models import Season

    db = SessionLocal()
    season_row = db.get(Season, season["id"])
    season_row.import_settings_json = json.dumps({**_settings(facility), "source_url": "https://evil.example/repertuar"})
    db.commit()
    db.close()

    def fail_fetch(*_args, **_kwargs):
        raise AssertionError("adres spoza parsera nie może być pobierany")

    monkeypatch.setattr("services.calendar_management.sources.filharmonia_dolnoslaska.urllib.request.urlopen", fail_fetch)
    blocked = client.post(f"/admin/seasons/{season['id']}/import/preview", headers=inspector, json={"source": "website"})
    assert blocked.status_code == 422 and "Excela" in blocked.json()["detail"]

    assert client.put(settings_url, headers=inspector, json=_settings(facility)).status_code == 200
    created = client.post(
        "/admin/add-event",
        headers=inspector,
        json={
            "title": "Bez stroju",
            "season_id": season["id"],
            "event_date": "2065-10-10",
            "start_time": "19:00",
            "end_time": "21:00",
            "event_type": "concert",
            "place_kind": "on_site",
            "facility_code": facility,
        },
    )
    assert created.status_code == 200, created.text
    event_id = created.json()["id"]
    gaps = client.get(f"/admin/seasons/{season['id']}/gaps", headers=inspector)
    assert gaps.status_code == 200
    listed = next(row for row in gaps.json()["events"] if row["id"] == event_id)
    assert "dress_code" in listed["missing"]

    invalid = client.patch(
        f"/admin/seasons/{season['id']}/events",
        headers=inspector,
        json={"event_ids": [event_id], "place_kind": "away", "venue_name": None, "address": None, "city": None, "departure_time": None},
    )
    assert invalid.status_code == 422
    assert client.get("/admin/events", headers=inspector, params={"season_id": season["id"]}).json()
    db = SessionLocal()
    try:
        assert db.get(Event, event_id).place_kind == "on_site"
    finally:
        db.close()
    updated = client.patch(
        f"/admin/seasons/{season['id']}/events", headers=inspector, json={"event_ids": [event_id], "dress_code": "czarny"}
    )
    assert updated.status_code == 200 and updated.json()["updated"] == 1
    db = SessionLocal()
    try:
        assert db.get(Event, event_id).dress_code == "czarny"
    finally:
        db.close()


def test_excel_columns_feed_the_same_import():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2067)
    facility = _facility(org_id)
    assert client.put(f"/admin/seasons/{season['id']}/import-settings", headers=inspector, json=_settings(facility)).status_code == 200

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Wydarzenia"
    sheet.append([label for _key, label in COLUMNS])
    values = {key: "" for key, _label in COLUMNS}
    values.update(
        {
            "title": "Koncert z Excela",
            "role": "koncert",
            "event_date": "2067-10-02",
            "start_time": "18:00",
            "event_type": "koncert",
            "series": "Koncert kameralny",
            "place_kind": "sala",
            "facility_code": facility,
            "dress_code": "czarny",
            "end_time": "20:00",
            "program": "Wolfgang Amadeus Mozart – Eine kleine Nachtmusik",
            "external_id": "excel-1",
        }
    )
    sheet.append([values[key] for key, _label in COLUMNS])
    buffer = BytesIO()
    workbook.save(buffer)

    preview = client.post(
        f"/admin/seasons/{season['id']}/import/excel",
        headers=inspector,
        files={"file": ("kalendarz.xlsx", buffer.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert preview.status_code == 200, preview.text
    row = preview.json()["rows"][0]
    assert row["status"] == "new" and row["external_id"] == "excel-1"
    assert preview.json()["source"] == "excel"

    buffer.seek(0)
    applied = client.post(
        f"/admin/seasons/{season['id']}/import/excel?apply=true",
        headers=inspector,
        files={"file": ("kalendarz.xlsx", buffer.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert applied.status_code == 200, applied.text
    db = SessionLocal()
    try:
        event = db.query(Event).filter(Event.external_id == "excel-1").one()
        assert (event.dress_code, event.end_time.strftime("%H:%M"), event.series) == ("czarny", "20:00", "Koncert kameralny")
        assert [(item.composer, item.title) for item in event.program_items] == [("Wolfgang Amadeus Mozart", "Eine kleine Nachtmusik")]
    finally:
        db.close()


def test_import_is_isolated_between_institutions():
    org_id = _org_id()
    inspector = _headers("inspektor")
    season = _season(inspector, org_id, 2069)
    facility = _facility(org_id)
    assert client.put(f"/admin/seasons/{season['id']}/import-settings", headers=inspector, json=_settings(facility)).status_code == 200
    payload = {"source": "rows", "rows": [_row("wspolny", "2069-11-20")]}
    assert client.post(f"/admin/seasons/{season['id']}/import/apply", headers=inspector, json=payload).status_code == 200

    suffix = uuid.uuid4().hex[:8]
    from models import Admin
    from models.workforce import OrganizationMember
    from utils.security import hash_admin_password

    email = f"owner-{suffix}@example.com"
    db = SessionLocal()
    other = Organization(name=f"Inna {suffix}", slug=f"inna-{suffix}", status="active")
    admin = Admin(email=email, hashed_password=hash_admin_password("Qwerty12345"), role="worker")
    db.add_all([other, admin])
    db.flush()
    db.add(OrganizationMember(organization_id=other.id, admin_id=admin.id, role="owner"))
    other_facility = Facility(code=f"INNA-{suffix[:6].upper()}", name="Sala inna", city="Wrocław", address="Rynek", email=f"{suffix}@example.com", organization_id=other.id)
    db.add(other_facility)
    db.commit()
    other_id = other.id
    other_code = other_facility.code
    db.close()
    other_headers = _login(email, "Qwerty12345")

    assert client.get(f"/admin/seasons/{season['id']}/import-settings", headers=other_headers).status_code == 403
    assert client.post(f"/admin/seasons/{season['id']}/import/preview", headers=other_headers, json=payload).status_code == 403
    assert client.get(f"/admin/seasons/{season['id']}/gaps", headers=_headers("kadry")).status_code == 403

    other_season = _season(other_headers, other_id, 2069)
    other_settings = _settings(other_code)
    assert client.put(f"/admin/seasons/{other_season['id']}/import-settings", headers=other_headers, json=other_settings).status_code == 200
    copied = client.post(f"/admin/seasons/{other_season['id']}/import/apply", headers=other_headers, json=payload)
    assert copied.status_code == 200, copied.text
    db = SessionLocal()
    try:
        rows = db.query(Event).filter(Event.external_id == "wspolny", Event.parent_event_id.is_(None)).all()
        assert {row.organization_id for row in rows} == {org_id, other_id}
    finally:
        db.close()


def test_seed_fills_checkpoint_events_and_is_idempotent():
    org_id = _org_id()
    db = SessionLocal()
    try:
        org = db.get(Organization, org_id)
        first = seed_events_and_lineups(db, org)
        hollywood = (
            db.query(Event)
            .filter(Event.season_id == first["season_id"], Event.title == "Hollywood Concerto", Event.parent_event_id.is_(None))
            .one()
        )
        assert hollywood.event_type == "concert" and hollywood.role == "concert"
        assert hollywood.dress_code == "frak / czarna długa" and "Strahla" in hollywood.venue_name
        assert len(hollywood.program_items) == 3
        assert db.query(EventSectionRequirement).filter_by(event_id=hollywood.id).count() == 15
        assert db.query(Event).filter(Event.parent_event_id == hollywood.id).count() == 3
        away = db.query(Event).filter(Event.season_id == first["season_id"], Event.title == "Pamiętasz, była jesień").one()
        assert (away.place_kind, away.address, away.city, away.departure_time.strftime("%H:%M")) == (
            "away", "Park Zdrojowy 1", "Jelenia Góra", "17:00",
        )
        total = db.query(Event.id).filter(Event.season_id == first["season_id"]).count()
        assert total == 41 + 9 * 3
        second = seed_events_and_lineups(db, org)
        assert second["added"] == 0
        assert db.query(Event.id).filter(Event.season_id == first["season_id"]).count() == total
        assert db.query(EventProgramItem).filter(EventProgramItem.event_id == hollywood.id).count() == 3
    finally:
        db.close()
