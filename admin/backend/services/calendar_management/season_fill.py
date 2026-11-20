"""Uzupełnianie kalendarza sezonu: ustawienia, podgląd, zapis, próby i braki.

Podgląd niczego nie zapisuje. Zapis idzie jedną transakcją i rozpoznaje wydarzenia
po `external_source` + `external_id`. Import nie odwołuje ani nie usuwa wydarzeń.
W opublikowanym sezonie zmiana daty, godzin, miejsca albo stroju dopisuje
`event_changes`, podbija `revision` i wysyła push do opublikowanego składu (K3).
"""

from __future__ import annotations

import json
import urllib.error
from datetime import date, datetime, time, timedelta

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models import Event, EventChange, Facility
from models.event import ROLE_FOR_EVENT_TYPE
from models.institution import InstitutionSection
from models.workforce import ProductionMaterial
from models.programs import EventProgramItem, EventSectionRequirement
from services.institution.api import staff_for_admin
from services.lineups.api import published_staff_ids, sync_lineups_with_requirements
from services.notify.api import notify
from services.programs.logic import _program_summary
from utils.helpers import normalize_facility_code

from .seasons import AWAY_FIELDS, apply_event_type, event_gaps, validate_season_event
from .sources.filharmonia_dolnoslaska import SOURCE, ensure_allowed, fetch

REHEARSAL_TYPES = ("section_rehearsal", "tutti_rehearsal", "dress_rehearsal", "soundcheck")
REHEARSAL_LABELS = {
    "section_rehearsal": "Próba sekcyjna",
    "tutti_rehearsal": "Próba tutti",
    "dress_rehearsal": "Próba generalna",
    "soundcheck": "Próba akustyczna",
}
CHANGE_FIELDS = (
    "event_date",
    "start_time",
    "end_time",
    "departure_time",
    "place_kind",
    "facility_code",
    "venue_name",
    "address",
    "postal_code",
    "city",
    "dress_code",
)
CHANGE_LABELS = {
    "event_date": "data",
    "start_time": "godzina rozpoczęcia",
    "end_time": "godzina zakończenia",
    "departure_time": "godzina wyjazdu",
    "place_kind": "miejsce",
    "facility_code": "sala",
    "venue_name": "nazwa miejsca",
    "address": "adres",
    "postal_code": "kod pocztowy",
    "city": "miasto",
    "dress_code": "strój",
}
COMPARE_FIELDS = ("title", "event_type", "series", "description", *CHANGE_FIELDS)
EVENT_COLUMNS = (
    "title",
    "description",
    "event_date",
    "start_time",
    "end_time",
    "departure_time",
    "location",
    "facility_code",
    "role",
    "program",
    "organization_id",
    "season_id",
    "event_type",
    "series",
    "status",
    "place_kind",
    "venue_name",
    "address",
    "postal_code",
    "city",
    "dress_code",
    "external_source",
    "external_id",
    "parent_event_id",
)


class RehearsalRule(BaseModel):
    event_type: str
    days_before: int = Field(ge=0, le=30)
    start_time: str
    end_time: str


class RequirementRule(BaseModel):
    section_name: str
    required_count: int = Field(ge=1, le=200)


class SeriesRule(BaseModel):
    event_type: str
    dress_code: str | None = None
    duration_min: int | None = Field(default=None, ge=1, le=600)
    uses_orchestra: bool = False
    rehearsals: list[RehearsalRule] = Field(default_factory=list)
    requirements: list[RequirementRule] = Field(default_factory=list)


class RoomRule(BaseModel):
    place_kind: str
    facility_code: str | None = None
    venue_name: str | None = None
    address: str | None = None
    postal_code: str | None = None
    city: str | None = None
    departure_time: str | None = None


class ImportSettingsIn(BaseModel):
    source_url: str | None = None
    rehearsal_room: str | None = None
    rooms: dict[str, RoomRule] = Field(default_factory=dict)
    series: dict[str, SeriesRule] = Field(default_factory=dict)


