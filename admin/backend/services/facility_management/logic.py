from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from models.user import User
from models.facility import Facility, FacilityNote
from models.announcement import Announcement
from services.facility_management.schemas import FacilityCreate, FacilityUpdate, FacilityNoteCreate
from utils.helpers import normalize_facility_code
from utils.logger import logger


def _facility_query(db: Session, organization_ids: list[int] | None = None):
    query = db.query(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    return query

def _attach_counts_and_sanitize(facility: Facility, db: Session, is_superadmin: bool):
    """Pomocnicza funkcja do dołączania liczników oraz ukrywania danych CRM dla ról innych niż superadmin."""
    p_count = db.query(func.count(User.id)).filter(
        User.facility_code == facility.code,
        func.lower(User.role) == "rodzic"
    ).scalar()
    t_count = db.query(func.count(User.id)).filter(
        User.facility_code == facility.code,
        func.lower(User.role) == "nauczyciel"
    ).scalar()
    
    facility.parent_count = p_count or 0
    facility.teacher_count = t_count or 0

    if not is_superadmin:
        facility.children_count = None
        facility.tours_count = None
        facility.unit_price = None
        facility.total_price = None
        facility.payment_plan = None
        facility.payment_method = None

    return facility

def create_facility(data: FacilityCreate, db: Session, is_superadmin: bool):
    normalized_code = normalize_facility_code(data.code)
    logger.info("Creating facility %s", normalized_code)

    if db.query(Facility).filter(Facility.code == normalized_code).first():
        raise HTTPException(status_code=409, detail="Kod placówki już istnieje")

    facility_data = data.model_dump()
    facility_data["code"] = normalized_code

    facility = Facility(**facility_data)
    db.add(facility)
    db.commit()
    db.refresh(facility)
    return _attach_counts_and_sanitize(facility, db, is_superadmin)

def get_facilities(db: Session, is_superadmin: bool, organization_ids: list[int] | None = None):
    # Sort alphabetical by default
    facilities = _facility_query(db, organization_ids).order_by(Facility.name.asc()).all()
    logger.info("Retrieved %d facilities", len(facilities))
    
    for f in facilities:
        _attach_counts_and_sanitize(f, db, is_superadmin)
        
    return facilities

def get_facility_by_id(facility_id: int, db: Session, is_superadmin: bool, organization_ids: list[int] | None = None):
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        logger.warning("Facility not found id=%s", facility_id)
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")
    
    return _attach_counts_and_sanitize(facility, db, is_superadmin)

def update_facility(facility_id: int, data: FacilityUpdate, db: Session, is_superadmin: bool, organization_ids: list[int] | None = None):
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")

    update_data = data.model_dump(exclude_unset=True)

    if "code" in update_data and update_data["code"]:
        normalized_code = normalize_facility_code(update_data["code"])

        existing = db.query(Facility).filter(
            Facility.code == normalized_code,
            Facility.id != facility_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"Kod: '{normalized_code}' jest już wykorzystywany przez inną placówkę."
            )
        update_data["code"] = normalized_code

    # Non-superadmin cannot update CRM fields
    if not is_superadmin:
        crm_fields = ["children_count", "tours_count", "unit_price", "total_price", "payment_plan", "payment_method"]
        for field in crm_fields:
            update_data.pop(field, None)

    logger.info("Updating facility id=%s", facility_id)

    for key, value in update_data.items():
        setattr(facility, key, value)

    db.commit()
    db.refresh(facility)
    logger.info("Facility updated id=%s", facility_id)
    return _attach_counts_and_sanitize(facility, db, is_superadmin)

def delete_facility(facility_id: int, db: Session, organization_ids: list[int] | None = None):
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")

    code = facility.code
    logger.info("Deleting facility id=%s", facility_id)
    db.delete(facility)
    db.commit()

    # remove code from announcements
    anns = db.query(Announcement).all()
    for a in anns:
        if a.facility_codes:
            codes = [c.strip() for c in a.facility_codes.split(',') if c.strip()]
            if code in codes:
                codes.remove(code)
                a.facility_codes = ",".join(codes) if codes else None
    db.commit()
    logger.info("Facility deleted id=%s", facility_id)
    return {"deleted": True, "id": facility_id}

# --- Facility Notes Logic ---
def create_facility_note(facility_id: int, data: FacilityNoteCreate, author_name: str, db: Session, organization_ids: list[int] | None = None):
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")

    note = FacilityNote(
        facility_id=facility_id,
        author_name=author_name,
        content=data.content
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note

def get_facility_notes(facility_id: int, db: Session, organization_ids: list[int] | None = None):
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")

    return db.query(FacilityNote).filter(FacilityNote.facility_id == facility_id).order_by(FacilityNote.created_at.desc()).all()

def get_recent_notes(limit: int, db: Session, organization_ids: list[int] | None = None):
    query = db.query(FacilityNote).join(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    notes = query.order_by(FacilityNote.created_at.desc()).limit(limit).all()
    res = []
    for n in notes:
        fac = db.query(Facility).filter(Facility.id == n.facility_id).first()
        res.append({
            "id": n.id,
            "facility_id": n.facility_id,
            "facility_name": fac.name if fac else None,
            "facility_code": fac.code if fac else None,
            "author_name": n.author_name,
            "content": n.content,
            "created_at": n.created_at
        })
    return res
