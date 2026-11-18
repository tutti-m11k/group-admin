"""Sezony instytucji: daty, walidacja wydarzeń sezonu i publikacja.

Sezon należy do jednej instytucji i porównuje się tylko z jej sezonami. Role z kartoteki (K1)
obowiązują wyłącznie dla wydarzeń z `season_id`; wydarzenia bez sezonu zostają przy
sprawdzaniu członkostwa organizacji.
"""

from datetime import date, datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Event, Facility, Season
from models.event import ROLE_FOR_EVENT_TYPE
from services.institution.api import require_admin_roles, staff_for_admin
from services.notify.api import notify
from utils.helpers import normalize_facility_code

SEASON_MANAGERS = {"inspector", "director"}
EVENT_EDITORS = {"inspector", "director"}
SEASON_PUBLISHERS = {"inspector", "artistic_director", "director"}
AWAY_FIELDS = ("venue_name", "address", "city", "departure_time")
FIELD_LABELS = {
    "event_type": "typ",
    "end_time": "godzina zakończenia",
    "place_kind": "miejsce",
    "facility_code": "sala",
    "venue_name": "nazwa miejsca",
    "address": "adres",
    "city": "miasto",
    "departure_time": "godzina wyjazdu",
}


def _labels(fields: list[str]) -> str:
    return ", ".join(FIELD_LABELS[field] for field in fields)


def apply_event_type(payload: dict) -> None:
    """`role` wynika z `event_type`; samo `role` (stare wywołania) ustawia `event_type`."""
    event_type = payload.get("event_type")
    if event_type:
        payload["role"] = ROLE_FOR_EVENT_TYPE[event_type]
    elif payload.get("role") in ("concert", "education"):
        payload["event_type"] = payload["role"]
    else:
        raise HTTPException(status_code=422, detail="Wybierz rodzaj próby")


def get_season(db: Session, season_id: int) -> Season:
    season = db.query(Season).filter(Season.id == season_id).first()
    if not season:
        raise HTTPException(status_code=404, detail="Sezon nie istnieje")
    return season


def require_season_roles(db: Session, admin, season: Season, roles: set[str] | None) -> None:
    require_admin_roles(db, admin, season.organization_id, roles)


def season_out(db: Session, season: Season) -> dict:
    return {
        "id": season.id,
        "organization_id": season.organization_id,
        "name": season.name,
        "starts_on": season.starts_on,
        "ends_on": season.ends_on,
        "status": season.status,
        "published_at": season.published_at,
        "published_by_staff_id": season.published_by_staff_id,
        "event_count": db.query(Event.id).filter(Event.season_id == season.id).count(),
    }


def list_seasons(db: Session, organization_ids: list[int] | None) -> list[Season]:
    query = db.query(Season)
    if organization_ids is not None:
        query = query.filter(Season.organization_id.in_(organization_ids or [-1]))
    return query.order_by(Season.starts_on.desc()).all()


def validate_season_dates(
    db: Session, organization_id: int, starts_on: date, ends_on: date, season: Season | None = None
) -> None:
    if ends_on < starts_on:
        raise HTTPException(status_code=422, detail="Koniec sezonu musi być po jego początku")
    overlapping = db.query(Season).filter(
        Season.organization_id == organization_id,
        Season.starts_on <= ends_on,
        Season.ends_on >= starts_on,
    )
    if season is not None:
        overlapping = overlapping.filter(Season.id != season.id)
    other = overlapping.first()
    if other:
        raise HTTPException(
            status_code=422,
            detail=f"Sezon nakłada się na sezon „{other.name}” ({other.starts_on}–{other.ends_on})",
        )
    if season is None:
        return
    outside = (
        db.query(Event)
        .filter(Event.season_id == season.id, (Event.event_date < starts_on) | (Event.event_date > ends_on))
        .order_by(Event.event_date)
        .all()
    )
    if outside:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Część wydarzeń sezonu wypada poza nowe daty",
                "events": [{"id": row.id, "title": row.title, "event_date": row.event_date.isoformat()} for row in outside],
            },
        )


def create_season(db: Session, organization_id: int, name: str, starts_on: date, ends_on: date) -> Season:
    validate_season_dates(db, organization_id, starts_on, ends_on)
    season = Season(organization_id=organization_id, name=name, starts_on=starts_on, ends_on=ends_on)
    db.add(season)
    db.commit()
    db.refresh(season)
    return season


