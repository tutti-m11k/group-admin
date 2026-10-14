from __future__ import annotations
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from services.facility_management.logic import (
    create_facility, 
    delete_facility, 
    get_facilities, 
    get_facility_by_id, 
    update_facility,
    create_facility_note,
    get_facility_notes,
    get_recent_notes
)
from services.facility_management.schemas import FacilityCreate, FacilityOut, FacilityUpdate, FacilityNoteCreate, FacilityNoteOut, FacilityRecentNoteOut
from utils.security import get_current_admin
from utils.tenancy import admin_organization_ids, resolve_organization_id

router = APIRouter(prefix="/admin", tags=["Facility Management"])

def _facility_organization_ids(db: Session, admin, *, write: bool = False) -> list[int] | None:
    roles = {"owner", "manager"} if write else {"owner", "manager", "finance"}
    return admin_organization_ids(db, admin, roles)


def _can_view_crm(db: Session, admin) -> bool:
    organization_ids = _facility_organization_ids(db, admin)
    return organization_ids is None or bool(organization_ids)

@router.post("/add-facility", response_model=FacilityOut)
def add_facility(data: FacilityCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization_id = resolve_organization_id(
        db,
        admin,
        data.organization_id,
        roles={"owner", "manager"},
    )
    return create_facility(
        data.model_copy(update={"organization_id": organization_id}),
        db,
        is_superadmin=_can_view_crm(db, admin),
    )

@router.get("/facilities", response_model=list[FacilityOut])
def list_facilities(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_facilities(db, is_superadmin=_can_view_crm(db, admin), organization_ids=_facility_organization_ids(db, admin))

@router.get("/facilities-notes/recent", response_model=list[FacilityRecentNoteOut])
def list_recent_notes_route(limit: int = 10, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_recent_notes(limit, db, _facility_organization_ids(db, admin))

@router.get("/facilities/{facility_id}", response_model=FacilityOut)
def get_facility(facility_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_facility_by_id(facility_id, db, is_superadmin=_can_view_crm(db, admin), organization_ids=_facility_organization_ids(db, admin))

@router.put("/facilities/{facility_id}", response_model=FacilityOut)
def update_facility_route(facility_id: int, data: FacilityUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization_ids = _facility_organization_ids(db, admin, write=True)
    current = get_facility_by_id(facility_id, db, is_superadmin=_can_view_crm(db, admin), organization_ids=organization_ids)
    if data.organization_id is not None and data.organization_id != current.organization_id:
        resolve_organization_id(db, admin, data.organization_id, roles={"owner", "manager"})
    return update_facility(facility_id, data, db, is_superadmin=_can_view_crm(db, admin), organization_ids=organization_ids)

@router.delete("/facilities/{facility_id}")
def delete_facility_route(facility_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_facility(facility_id, db, _facility_organization_ids(db, admin, write=True))

# --- Facility Notes Routes ---
@router.post("/facilities/{facility_id}/notes", response_model=FacilityNoteOut)
def add_note_route(facility_id: int, data: FacilityNoteCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    author_name = getattr(admin, "name", None) or admin.email
    return create_facility_note(facility_id, data, author_name, db, _facility_organization_ids(db, admin, write=True))

@router.get("/facilities/{facility_id}/notes", response_model=list[FacilityNoteOut])
def list_notes_route(facility_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_facility_notes(facility_id, db, _facility_organization_ids(db, admin))
