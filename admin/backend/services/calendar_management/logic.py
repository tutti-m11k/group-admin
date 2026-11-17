from datetime import date, datetime, timedelta, time
from typing import Optional, List
from sqlalchemy.orm import Session
from fastapi import HTTPException
from models import Event, EventTemplate, Facility
from utils.helpers import normalize_facility_code
from utils.logger import logger
from .schemas import BulkEventsCreateRequest, EventCreate, EventUpdate
from .seasons import apply_event_type, get_season, validate_season_event


def _validate_event_payload(payload: dict, db: Session) -> None:
    role = payload.get("role")
    facility_code = payload.get("facility_code")

    if payload.get("season_id"):
        validate_season_event(db, payload, get_season(db, payload["season_id"]))
    elif role == "education":
        if not facility_code:
            raise HTTPException(status_code=422, detail="Wydarzenie edukacyjne wymaga placówki")
        normalized_code = normalize_facility_code(facility_code)
        if not db.query(Facility).filter(Facility.code == normalized_code).first():
            raise HTTPException(status_code=404, detail="Wybrana placówka nie istnieje")
        payload["facility_code"] = normalized_code
    template_id = payload.get("event_template_id")
    if template_id and not db.query(EventTemplate).filter(EventTemplate.id == template_id).first():
        raise HTTPException(status_code=404, detail="Wybrany szablon wydarzenia nie istnieje")

def create_event(data: EventCreate, db: Session):
    """Create a calendar event ensuring facility code is normalized."""
    logger.info("Creating event %s", data.title)
    payload = data.model_dump()
    apply_event_type(payload)
    _validate_event_payload(payload, db)
    event = Event(**payload)
    db.add(event)
    db.commit()
    db.refresh(event)
    logger.info("Event created id=%s", event.id)
    return event

def update_event(event_id: int, data: EventUpdate, db: Session):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        logger.warning("Event not found id=%s", event_id)
        raise HTTPException(status_code=404, detail="Event not found")
    
    updates = data.model_dump(exclude_unset=True)
    merged_payload = {field: getattr(event, field) for field in EventUpdate.model_fields}
    merged_payload.update(updates)
    if "role" in updates and "event_type" not in updates:
        merged_payload["event_type"] = None
    apply_event_type(merged_payload)
    _validate_event_payload(merged_payload, db)
    for key, value in merged_payload.items():
        if key in updates or value != getattr(event, key):
            setattr(event, key, value)

    db.commit()
    db.refresh(event)
    logger.info("Event updated id=%s", event_id)
    return event

def delete_event(event_id: int, db: Session):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        logger.warning("Event not found id=%s", event_id)
        raise HTTPException(status_code=404, detail="Event not found")
    
    db.delete(event)
    db.commit()
    logger.info("Event deleted id=%s", event_id)
    return {"deleted": True, "id": event_id}

def get_event(event_id: int, db: Session):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        logger.warning("Event not found id=%s", event_id)
        raise HTTPException(status_code=404, detail="Event not found")
    return event

def get_all_events(db: Session):
    events = db.query(Event).order_by(Event.event_date, Event.start_time).all()
    logger.info("Retrieved %d events", len(events))
    return events

def get_next_event_for_facility(code: str, db: Session):
    normalized = normalize_facility_code(code)
    today = date.today()
    q = (
        db.query(Event)
        .filter(Event.facility_code == normalized, Event.role == "education", Event.event_date >= today)
        .order_by(Event.event_date, Event.start_time)
    )
    event = q.first()
    return event

def get_next_concert_event(db: Session):
    today = date.today()
    q = (
        db.query(Event)
        .filter(Event.role == "concert", Event.event_date >= today)
        .order_by(Event.event_date, Event.start_time)
    )
    return q.first()

def get_events_for_pdf(db: Session, date_from: date, date_to: date, city: str = None, organization_ids: list[int] | None = None):
    """Fetch events for PDF generation, specifically for education role."""
    from models import Facility
    
    q = db.query(Event).filter(
        Event.role == "education",
        Event.event_date >= date_from,
        Event.event_date <= date_to
    )
    if organization_ids is not None:
        q = q.filter(Event.organization_id.in_(organization_ids or [-1]))
    
    if city and city != "Wszystkie":
        q = q.join(Facility, Event.facility_code == Facility.code).filter(Facility.city == city)
        
    return q.order_by(Event.event_date, Event.start_time).all()