class ImportRequest(BaseModel):
    source: str
    rows: list[dict] | None = None
    external_ids: list[str] | None = None
    skip_rehearsals: list[str] = Field(default_factory=list)
    # `rows` z Excela dostają origin „excel”, żeby ponowny import trafił w te same wydarzenia.
    origin: str | None = None


class BulkEventsPatch(BaseModel):
    event_ids: list[int] = Field(min_length=1, max_length=300)
    end_time: time | None = None
    dress_code: str | None = None
    place_kind: str | None = None
    facility_code: str | None = None
    venue_name: str | None = None
    address: str | None = None
    postal_code: str | None = None
    city: str | None = None
    departure_time: time | None = None


def empty_settings() -> dict:
    return {"source_url": None, "rehearsal_room": None, "rooms": {}, "series": {}}


def load_settings(season) -> dict:
    if not season.import_settings_json:
        return empty_settings()
    try:
        data = json.loads(season.import_settings_json)
    except json.JSONDecodeError as error:
        raise HTTPException(
            status_code=422,
            detail="Ustawienia importu są nieczytelne. Zapisz je ponownie. Kalendarz sezonu został bez zmian.",
        ) from error
    if not isinstance(data, dict):
        raise HTTPException(
            status_code=422,
            detail="Ustawienia importu są nieczytelne. Zapisz je ponownie. Kalendarz sezonu został bez zmian.",
        )
    return {**empty_settings(), **data}


def save_settings(db: Session, season, data: ImportSettingsIn) -> dict:
    if data.source_url:
        try:
            ensure_allowed(data.source_url)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    for name, room in data.rooms.items():
        if room.place_kind == "on_site":
            _facility(db, season.organization_id, room.facility_code)
        elif room.place_kind == "away":
            if not (room.venue_name and room.address and room.city and room.departure_time):
                raise HTTPException(
                    status_code=422,
                    detail=f"Mapowanie „{name}” na wyjazd wymaga nazwy miejsca, adresu, miasta i godziny wyjazdu",
                )
        else:
            raise HTTPException(status_code=422, detail=f"Nieznany rodzaj miejsca w mapowaniu „{name}”")
    for name, series in data.series.items():
        if series.event_type not in ROLE_FOR_EVENT_TYPE:
            raise HTTPException(status_code=422, detail=f"Nieznany rodzaj wydarzenia w cyklu „{name}”")
        for rule in series.rehearsals:
            if rule.event_type not in REHEARSAL_TYPES:
                raise HTTPException(status_code=422, detail=f"Reguła prób cyklu „{name}” ma nieznany rodzaj")
            _clock(rule.start_time)
            _clock(rule.end_time)
    if data.rehearsal_room and data.rehearsal_room not in data.rooms:
        raise HTTPException(status_code=422, detail="Sala prób musi być jednym z mapowań sal")
    payload = data.model_dump()
    season.import_settings_json = json.dumps(payload, ensure_ascii=False)
    db.commit()
    db.refresh(season)
    return payload


def _facility(db: Session, org_id: int, code: str | None) -> Facility:
    normalized = normalize_facility_code(code) if code else None
    facility = (
        db.query(Facility).filter(Facility.code == normalized, Facility.organization_id == org_id).first()
        if normalized
        else None
    )
    if not facility:
        raise HTTPException(status_code=422, detail="Wybierz salę tej instytucji")
    return facility


def _clock(value: str | time | None) -> time | None:
    if value is None or value == "":
        return None
    if isinstance(value, time):
        return value.replace(second=0, microsecond=0)
    text = str(value).strip()
    for fmt in ("%H:%M:%S", "%H:%M"):
        try:
            return datetime.strptime(text, fmt).time()
        except ValueError:
            continue
    raise HTTPException(status_code=422, detail=f"Nieprawidłowa godzina: {value}")


