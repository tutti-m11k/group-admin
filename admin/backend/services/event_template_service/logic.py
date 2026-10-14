from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models.event_template import EventTemplate
from utils.logger import logger

from .schemas import EventTemplateCreate, EventTemplateUpdate


def _get_template_or_404(template_id: int, db: Session) -> EventTemplate:
    template = db.query(EventTemplate).filter(EventTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Szablon wydarzenia nie istnieje")
    return template


def _ensure_unique_name(name: str, db: Session, exclude_id: int | None = None) -> None:
    query = db.query(EventTemplate).filter(func.lower(EventTemplate.name) == name.lower())
    if exclude_id is not None:
        query = query.filter(EventTemplate.id != exclude_id)
    if query.first():
        raise HTTPException(status_code=409, detail="Szablon o tej nazwie już istnieje")


def create_event_template(data: EventTemplateCreate, db: Session) -> EventTemplate:
    _ensure_unique_name(data.name, db)
    template = EventTemplate(**data.model_dump())
    db.add(template)
    db.commit()
    db.refresh(template)
    logger.info("Created EventTemplate id=%s name=%s", template.id, template.name)
    return template


def list_event_templates(db: Session, include_inactive: bool = True) -> list[EventTemplate]:
    query = db.query(EventTemplate)
    if not include_inactive:
        query = query.filter(EventTemplate.active.is_(True))
    return query.order_by(EventTemplate.active.desc(), EventTemplate.name.asc()).all()


def get_event_template(template_id: int, db: Session) -> EventTemplate:
    return _get_template_or_404(template_id, db)


def update_event_template(template_id: int, data: EventTemplateUpdate, db: Session) -> EventTemplate:
    template = _get_template_or_404(template_id, db)
    updates = data.model_dump(exclude_unset=True)
    if "name" in updates:
        _ensure_unique_name(updates["name"], db, exclude_id=template_id)
    for key, value in updates.items():
        setattr(template, key, value)
    db.commit()
    db.refresh(template)
    logger.info("Updated EventTemplate id=%s", template_id)
    return template


def delete_event_template(template_id: int, db: Session) -> dict:
    template = _get_template_or_404(template_id, db)
    db.delete(template)
    db.commit()
    logger.info("Deleted EventTemplate id=%s", template_id)
    return {"deleted": True, "id": template_id}
