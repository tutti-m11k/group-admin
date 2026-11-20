"""Kontrakt K3: wydarzenia i składy dla innych modułów (Łukasz).

`events_in_range` czyta kalendarz instytucji. `event_lineup` zwraca składy sekcji
w każdym statusie, `published_staff_ids` tylko opublikowane; tego drugiego używa
`notify(..., {"event_id": n})`.

Czasy są w strefie Europe/Warsaw.
"""

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from models import Event
from services.lineups import logic

WARSAW = ZoneInfo("Europe/Warsaw")


def _aware(value: date | datetime) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=WARSAW)
    return datetime.combine(value, time.min, WARSAW)


def _event_summary(event: Event) -> dict:
    starts = datetime.combine(event.event_date, event.start_time, WARSAW)
    ends = datetime.combine(event.event_date, event.end_time, WARSAW) if event.end_time else None
    return {
        "id": event.id,
        "title": event.title,
        "event_type": event.event_type,
        "status": event.status,
        "starts_at": starts.isoformat(),
        "ends_at": ends.isoformat() if ends else None,
        "place_kind": event.place_kind,
        "venue": event.venue_name,
        "address": event.address,
        "city": event.city,
        "season_id": event.season_id,
    }


def events_in_range(db: Session, org_id: int, start: date | datetime, end: date | datetime) -> list[dict]:
    """Wydarzenia instytucji, których start mieści się w przedziale (włącznie)."""
    start_at, end_at = _aware(start), _aware(end)
    events = db.query(Event).filter(Event.organization_id == org_id).all()
    rows = []
    for event in events:
        starts = datetime.combine(event.event_date, event.start_time, WARSAW)
        if start_at <= starts <= end_at:
            rows.append(_event_summary(event))
    return sorted(rows, key=lambda row: row["starts_at"])


def event_lineup(db: Session, event_id: int) -> dict[int, dict]:
    """`{section_id: {status, required, staff_ids}}` dla każdej sekcji z wymaganiem składu."""
    return logic.event_lineup(db, event_id)


def published_staff_ids(db: Session, event_id: int) -> list[int]:
    """Osoby z opublikowanych składów sekcji wydarzenia."""
    return logic.published_staff_ids(db, event_id)


def sync_lineups_with_requirements(db: Session, event: Event) -> list[int]:
    """Szkice składów dla sekcji z wymaganiem; wołać po zapisie wymagań. Nie robi commita."""
    return logic.sync_lineups_with_requirements(db, event)