def _norm(value):
    if isinstance(value, datetime):
        value = value.time()
    if isinstance(value, time):
        return value.strftime("%H:%M")
    if isinstance(value, date):
        return value.isoformat()
    if value is None or value == "":
        return None
    return value


def _add_minutes(start: time, minutes: int) -> time:
    return (datetime.combine(date.today(), start) + timedelta(minutes=minutes)).time()


def _performers_text(performers: list[dict] | None) -> str | None:
    lines = []
    for person in performers or []:
        name = (person.get("name") or "").strip()
        if not name:
            continue
        role = (person.get("role") or "").strip()
        lines.append(f"{name} — {role}" if role else name)
    return "\n".join(lines) or None


def _program_pairs(items) -> list[tuple[str, str]]:
    pairs = []
    for item in items or []:
        if isinstance(item, EventProgramItem):
            composer, title = item.composer or "", item.title
        else:
            composer, title = (item.get("composer") or "").strip(), (item.get("title") or "").strip()
        if not title and composer:
            title, composer = composer, ""
        if title:
            pairs.append((composer, title))
    return pairs


def _split_start(row: dict) -> tuple[date, time]:
    if row.get("event_date") and row.get("start_time"):
        return date.fromisoformat(str(row["event_date"])[:10]), _clock(row["start_time"])
    starts = str(row.get("starts_at") or "")
    if "T" not in starts:
        raise HTTPException(status_code=422, detail="Wiersz importu nie ma daty i godziny")
    day, clock = starts.split("T", 1)
    return date.fromisoformat(day), _clock(clock[:8])


def resolve_rows(db: Session, season, settings: dict, rows: list[dict], source: str) -> list[dict]:
    """Dokleja mapowania sal, cykli, strój, koniec i próby. Nie dotyka bazy poza odczytem sal."""
    planned = []
    seen = set()
    for raw in rows:
        external_id = str(raw.get("external_id") or "").strip()
        if not external_id:
            raise HTTPException(status_code=422, detail="Wiersz importu nie ma identyfikatora")
        if external_id in seen:
            raise HTTPException(status_code=422, detail=f"Identyfikator {external_id} występuje więcej niż raz")
        seen.add(external_id)
        event_date, start_time = _split_start(raw)
        series_name = (raw.get("series") or "").strip() or None
        series = (settings.get("series") or {}).get(series_name or "", {})
        room_name = (raw.get("room") or "").strip() or None
        room = (settings.get("rooms") or {}).get(room_name or "", {})
        place = _place(db, season, raw, room, room_name)
        event_type = raw.get("event_type") or series.get("event_type")
        duration = series.get("duration_min")
        end_time = _clock(raw.get("end_time")) if raw.get("end_time") else None
        if end_time is None and duration:
            end_time = _add_minutes(start_time, int(duration))
        orchestra = raw["orchestra"] if "orchestra" in raw and raw["orchestra"] is not None else bool(series.get("uses_orchestra"))
        program = _program_pairs(raw.get("program"))
        description = raw.get("description") if "description" in raw else _performers_text(raw.get("performers"))
        item = {
            "external_id": external_id,
            "external_source": source,
            "title": (raw.get("title") or "").strip(),
            "event_date": event_date,
            "start_time": start_time,
            "end_time": end_time,
            "event_type": event_type,
            "series": series_name,
            "description": description or None,
            "dress_code": raw.get("dress_code") or series.get("dress_code"),
            "program": program,
            "organization_id": season.organization_id,
            "season_id": season.id,
            **place,
        }
        item["rehearsals"] = _rehearsals(db, season, settings, item, series, orchestra)
        item["requirements"] = list(series.get("requirements") or []) if orchestra else []
        item["missing"] = _missing(item, season)
        planned.append(item)
    return planned


