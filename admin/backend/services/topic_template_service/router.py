from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin
from .schemas import TopicTemplateCreate, TopicTemplateUpdate, TopicTemplateOut
from .logic import (
    create_topic_template,
    get_all_topic_templates,
    get_topic_template_by_id,
    update_topic_template,
    delete_topic_template
)

router = APIRouter(prefix="/admin/topic-templates", tags=["Topic Templates"])

@router.post("", response_model=TopicTemplateOut)
def create_template_route(data: TopicTemplateCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return create_topic_template(data, db)

@router.get("", response_model=list[TopicTemplateOut])
def list_templates_route(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_all_topic_templates(db)

@router.get("/{template_id}", response_model=TopicTemplateOut)
def get_template_route(template_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_topic_template_by_id(template_id, db)

@router.put("/{template_id}", response_model=TopicTemplateOut)
def update_template_route(template_id: int, data: TopicTemplateUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return update_topic_template(template_id, data, db)

@router.delete("/{template_id}")
def delete_template_route(template_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_topic_template(template_id, db)
