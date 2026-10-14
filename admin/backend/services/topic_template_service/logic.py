from sqlalchemy.orm import Session
from fastapi import HTTPException
from models.topic_template import TopicTemplate
from .schemas import TopicTemplateCreate, TopicTemplateUpdate
from utils.logger import logger

def create_topic_template(data: TopicTemplateCreate, db: Session):
    template = TopicTemplate(**data.model_dump())
    db.add(template)
    db.commit()
    db.refresh(template)
    logger.info("Created TopicTemplate id=%s title=%s", template.id, template.title)
    return template

def get_all_topic_templates(db: Session):
    return db.query(TopicTemplate).order_by(TopicTemplate.title.asc()).all()

def get_topic_template_by_id(template_id: int, db: Session):
    template = db.query(TopicTemplate).filter(TopicTemplate.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Szablon tematu nie istnieje")
    return template

def update_topic_template(template_id: int, data: TopicTemplateUpdate, db: Session):
    template = get_topic_template_by_id(template_id, db)
    updates = data.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(template, k, v)
    db.commit()
    db.refresh(template)
    logger.info("Updated TopicTemplate id=%s", template_id)
    return template

def delete_topic_template(template_id: int, db: Session):
    template = get_topic_template_by_id(template_id, db)
    db.delete(template)
    db.commit()
    logger.info("Deleted TopicTemplate id=%s", template_id)
    return {"deleted": True, "id": template_id}