def _place(db: Session, season, raw: dict, room: dict, room_name: str | None) -> dict:
    if room.get("place_kind") == "on_site":
        try:
            facility = _facility(db, season.organization_id, room.get("facility_code"))
        except HTTPException:
            return {"place_kind": "on_site", "facility_code": None, "venue_name": room_name, "address": None, "postal_code": None, "city": None, "departure_time": None}
        return {
            "place_kind": "on_site",
            "facility_code": facility.code,
            "venue_name": facility.name,
            "address": facility.address,
            "postal_code": None,
            "city": facility.city,
            "departure_time": None,
        }
    if room.get("place_kind") == "away":
        return {
            "place_kind": "away",
            "facility_code": None,
            "venue_name": room.get("venue_name") or room_name,
            "address": room.get("address"),
            "postal_code": room.get("postal_code"),
            "city": room.get("city"),
            "departure_time": _clock(room.get("departure_time")),
        }
    if raw.get("place_kind") == "on_site" and raw.get("facility_code"):
        try:
            facility = _facility(db, season.organization_id, raw.get("facility_code"))
        except HTTPException:
            return {"place_kind": "on_site", "facility_code": None, "venue_name": None, "address": None, "postal_code": None, "city": None, "departure_time": None}
        return {
            "place_kind": "on_site",
            "facility_code": facility.code,
            "venue_name": facility.name,
            "address": facility.address,
            "postal_code": None,
            "city": facility.city,
            "departure_time": None,
        }
    if raw.get("place_kind") == "away":
        return {
            "place_kind": "away",
            "facility_code": None,
            "venue_name": raw.get("venue_name") or room_name,
            "address": raw.get("address"),
            "postal_code": raw.get("postal_code"),
            "city": raw.get("city"),
            "departure_time": _clock(raw.get("departure_time")) if raw.get("departure_time") else None,
        }
    return {"place_kind": None, "facility_code": None, "venue_name": room_name, "address": raw.get("address"), "postal_code": raw.get("postal_code"), "city": raw.get("city"), "departure_time": None}


def _rehearsals(db: Session, season, settings: dict, concert: dict, series: dict, orchestra: bool) -> list[dict]:
    if not orchestra:
        return []
    home = _home_place(db, season, settings, concert)
    rehearsals = []
    for rule in series.get("rehearsals") or []:
        event_type = rule["event_type"]
        event_date = concert["event_date"] - timedelta(days=int(rule["days_before"]))
        rehearsals.append(
            {
                "external_id": f"{concert['external_id']}#{event_type}",
                "external_source": concert["external_source"],
                "title": f"{REHEARSAL_LABELS[event_type]} — {concert['title']}",
                "event_date": event_date,
                "start_time": _clock(rule["start_time"]),
                "end_time": _clock(rule["end_time"]),
                "event_type": event_type,
                "series": concert["series"],
                "description": None,
                "dress_code": concert["dress_code"],
                "program": [],
                "requirements": [],
                "organization_id": season.organization_id,
                "season_id": season.id,
                **home,
                "outside": not season.starts_on <= event_date <= season.ends_on,
                "incomplete": home.get("place_kind") is None,
            }
        )
    return rehearsals


def _home_place(db: Session, season, settings: dict, concert: dict) -> dict:
    room_name = settings.get("rehearsal_room")
    room = (settings.get("rooms") or {}).get(room_name or "", {})
    if room.get("place_kind") == "on_site":
        try:
            facility = _facility(db, season.organization_id, room.get("facility_code"))
            return {
                "place_kind": "on_site",
                "facility_code": facility.code,
                "venue_name": facility.name,
                "address": facility.address,
                "postal_code": None,
                "city": facility.city,
                "departure_time": None,
            }
        except HTTPException:
            pass
    if concert.get("place_kind") == "on_site" and concert.get("facility_code"):
        return {key: concert.get(key) for key in ("place_kind", "facility_code", "venue_name", "address", "postal_code", "city", "departure_time")}
    return {"place_kind": None, "facility_code": None, "venue_name": None, "address": None, "postal_code": None, "city": None, "departure_time": None}


