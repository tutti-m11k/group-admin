from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from utils.security import get_current_admin
from database import get_db
from .logic import (
    create_event, update_event, delete_event,
    get_event, get_events_for_pdf,
    bulk_create_schedule, bulk_create_events
)
from .schemas import (
    BulkEventsCreateRequest,
    BulkGenerateRequest,
    EventCreate,
    EventOut,
    EventUpdate,
    SeasonCreate,
    SeasonOut,
    SeasonUpdate,
)
from .seasons import (
    EVENT_EDITORS,
    SEASON_MANAGERS,
    SEASON_PUBLISHERS,
    create_season,
    get_season,
    list_seasons,
    publish_season,
    require_season_roles,
    season_out,
    update_season,
)
from .season_fill import (
    BulkEventsPatch,
    ImportRequest,
    ImportSettingsIn,
    apply_import,
    bulk_update_events,
    load_settings,
    preview_import,
    save_settings,
    season_gaps,
)
from datetime import date
from typing import Optional
from fastapi import Query
from fastapi.responses import Response
from models import Event
from models.workforce import Organization, OrganizationMember
from services.institution.api import require_admin_roles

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


def _require_season_editor(season_id: Optional[int], db: Session, admin):
    """Wydarzenia sezonu edytują role z kartoteki; zwraca sezon albo None dla wydarzeń bez sezonu."""
    if not season_id:
        return None
    season = get_season(db, season_id)
    require_season_roles(db, admin, season, EVENT_EDITORS)
    return season


@router.get("/seasons", response_model=list[SeasonOut])
def get_seasons(organization_id: Optional[int] = None, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    if organization_id is not None:
        require_admin_roles(db, admin, organization_id)
        org_ids = [organization_id]
    else:
        org_ids = None if admin.role == "superadmin" else _membership_org_ids(db, admin)
    return [season_out(db, season) for season in list_seasons(db, org_ids)]


@router.post("/seasons", response_model=SeasonOut, status_code=201)
def add_season(data: SeasonCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _prepare_event_organization(data, db, admin)
    if data.organization_id is None:
        raise HTTPException(status_code=422, detail="Wybierz organizację dla sezonu")
    require_admin_roles(db, admin, data.organization_id, SEASON_MANAGERS)
    return season_out(db, create_season(db, data.organization_id, data.name, data.starts_on, data.ends_on))


@router.get("/seasons/{season_id}", response_model=SeasonOut)
def single_season(season_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    season = get_season(db, season_id)
    require_season_roles(db, admin, season, None)
    return season_out(db, season)


@router.patch("/seasons/{season_id}", response_model=SeasonOut)
def edit_season(season_id: int, data: SeasonUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    season = get_season(db, season_id)
    require_season_roles(db, admin, season, SEASON_MANAGERS)
    return season_out(db, update_season(db, season, data.model_dump(exclude_unset=True)))


@router.post("/seasons/{season_id}/publish", response_model=SeasonOut)
def publish(season_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    season = get_season(db, season_id)
    require_season_roles(db, admin, season, SEASON_PUBLISHERS)
    return season_out(db, publish_season(db, admin, season))


def _fill_season(season_id: int, db: Session, admin):
    """Import, próby, braki i ustawienia sezonu: inspektor, dyrektor albo właściciel."""
    season = get_season(db, season_id)
    require_season_roles(db, admin, season, EVENT_EDITORS)
    return season


@router.get("/seasons/{season_id}/import-settings")
def get_import_settings(season_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return load_settings(_fill_season(season_id, db, admin))


@router.put("/seasons/{season_id}/import-settings")
def put_import_settings(
    season_id: int, data: ImportSettingsIn, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    return save_settings(db, _fill_season(season_id, db, admin), data)


@router.post("/seasons/{season_id}/import/preview")
def preview_season_import(
    season_id: int, data: ImportRequest, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    return preview_import(db, _fill_season(season_id, db, admin), data)


@router.post("/seasons/{season_id}/import/apply")
def apply_season_import(
    season_id: int, data: ImportRequest, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    return apply_import(db, _fill_season(season_id, db, admin), admin, data)


@router.post("/seasons/{season_id}/import/excel")
async def excel_season_import(
    season_id: int,
    file: UploadFile = File(...),
    apply: bool = False,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    from .import_export import read_import_rows

    season = _fill_season(season_id, db, admin)
    parsed = read_import_rows(await file.read())
    request = ImportRequest(source="rows", origin="excel", rows=parsed["rows"])
    result = apply_import(db, season, admin, request) if apply else preview_import(db, season, request)
    result["errors"] = parsed["errors"]
    return result


@router.get("/seasons/{season_id}/gaps")
def get_season_gaps(season_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return season_gaps(db, _fill_season(season_id, db, admin))


@router.patch("/seasons/{season_id}/events")
def patch_season_events(
    season_id: int, data: BulkEventsPatch, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    return bulk_update_events(db, _fill_season(season_id, db, admin), admin, data)


@router.post("/add-event", response_model=EventOut)
def add_event(data: EventCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    season = _require_season_editor(data.season_id, db, admin)
    if season and data.organization_id is None:
        data.organization_id = season.organization_id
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
    event = _require_event_access(event_id, db, admin)
    current_season = _require_season_editor(event.season_id, db, admin)
    if "season_id" in data.model_fields_set and data.season_id != event.season_id:
        if current_season and current_season.status == "published":
            raise HTTPException(status_code=409, detail="Wydarzenia nie można przenieść z opublikowanego sezonu")
        _require_season_editor(data.season_id, db, admin)
    if (current_season or data.season_id) and data.organization_id is None:
        data.organization_id = event.organization_id
    _prepare_event_organization(data, db, admin)
    return update_event(event_id, data, db)

@router.delete("/events/{event_id}")
def remove_event(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = _require_event_access(event_id, db, admin)
    season = _require_season_editor(event.season_id, db, admin)
    if season and season.status == "published":
        raise HTTPException(status_code=409, detail="Wydarzenia z opublikowanego sezonu nie można usunąć")
    return delete_event(event_id, db)

@router.get("/events", response_model=list[EventOut])
def list_events(season_id: Optional[int] = Query(None), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    if admin.role == "superadmin":
        query = db.query(Event)
    else:
        org_ids = _membership_org_ids(db, admin)
        query = db.query(Event).filter(Event.organization_id.in_(org_ids or [-1]))
    if season_id is not None:
        query = query.filter(Event.season_id == season_id)
    return query.order_by(Event.event_date, Event.start_time).all()

@router.get("/events/{event_id}", response_model=EventOut)
def single_event(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return _require_event_access(event_id, db, admin)
