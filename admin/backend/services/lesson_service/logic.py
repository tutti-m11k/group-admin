from __future__ import annotations
from sqlalchemy.orm import Session
from fastapi import HTTPException
from models import Lesson, LessonFacility, LessonAsset, Facility
from .schemas import LessonCreate, LessonUpdate
from utils.helpers import normalize_facility_code


def _apply_facilities(lesson: Lesson, all_facilities: bool, facility_ids: list[int] | None, db: Session):
    lesson.all_facilities = bool(all_facilities)
    # clear existing
    lesson.facilities.clear()
    if not lesson.all_facilities and facility_ids:
        # validate ids
        rows = db.query(Facility).filter(Facility.id.in_(facility_ids)).all()
        existing_ids = {f.id for f in rows}
        for fid in facility_ids:
            if fid in existing_ids:
                lesson.facilities.append(LessonFacility(facility_id=fid))


def _apply_assets(lesson: Lesson, assets: list[dict] | None):
    if assets is None:
        return
    lesson.assets.clear()
    for a in assets:
        lesson.assets.append(
            LessonAsset(
                kind=a["kind"],
                title=a["title"],
                filepath=a.get("filepath"),
                url=a.get("url"),
                order_index=int(a.get("order_index", 0)),
            )
        )


def create_lesson(data: LessonCreate, db: Session) -> Lesson:
    l = Lesson(
        title=data.title,
        description=data.description or "",
        active=bool(data.active),
        teacher_visible=bool(data.teacher_visible),
        parent_visible=bool(data.parent_visible),
    )
    _apply_facilities(l, data.all_facilities, data.facility_ids or [], db)
    _apply_assets(l, [a.model_dump() for a in data.assets])
    db.add(l)
    db.commit()
    db.refresh(l)
    return l


def update_lesson(lesson_id: int, data: LessonUpdate, db: Session) -> Lesson:
    l = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not l:
        raise HTTPException(status_code=404, detail="Lesson not found")
    upd = data.model_dump(exclude_unset=True)
    # flags
    for k in ("title", "description", "active", "teacher_visible", "parent_visible"):
        if k in upd:
            setattr(l, k, upd[k])
    if "all_facilities" in upd or "facility_ids" in upd:
        _apply_facilities(l, upd.get("all_facilities", l.all_facilities), upd.get("facility_ids"), db)
    if "assets" in upd:
        _apply_assets(l, [a for a in upd["assets"]])
    db.commit()
    db.refresh(l)
    return l


def delete_lesson(lesson_id: int, db: Session):
    l = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not l:
        raise HTTPException(status_code=404, detail="Lesson not found")
    db.delete(l)
    db.commit()
    return {"deleted": True, "id": lesson_id}


def list_lessons_admin(db: Session):
    return db.query(Lesson).order_by(Lesson.id.desc()).all()


def get_lesson_admin(lesson_id: int, db: Session) -> Lesson:
    l = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not l:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return l


def list_lessons_for_user(user, db: Session):
    # role filter
    q = db.query(Lesson).filter(Lesson.active.is_(True))
    if user.role == "nauczyciel":
        q = q.filter(Lesson.teacher_visible.is_(True))
    else:
        q = q.filter(Lesson.parent_visible.is_(True))

    # facilities
    # find user's facility id
    fac = db.query(Facility).filter(Facility.code == normalize_facility_code(user.facility_code)).first()
    fid = fac.id if fac else None
    if fid is not None:
        q = q.filter(
            (Lesson.all_facilities.is_(True))
            | (Lesson.id.in_(db.query(LessonFacility.lesson_id).filter(LessonFacility.facility_id == fid)))
        )
    else:
        # no facility matched -> only all_facilities lessons
        q = q.filter(Lesson.all_facilities.is_(True))

    return q.order_by(Lesson.id.desc()).all()

