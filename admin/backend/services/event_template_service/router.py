from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from utils.security import get_current_admin

from .logic import (
    create_event_template,
    delete_event_template,
    get_event_template,
    list_event_templates,
    update_event_template,
)
from .schemas import EventTemplateCreate, EventTemplateOut, EventTemplateUpdate


router = APIRouter(prefix="/admin/event-templates", tags=["Event Templates"])


@router.post("", response_model=EventTemplateOut)
def create_template(
    data: EventTemplateCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return create_event_template(data, db)


@router.get("", response_model=list[EventTemplateOut])
def list_templates(
    include_inactive: bool = Query(default=True),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return list_event_templates(db, include_inactive=include_inactive)


@router.get("/{template_id}", response_model=EventTemplateOut)
def get_template(
    template_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return get_event_template(template_id, db)


@router.put("/{template_id}", response_model=EventTemplateOut)
def update_template(
    template_id: int,
    data: EventTemplateUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return update_event_template(template_id, data, db)


@router.delete("/{template_id}")
def delete_template(
    template_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return delete_event_template(template_id, db)