def update_season(db: Session, season: Season, updates: dict) -> Season:
    starts_on = updates.get("starts_on") or season.starts_on
    ends_on = updates.get("ends_on") or season.ends_on
    validate_season_dates(db, season.organization_id, starts_on, ends_on, season)
    season.starts_on = starts_on
    season.ends_on = ends_on
    if updates.get("name"):
        season.name = updates["name"]
    db.commit()
    db.refresh(season)
    return season


def validate_season_event(db: Session, payload: dict, season: Season) -> None:
    """Spójność wydarzenia sezonu; uzupełnia dane sali i czyści pola niepasujące do rodzaju miejsca."""
    if payload.get("organization_id") is None:
        payload["organization_id"] = season.organization_id
    elif payload["organization_id"] != season.organization_id:
        raise HTTPException(status_code=422, detail="Sezon należy do innej organizacji")
    if not season.starts_on <= payload["event_date"] <= season.ends_on:
        raise HTTPException(
            status_code=422,
            detail=f"Data wydarzenia jest poza sezonem „{season.name}” ({season.starts_on}–{season.ends_on})",
        )
    if payload.get("end_time") and payload["end_time"] <= payload["start_time"]:
        raise HTTPException(status_code=422, detail="Godzina zakończenia musi być po godzinie rozpoczęcia")

    place_kind = payload.get("place_kind")
    if place_kind == "on_site":
        code = normalize_facility_code(payload.get("facility_code"))
        facility = (
            db.query(Facility).filter(Facility.code == code, Facility.organization_id == season.organization_id).first()
            if code
            else None
        )
        if not facility:
            raise HTTPException(status_code=422, detail="Wybierz salę tej instytucji")
        payload.update(facility_code=facility.code, venue_name=facility.name, address=facility.address, city=facility.city)
    elif place_kind == "away":
        missing = [field for field in AWAY_FIELDS if not payload.get(field)]
        if missing:
            raise HTTPException(status_code=422, detail=f"Wydarzenie wyjazdowe wymaga pól: {_labels(missing)}")
        payload["facility_code"] = None
    else:
        raise HTTPException(status_code=422, detail="Wybierz miejsce: sala instytucji albo wyjazd")

    if season.status == "published" and not payload.get("end_time"):
        raise HTTPException(status_code=422, detail="W opublikowanym sezonie wydarzenie wymaga godziny zakończenia")


def event_gaps(event: Event, db: Session | None = None) -> list[str]:
    """Braki blokujące publikację sezonu i lista w uzupełnianiu kalendarza."""
    missing = [field for field in ("event_type", "end_time", "place_kind") if not getattr(event, field)]
    if event.place_kind == "on_site" and not event.facility_code:
        missing.append("facility_code")
    if event.place_kind == "away":
        missing.extend(field for field in AWAY_FIELDS if not getattr(event, field))
    if not event.dress_code:
        missing.append("dress_code")
    if db is not None and event.id and event.parent_event_id is None:
        has_rehearsal = db.query(Event.id).filter(Event.parent_event_id == event.id).first()
        if has_rehearsal:
            from models.programs import EventSectionRequirement

            has_requirements = (
                db.query(EventSectionRequirement.id).filter(EventSectionRequirement.event_id == event.id).first()
            )
            if not has_requirements:
                missing.append("section_requirements")
    return missing


def publish_season(db: Session, admin, season: Season) -> Season:
    if season.status != "draft":
        raise HTTPException(status_code=409, detail="Sezon jest już opublikowany")
    events = (
        db.query(Event)
        .filter(Event.season_id == season.id, Event.status == "scheduled")
        .order_by(Event.event_date, Event.start_time)
        .all()
    )
    incomplete = [
        {"id": event.id, "title": event.title, "event_date": event.event_date.isoformat(), "missing": gaps}
        for event in events
        if (gaps := event_gaps(event, db))
    ]
    if incomplete:
        raise HTTPException(
            status_code=422,
            detail={"message": "Uzupełnij wydarzenia przed publikacją sezonu", "events": incomplete},
        )
    staff = staff_for_admin(db, admin.id, season.organization_id)
    season.status = "published"
    season.published_at = datetime.now(timezone.utc)
    season.published_by_staff_id = staff.id if staff else None
    notify(
        db,
        season.organization_id,
        {"all": True},
        "season_published",
        f"Grafik sezonu {season.name}",
        f"Sezon {season.name} jest opublikowany.",
        link="groupadmin://schedule",
    )
    db.commit()
    db.refresh(season)
    return season
