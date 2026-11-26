"""Grafik muzyka etatowego: koncerty w których gra vs reszta orkiestry (MVP-11, wąski wycinek)."""

from datetime import date, time

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models import Event, Facility, Season
from models.institution import StaffMember

from . import logic


def _clock(value: time | None) -> str | None:
    return value.strftime("%H:%M") if value else None


def _program_summary(event: Event) -> str | None:
    items = sorted(event.program_items, key=lambda item: item.position)
    if not items and event.program:
        return event.program.strip() or None
    if not items:
        return None
    parts = []
    for item in items:
        label = f"{item.composer} — {item.title}" if item.composer else item.title
        parts.append(label)
    return "; ".join(parts)


def _is_concert(event: Event) -> bool:
    if event.parent_event_id is not None:
        return False
    if event.event_type == "concert":
        return True
    return event.role == "concert"


def _facilities_by_code(db: Session, codes: set[str]) -> dict[str, Facility]:
    if not codes:
        return {}
    rows = db.query(Facility).filter(Facility.code.in_(codes)).all()
    return {row.code: row for row in rows}


def _place(event: Event, facilities: dict[str, Facility]) -> dict:
    facility = facilities.get(event.facility_code) if event.facility_code else None
    return {
        "place_kind": event.place_kind,
        "facility_code": event.facility_code,
        "facility_name": facility.name if facility else None,
        "venue_name": event.venue_name,
        "address": event.address or (facility.address if facility else None),
        "postal_code": event.postal_code,
        "city": event.city or (facility.city if facility else None),
        "location": event.location,
        "departure_time": _clock(event.departure_time),
        "dress_code": event.dress_code,
    }


def _membership_event_ids(db: Session, staff_id: int) -> set[int]:
    """Eventy z opublikowanym składem (same koncerty, bez dzieci)."""
    return set(logic.published_sections_for_staff(db, staff_id).keys())


def _is_playing(event: Event, membership_ids: set[int]) -> bool:
    if event.id in membership_ids:
        return True
    return event.parent_event_id is not None and event.parent_event_id in membership_ids


def _base_item(event: Event, participation: str) -> dict:
    return {
        "id": event.id,
        "title": event.title,
        "event_date": event.event_date.isoformat(),
        "start_time": _clock(event.start_time),
        "event_type": event.event_type or event.role,
        "participation": participation,
        "program_summary": _program_summary(event),
        "parent_event_id": event.parent_event_id,
    }


def _playing_row(event: Event, facilities: dict[str, Facility]) -> dict:
    row = _base_item(event, "playing")
    row.update({"end_time": _clock(event.end_time), **_place(event, facilities)})
    return row


def list_schedule(db: Session, staff: StaffMember, starts: date, ends: date) -> list[dict]:
    if ends < starts:
        raise HTTPException(status_code=422, detail="Parametr to musi być ≥ from")
    membership_ids = _membership_event_ids(db, staff.id)
    seasons = (
        db.query(Season.id)
        .filter(Season.organization_id == staff.organization_id, Season.status == "published")
        .all()
    )
    season_ids = [row.id for row in seasons]
    if not season_ids:
        return []

    events = (
        db.query(Event)
        .options(joinedload(Event.program_items))
        .filter(
            Event.organization_id == staff.organization_id,
            Event.season_id.in_(season_ids),
            Event.status == "scheduled",
            Event.event_date >= starts,
            Event.event_date <= ends,
        )
        .order_by(Event.event_date, Event.start_time, Event.id)
        .all()
    )

    # Dociągnij koncert-rodzica poza oknem dat, żeby grupa prób miała tytuł/koncert.
    present_ids = {event.id for event in events}
    missing_parent_ids = {
        event.parent_event_id
        for event in events
        if _is_playing(event, membership_ids)
        and event.parent_event_id is not None
        and event.parent_event_id not in present_ids
        and event.parent_event_id in membership_ids
    }
    if missing_parent_ids:
        parents = (
            db.query(Event)
            .options(joinedload(Event.program_items))
            .filter(
                Event.id.in_(missing_parent_ids),
                Event.organization_id == staff.organization_id,
                Event.status == "scheduled",
            )
            .all()
        )
        events = sorted(
            [*events, *parents],
            key=lambda event: (event.event_date, event.start_time or time(0), event.id),
        )

    facilities = _facilities_by_code(
        db, {event.facility_code for event in events if event.facility_code}
    )

    items: list[dict] = []
    for event in events:
        if _is_playing(event, membership_ids):
            items.append(_playing_row(event, facilities))
            continue
        if _is_concert(event):
            items.append(_base_item(event, "other"))
    return items


def get_schedule_event(db: Session, staff: StaffMember, event_id: int) -> dict:
    event = (
        db.query(Event)
        .options(joinedload(Event.program_items))
        .filter(Event.id == event_id, Event.organization_id == staff.organization_id)
        .first()
    )
    if event is None or event.status != "scheduled":
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    season = db.query(Season).filter(Season.id == event.season_id).first()
    if season is None or season.status != "published":
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")

    membership_ids = _membership_event_ids(db, staff.id)
    if not _is_playing(event, membership_ids):
        raise HTTPException(status_code=403, detail="Szczegóły tylko dla koncertów, w których grasz")

    program = [
        {
            "id": item.id,
            "composer": item.composer,
            "title": item.title,
            "duration_min": item.duration_min,
        }
        for item in sorted(event.program_items, key=lambda row: row.position)
    ]
    facilities = _facilities_by_code(db, {event.facility_code} if event.facility_code else set())
    payload = _playing_row(event, facilities)
    payload.update(
        {
            "description": event.description,
            "series": event.series,
            "program": program,
        }
    )
    return payload