def _missing(item: dict, season) -> list[str]:
    missing = []
    if not item.get("title"):
        missing.append("title")
    if not item.get("event_type"):
        missing.append("event_type")
    if item.get("place_kind") == "on_site" and not item.get("facility_code"):
        missing.append("facility_code")
    elif item.get("place_kind") == "away":
        missing.extend(field for field in AWAY_FIELDS if not item.get(field))
    elif item.get("place_kind") != "on_site":
        missing.append("place_kind")
    if season.status == "published" and not item.get("end_time"):
        missing.append("end_time")
    if item.get("end_time") and item["end_time"] <= item["start_time"]:
        missing.append("end_time")
    return missing


def _stored_events(db: Session, season, source: str) -> list[Event]:
    return (
        db.query(Event)
        .filter(Event.season_id == season.id, Event.external_source == source, Event.status != "cancelled")
        .all()
    )


def _snapshot(event: Event) -> dict:
    data = {field: getattr(event, field) for field in COMPARE_FIELDS}
    data["program"] = _program_pairs(sorted(event.program_items, key=lambda item: item.position))
    return data


def _diffs(before: dict, after: dict) -> list[dict]:
    diffs = []
    for field in COMPARE_FIELDS:
        if _norm(before.get(field)) != _norm(after.get(field)):
            diffs.append({"field": field, "old": _norm(before.get(field)), "new": _norm(after.get(field))})
    if before.get("program") != after.get("program"):
        diffs.append({"field": "program", "old": before.get("program"), "new": after.get("program")})
    return diffs


def _row_out(item: dict, status: str, diffs: list[dict] | None = None, hint: str | None = None, rehearsals: list[dict] | None = None) -> dict:
    return {
        "external_id": item["external_id"],
        "title": item.get("title"),
        "event_date": _norm(item.get("event_date")),
        "start_time": _norm(item.get("start_time")),
        "end_time": _norm(item.get("end_time")),
        "event_type": item.get("event_type"),
        "series": item.get("series"),
        "place_kind": item.get("place_kind"),
        "status": status,
        "missing": item.get("missing") or [],
        "diffs": diffs or [],
        "hint": hint,
        "rehearsals": rehearsals if rehearsals is not None else [_rehearsal_out(item, rehearsal, "new") for rehearsal in item.get("rehearsals") or []],
    }


def _rehearsal_out(concert: dict, rehearsal: dict, status: str) -> dict:
    return {
        "external_id": rehearsal["external_id"],
        "title": rehearsal["title"],
        "event_type": rehearsal["event_type"],
        "event_date": _norm(rehearsal["event_date"]),
        "start_time": _norm(rehearsal["start_time"]),
        "end_time": _norm(rehearsal["end_time"]),
        "status": _rehearsal_status(rehearsal, status),
        "parent_external_id": concert["external_id"],
    }


def _rehearsal_status(rehearsal: dict, status: str) -> str:
    if status == "to_review":
        return status
    if rehearsal.get("outside") or rehearsal.get("incomplete"):
        return "outside" if rehearsal.get("outside") else "incomplete"
    return status


