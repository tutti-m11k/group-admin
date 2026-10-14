from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from utils.security import get_current_admin
from database import get_db
from .logic import (
    create_event, update_event, delete_event,
    get_event, get_all_events, get_events_for_pdf,
    bulk_create_schedule, bulk_create_events
)
from .schemas import (
    BulkEventsCreateRequest,
    BulkGenerateRequest,
    EventCreate,
    EventOut,
    EventUpdate,
)
from datetime import date
from fastapi.responses import Response
from models import Event
from models.workforce import Organization, OrganizationMember

router = APIRouter(prefix="/admin", tags=["Calendar"])


def _membership_org_ids(db: Session, admin) -> list[int]:
    return [
        row.organization_id
        for row in db.query(OrganizationMember).filter(
            OrganizationMember.admin_id == admin.id,
            OrganizationMember.is_active.is_(True),
        )
    ]


def _prepare_event_organization(data, db: Session, admin):
    organization_id = getattr(data, "organization_id", None)
    if admin.role == "superadmin":
        if organization_id and not db.query(Organization).filter_by(id=organization_id).first():
            raise HTTPException(status_code=404, detail="Organizacja nie istnieje")
        return data
    org_ids = _membership_org_ids(db, admin)
    if organization_id is None:
        if len(org_ids) != 1:
            raise HTTPException(status_code=422, detail="Wybierz organizację dla wydarzenia")
        data.organization_id = org_ids[0]
    elif organization_id not in org_ids:
        raise HTTPException(status_code=403, detail="Brak dostępu do tej organizacji")
    return data


def _require_event_access(event_id: int, db: Session, admin) -> Event:
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    if admin.role != "superadmin" and event.organization_id not in _membership_org_ids(db, admin):
        raise HTTPException(status_code=404, detail="Event not found")
    return event

@router.post("/add-event", response_model=EventOut)
def add_event(data: EventCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return create_event(_prepare_event_organization(data, db, admin), db)

@router.post("/events/bulk-generate", response_model=list[EventOut])
def bulk_generate_events(data: BulkGenerateRequest, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _prepare_event_organization(data, db, admin)
    return bulk_create_schedule(
        facility_code=data.facility_code,
        start_date=data.start_date,
        start_time=data.start_time,
        departure_time=data.departure_time,
        interval_days=data.interval_days,
        occurrences=data.occurrences,
        title=data.title,
        description=data.description,
        program=data.program,
        topic_template_id=data.topic_template_id,
        event_template_id=data.event_template_id,
        organization_id=data.organization_id,
        db=db
    )


@router.post("/events/bulk", response_model=list[EventOut])
def add_events_bulk(
    data: BulkEventsCreateRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _prepare_event_organization(data, db, admin)
    return bulk_create_events(data, db)

@router.get("/export-pdf")
def export_calendar_pdf(
    date_from: str, 
    date_to: str, 
    city: str = None, 
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    """Generate and download a PDF version of the calendar (Education only)."""
    from utils.pdf_generator import generate_calendar_pdf
    from models.facility import Facility
    from utils.logger import logger
    
    try:
        logger.info("PDF Export request: from=%s to=%s city=%s", date_from, date_to, city)
        # Parse dates
        d_from = date.fromisoformat(date_from)
        d_to = date.fromisoformat(date_to)
        
        # Fetch events
        org_ids = None if admin.role == "superadmin" else _membership_org_ids(db, admin)
        events = get_events_for_pdf(db, d_from, d_to, city, org_ids)
        logger.info("Fetched %d events for PDF", len(events))
        
        # Fetch facilities for name mapping
        if org_ids is None:
            facilities = db.query(Facility).all()
        else:
            facilities = db.query(Facility).filter(Facility.organization_id.in_(org_ids or [-1])).all()
        facility_map = {f.code: f.name for f in facilities}
        facility_address_map = {f.code: f.address for f in facilities if f.address}

        # Generate PDF
        pdf_bytes = generate_calendar_pdf(events, d_from, d_to, city, facility_map, facility_address_map)
        logger.info("PDF generation successful, size=%d bytes", len(pdf_bytes))
        
        return Response(
            content=bytes(pdf_bytes),  # Convert bytearray to bytes for Starlette
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=Plan_Pracy.pdf"}
        )
    except Exception as e:
        logger.exception("Failed to generate PDF")
        raise HTTPException(status_code=500, detail=f"Błąd generowania PDF: {str(e)}")

@router.get("/events/import-template")
def download_import_template(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    """Download an .xlsx template for bulk-importing calendar events."""
    from .import_export import generate_import_template
    org_ids = None if admin.role == "superadmin" else _membership_org_ids(db, admin)
    content = generate_import_template(db, org_ids)
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=Szablon_Kalendarz.xlsx"}
    )

@router.post("/events/import")
async def import_events(organization_id: int = None, file: UploadFile = File(...), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    """Bulk-create calendar events from a filled-in .xlsx template."""
    from .import_export import parse_import_file
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Wgraj plik w formacie .xlsx")
    holder = type("ImportOrganization", (), {"organization_id": organization_id})()
    _prepare_event_organization(holder, db, admin)
    content = await file.read()
    return parse_import_file(content, db, holder.organization_id)

@router.put("/events/{event_id}", response_model=EventOut)
def edit_event(event_id: int, data: EventUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _require_event_access(event_id, db, admin)
    _prepare_event_organization(data, db, admin)
    return update_event(event_id, data, db)

@router.delete("/events/{event_id}")
def remove_event(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _require_event_access(event_id, db, admin)
    return delete_event(event_id, db)

@router.get("/events", response_model=list[EventOut])
def list_events(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    if admin.role == "superadmin":
        return get_all_events(db)
    org_ids = _membership_org_ids(db, admin)
    return db.query(Event).filter(Event.organization_id.in_(org_ids or [-1])).order_by(Event.event_date, Event.start_time).all()

@router.get("/events/{event_id}", response_model=EventOut)
def single_event(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return _require_event_access(event_id, db, admin)