def bulk_create_schedule(
    facility_code: str,
    start_date: date,
    start_time: time,
    departure_time: Optional[time],
    interval_days: int,
    occurrences: int,
    title: str,
    description: Optional[str],
    program: Optional[str],
    topic_template_id: Optional[int],
    event_template_id: Optional[int],
    organization_id: Optional[int],
    db: Session
) -> List[Event]:
    """Bulk generate recurring events for a specific facility N times ahead."""
    normalized_code = normalize_facility_code(facility_code)
    validation_payload = {
        "role": "education",
        "facility_code": normalized_code,
        "event_template_id": event_template_id,
    }
    _validate_event_payload(validation_payload, db)
    created_events = []
    current_date = start_date

    for _ in range(occurrences):
        event = Event(
            title=title,
            description=description,
            event_date=current_date,
            start_time=start_time,
            departure_time=departure_time,
            facility_code=normalized_code,
            role="education",
            program=program,
            topic_template_id=topic_template_id,
            event_template_id=event_template_id,
            organization_id=organization_id,
        )
        db.add(event)
        created_events.append(event)
        current_date += timedelta(days=interval_days)

    db.commit()
    for e in created_events:
        db.refresh(e)
    logger.info("Bulk generated %d events for facility %s", occurrences, normalized_code)
    return created_events


def bulk_create_events(data: BulkEventsCreateRequest, db: Session) -> List[Event]:
    """Create an arbitrary list of education events from one template atomically."""
    template = db.query(EventTemplate).filter(EventTemplate.id == data.event_template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Wybrany szablon wydarzenia nie istnieje")
    if not template.active:
        raise HTTPException(status_code=422, detail="Wybrany szablon jest nieaktywny")
    if template.role != "education":
        raise HTTPException(
            status_code=422,
            detail="Masowa tabela terminów obsługuje szablony edukacyjne",
        )

    normalized_rows = []
    seen_rows: set[tuple[str, date, time]] = set()
    for index, row in enumerate(data.rows, start=1):
        facility_code = normalize_facility_code(row.facility_code)
        key = (facility_code, row.event_date, row.start_time)
        if key in seen_rows:
            raise HTTPException(
                status_code=422,
                detail=f"Wiersz {index}: ten sam termin występuje na liście więcej niż raz",
            )
        seen_rows.add(key)
        normalized_rows.append((index, row, facility_code, key))

    facility_codes = {item[2] for item in normalized_rows}
    existing_facilities = {
        facility.code
        for facility in db.query(Facility).filter(Facility.code.in_(facility_codes)).all()
    }
    for index, _, facility_code, _ in normalized_rows:
        if facility_code not in existing_facilities:
            raise HTTPException(
                status_code=404,
                detail=f"Wiersz {index}: placówka {facility_code} nie istnieje",
            )

    event_dates = {item[1].event_date for item in normalized_rows}
    existing_events = db.query(Event).filter(
        Event.facility_code.in_(facility_codes),
        Event.event_date.in_(event_dates),
    ).all()
    existing_keys = {
        (event.facility_code, event.event_date, event.start_time)
        for event in existing_events
        if event.role == "education"
    }
    for index, _, _, key in normalized_rows:
        if key in existing_keys:
            raise HTTPException(
                status_code=409,
                detail=f"Wiersz {index}: w tej placówce istnieje już termin o podanej dacie i godzinie",
            )

    created_events = [
        Event(
            title=template.title,
            description=template.description,
            event_date=row.event_date,
            start_time=row.start_time,
            departure_time=row.departure_time,
            facility_code=facility_code,
            role="education",
            program=template.program,
            link=template.link,
            event_template_id=template.id,
            organization_id=data.organization_id,
        )
        for _, row, facility_code, _ in normalized_rows
    ]

    try:
        db.add_all(created_events)
        db.commit()
        for event in created_events:
            db.refresh(event)
    except Exception:
        db.rollback()
        raise

    logger.info(
        "Bulk created %d arbitrary events from template id=%s",
        len(created_events),
        template.id,
    )
    return created_events