def build_preview(db: Session, season, settings: dict, rows: list[dict], source: str) -> dict:
    planned = resolve_rows(db, season, settings, rows, source)
    stored = {event.external_id: event for event in _stored_events(db, season, source)}
    incoming = {item["external_id"] for item in planned}
    previews = []
    for item in planned:
        current = stored.get(item["external_id"])
        rehearsals = _preview_rehearsals(item, current, stored)
        if item["event_date"] < season.starts_on or item["event_date"] > season.ends_on:
            previews.append(_row_out(item, "outside", hint=f"Data jest poza sezonem „{season.name}”. Zmień daty sezonu albo pomiń to wydarzenie.", rehearsals=rehearsals))
        elif item["missing"]:
            previews.append(_row_out(item, "incomplete", hint="Uzupełnij mapowanie sali albo adres wyjazdu.", rehearsals=rehearsals))
        elif current is None:
            previews.append(_row_out(item, "new", rehearsals=rehearsals))
        else:
            diffs = _diffs(_snapshot(current), {**item, "program": item["program"]})
            previews.append(_row_out(item, "changed" if diffs else "unchanged", diffs, rehearsals=rehearsals))
    for external_id, event in stored.items():
        if event.parent_event_id is not None or external_id in incoming:
            continue
        previews.append(
            {
                "external_id": external_id,
                "title": event.title,
                "event_date": _norm(event.event_date),
                "start_time": _norm(event.start_time),
                "end_time": _norm(event.end_time),
                "event_type": event.event_type,
                "series": event.series,
                "place_kind": event.place_kind,
                "status": "disappeared",
                "missing": [],
                "diffs": [],
                "hint": "Wydarzenia nie ma już w źródle. Import go nie odwołuje — można odwołać je ręcznie.",
                "rehearsals": [],
            }
        )
    counts: dict[str, int] = {}
    for row in previews:
        counts[row["status"]] = counts.get(row["status"], 0) + 1
    return {"source": source, "rows": previews, "summary": counts}


def _preview_rehearsals(item: dict, current: Event | None, stored: dict[str, Event]) -> list[dict]:
    concert_moved = current is not None and current.event_date != item["event_date"]
    rehearsals = []
    for rehearsal in item.get("rehearsals") or []:
        existing = stored.get(rehearsal["external_id"])
        if concert_moved and existing is not None:
            status = "to_review"
        elif rehearsal.get("outside") or rehearsal.get("incomplete"):
            status = "outside" if rehearsal.get("outside") else "incomplete"
        elif existing is None:
            status = "new"
        else:
            status = "unchanged"
        rehearsals.append(_rehearsal_out(item, rehearsal, status))
    return rehearsals


def rows_for_request(db: Session, season, settings: dict, request: ImportRequest) -> tuple[str, list[dict]]:
    if request.source == "website":
        url = settings.get("source_url")
        if not url:
            raise HTTPException(status_code=422, detail="Zapisz adres repertuaru w ustawieniach sezonu")
        try:
            ensure_allowed(url)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        try:
            return SOURCE, fetch(url)
        except HTTPException:
            raise
        except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError, UnicodeError, IndexError, KeyError) as error:
            raise HTTPException(
                status_code=422,
                detail="Nie udało się odczytać repertuaru. Użyj Excela. Sezon został bez zmian.",
            ) from error
    if request.source == "rows":
        return request.origin or "manual", list(request.rows or [])
    raise HTTPException(status_code=422, detail="Źródło importu: website albo rows")


def preview_import(db: Session, season, request: ImportRequest) -> dict:
    settings = load_settings(season)
    source, rows = rows_for_request(db, season, settings, request)
    return build_preview(db, season, settings, rows, source)


