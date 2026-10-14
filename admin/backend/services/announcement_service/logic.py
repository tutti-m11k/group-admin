from __future__ import annotations
from sqlalchemy.orm import Session
from fastapi import HTTPException
from models.announcement import Announcement
from models.facility import Facility
from utils.helpers import normalize_facility_code
from utils.logger import logger


def _serialize_codes(codes: list[str] | None) -> str | None:
    if not codes:
        return None
    cleaned = [normalize_facility_code(c) for c in codes if c and c.strip()]
    return ",".join(cleaned) if cleaned else None


def _deserialize_codes(codes: str | None) -> list[str]:
    if not codes:
        return []
    return [c.strip() for c in codes.split(',') if c.strip()]


def _announcement_query(db: Session, organization_ids: list[int] | None = None):
    query = db.query(Announcement)
    if organization_ids is not None:
        query = query.filter(Announcement.organization_id.in_(organization_ids or [-1]))
    return query


def _validate_facility_codes(codes: list[str] | None, organization_id: int | None, db: Session) -> None:
    if organization_id is None or not codes:
        return
    normalized = {normalize_facility_code(code) for code in codes if code and code.strip()}
    found = {
        code
        for (code,) in db.query(Facility.code).filter(
            Facility.organization_id == organization_id,
            Facility.code.in_(normalized or {""}),
        ).all()
    }
    if found != normalized:
        raise HTTPException(status_code=403, detail="Co najmniej jedna placówka należy do innej organizacji")


def create_announcement(data, db: Session):
    logger.info("Creating announcement: %s", data.title)
    _validate_facility_codes(data.facility_codes, data.organization_id, db)
    ann = Announcement(
        organization_id=data.organization_id,
        title=data.title,
        message=data.message,
        facility_codes=_serialize_codes(data.facility_codes),
    )
    db.add(ann)
    db.commit()
    db.refresh(ann)
    ann.facility_codes = _deserialize_codes(ann.facility_codes)
    return ann


def get_announcements(db: Session, organization_ids: list[int] | None = None):
    anns = _announcement_query(db, organization_ids).all()
    for a in anns:
        a.facility_codes = _deserialize_codes(a.facility_codes)
    return anns


def get_announcements_for_facility(code: str, db: Session):
    normalized = normalize_facility_code(code)
    facility = db.query(Facility).filter(Facility.code == normalized).first()
    query = db.query(Announcement)
    if facility and facility.organization_id is not None:
        query = query.filter(
            (Announcement.organization_id.is_(None))
            | (Announcement.organization_id == facility.organization_id)
        )
    else:
        query = query.filter(Announcement.organization_id.is_(None))
    anns = query.all()
    result = []
    for a in anns:
        codes = _deserialize_codes(a.facility_codes)
        if not codes or normalized in codes:
            a.facility_codes = codes
            result.append(a)
    return result


def get_announcement(ann_id: int, db: Session, organization_ids: list[int] | None = None):
    ann = _announcement_query(db, organization_ids).filter(Announcement.id == ann_id).first()
    if not ann:
        logger.warning("Announcement not found id=%s", ann_id)
        raise HTTPException(status_code=404, detail="Announcement not found")
    ann.facility_codes = _deserialize_codes(ann.facility_codes)
    return ann


def update_announcement(ann_id: int, data, db: Session, organization_ids: list[int] | None = None):
    ann = _announcement_query(db, organization_ids).filter(Announcement.id == ann_id).first()
    if not ann:
        logger.warning("Announcement not found id=%s", ann_id)
        raise HTTPException(status_code=404, detail="Announcement not found")

    upd = data.model_dump(exclude_unset=True)
    if "facility_codes" in upd:
        _validate_facility_codes(upd["facility_codes"], ann.organization_id, db)
        ann.facility_codes = _serialize_codes(upd.pop("facility_codes"))
    for k, v in upd.items():
        setattr(ann, k, v)

    db.commit()
    db.refresh(ann)
    ann.facility_codes = _deserialize_codes(ann.facility_codes)
    logger.info("Announcement updated id=%s", ann_id)
    return ann


def delete_announcement(ann_id: int, db: Session, organization_ids: list[int] | None = None):
    ann = _announcement_query(db, organization_ids).filter(Announcement.id == ann_id).first()
    if not ann:
        logger.warning("Announcement not found id=%s", ann_id)
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.delete(ann)
    db.commit()
    logger.info("Announcement deleted id=%s", ann_id)
    return {"deleted": True, "id": ann_id}