def apply_import(db: Session, season, admin, request: ImportRequest) -> dict:
    settings = load_settings(season)
    source, rows = rows_for_request(db, season, settings, request)
    preview = build_preview(db, season, settings, rows, source)
    chosen = set(request.external_ids) if request.external_ids is not None else None
    blocked = [
        row["external_id"]
        for row in preview["rows"]
        if row["status"] == "incomplete" and (chosen is None or row["external_id"] in chosen)
    ]
    if chosen is not None and blocked:
        raise HTTPException(status_code=422, detail={"message": "Uzupełnij wiersze przed zapisem", "external_ids": blocked})
    by_id = {item["external_id"]: item for item in resolve_rows(db, season, settings, rows, source)}
    stored = {event.external_id: event for event in _stored_events(db, season, source)}
    skip = set(request.skip_rehearsals)
    added = updated = skipped = to_review = 0
    for row in preview["rows"]:
        if row["status"] == "disappeared":
            to_review += 1
            continue
        if chosen is not None and row["external_id"] not in chosen:
            skipped += 1
            continue
        if row["status"] in ("outside", "incomplete", "unchanged"):
            skipped += 1
            if row["status"] == "unchanged":
                added += _sync_rehearsals(db, season, admin, by_id[row["external_id"]], stored, skip)
            continue
        item = by_id[row["external_id"]]
        current = stored.get(row["external_id"])
        event = _write_event(db, season, admin, item, current)
        if current is None:
            added += 1
        else:
            updated += 1
        stored[event.external_id] = event
        _write_program(db, event, item["program"])
        _write_requirements(db, season, event, item["requirements"])
        db.flush()
        sync_lineups_with_requirements(db, event)
        for rehearsal in item["rehearsals"]:
            state = next(entry["status"] for entry in row["rehearsals"] if entry["external_id"] == rehearsal["external_id"])
            if state == "to_review":
                to_review += 1
                continue
            if state in ("outside", "incomplete") or rehearsal["external_id"] in skip:
                skipped += 1
                continue
            existing = stored.get(rehearsal["external_id"])
            if existing is None and state == "new":
                created = _write_event(db, season, admin, rehearsal, None, parent=event)
                stored[created.external_id] = created
                added += 1
            else:
                skipped += 1
    db.commit()
    return {"added": added, "updated": updated, "skipped": skipped, "to_review": to_review}


def _sync_rehearsals(db, season, admin, item, stored, skip) -> int:
    added = 0
    parent = stored.get(item["external_id"])
    if parent is None:
        return 0
    for rehearsal in item["rehearsals"]:
        if rehearsal.get("outside") or rehearsal.get("incomplete") or rehearsal["external_id"] in skip or rehearsal["external_id"] in stored:
            continue
        created = _write_event(db, season, admin, rehearsal, None, parent=parent)
        stored[created.external_id] = created
        added += 1
    return added


def _write_event(db: Session, season, admin, item: dict, current: Event | None, parent: Event | None = None) -> Event:
    payload = {
        "title": item["title"],
        "description": item.get("description"),
        "event_date": item["event_date"],
        "start_time": item["start_time"],
        "end_time": item.get("end_time"),
        "departure_time": item.get("departure_time"),
        "location": None,
        "facility_code": item.get("facility_code"),
        "program": None,
        "organization_id": season.organization_id,
        "season_id": season.id,
        "event_type": item["event_type"],
        "series": item.get("series"),
        "place_kind": item.get("place_kind"),
        "venue_name": item.get("venue_name"),
        "address": item.get("address"),
        "postal_code": item.get("postal_code"),
        "city": item.get("city"),
        "dress_code": item.get("dress_code"),
    }
    apply_event_type(payload)
    validate_season_event(db, payload, season)
    payload.update(
        external_source=item["external_source"],
        external_id=item["external_id"],
        parent_event_id=parent.id if parent else (current.parent_event_id if current else None),
        status=current.status if current else "scheduled",
    )
    if current is None:
        event = Event(**{key: payload[key] for key in EVENT_COLUMNS})
        db.add(event)
        db.flush()
        return event
    before = _snapshot(current)
    for key in EVENT_COLUMNS:
        if key in payload:
            setattr(current, key, payload[key])
    _record_change(db, season, admin, current, before, payload)
    db.flush()
    return current


def _record_change(db: Session, season, admin, event: Event, before: dict, after: dict) -> None:
    if season.status != "published":
        return
    changed = {
        field: {"old": _norm(before.get(field)), "new": _norm(after.get(field))}
        for field in CHANGE_FIELDS
        if _norm(before.get(field)) != _norm(after.get(field))
    }
    if not changed:
        return
    staff = staff_for_admin(db, admin.id, season.organization_id) if admin is not None else None
    event.revision = (event.revision or 0) + 1
    db.add(
        EventChange(
            event_id=event.id,
            changed_by_staff_id=staff.id if staff else None,
            fields_json=json.dumps(changed, ensure_ascii=False),
        )
    )
    staff_ids = published_staff_ids(db, event.id)
    if not staff_ids:
        return
    bits = [f"{CHANGE_LABELS.get(field, field)} {pair['old']} → {pair['new']}" for field, pair in changed.items()]
    when = event.event_date.strftime("%-d.%m") if event.event_date else ""
    notify(
        db,
        season.organization_id,
        {"staff_ids": staff_ids},
        "event_changed",
        f"Zmiana: {event.title}",
        f"{event.title} {when}: " + "; ".join(bits),
        link=f"groupadmin://schedule/{event.id}",
    )


def _write_program(db: Session, event: Event, pairs: list[tuple[str, str]]) -> None:
    # Utwory dopasowane po (kompozytor, tytuł) zachowują id, a z nim wymagania nutowe i PDF-y sekcji.
    existing = {(item.composer or "", item.title): item for item in event.program_items}
    items = []
    for position, (composer, title) in enumerate(pairs, start=1):
        item = existing.pop((composer or "", title), None)
        if item is None:
            item = EventProgramItem(composer=composer or None, title=title)
            event.program_items.append(item)
        item.position = position
        items.append(item)
    removed = [item.id for item in existing.values() if item.id]
    if removed:
        db.query(ProductionMaterial).filter(ProductionMaterial.program_item_id.in_(removed)).update(
            {ProductionMaterial.program_item_id: None}, synchronize_session=False
        )
    for item in existing.values():
        event.program_items.remove(item)
    event.program = _program_summary(items)


def _write_requirements(db: Session, season, event: Event, rules: list[dict]) -> None:
    if not rules:
        return
    sections = {
        row.name: row.id
        for row in db.query(InstitutionSection).filter(InstitutionSection.organization_id == season.organization_id).all()
    }
    wanted = {}
    for rule in rules:
        section_id = sections.get(rule["section_name"])
        if section_id is None:
            continue
        wanted[section_id] = rule["required_count"]
    existing = {row.section_id: row for row in event.section_requirements}
    for section_id, count in wanted.items():
        row = existing.get(section_id)
        if row is None:
            event.section_requirements.append(EventSectionRequirement(section_id=section_id, required_count=count))
        else:
            row.required_count = count
    for section_id, row in list(existing.items()):
        if section_id not in wanted:
            event.section_requirements.remove(row)


def season_gaps(db: Session, season) -> dict:
    events = (
        db.query(Event)
        .filter(Event.season_id == season.id, Event.status == "scheduled")
        .order_by(Event.event_date, Event.start_time)
        .all()
    )
    rows = []
    for event in events:
        missing = event_gaps(event, db)
        if missing:
            rows.append({"id": event.id, "title": event.title, "event_date": event.event_date.isoformat(), "missing": missing})
    return {"events": rows}


def bulk_update_events(db: Session, season, admin, patch: BulkEventsPatch) -> dict:
    fields = patch.model_dump(exclude_unset=True)
    event_ids = fields.pop("event_ids")
    events = db.query(Event).filter(Event.season_id == season.id, Event.id.in_(event_ids)).all()
    if len(events) != len(set(event_ids)):
        raise HTTPException(status_code=404, detail="Część wydarzeń nie należy do tego sezonu")
    for event in events:
        payload = {column: getattr(event, column) for column in EVENT_COLUMNS if hasattr(event, column)}
        payload.update(fields)
        payload["organization_id"] = season.organization_id
        payload["season_id"] = season.id
        before = _snapshot(event)
        apply_event_type(payload)
        validate_season_event(db, payload, season)
        for key, value in payload.items():
            if hasattr(event, key):
                setattr(event, key, value)
        _record_change(db, season, admin, event, before, payload)
    db.commit()
    return {"updated": len(events)}
