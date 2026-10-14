from pydantic import BaseModel, ConfigDict
from typing import Optional

class TopicTemplateBase(BaseModel):
    title: str
    description: Optional[str] = None
    program: Optional[str] = None
    lesson_id: Optional[int] = None

class TopicTemplateCreate(TopicTemplateBase):
    pass

class TopicTemplateUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    program: Optional[str] = None
    lesson_id: Optional[int] = None

class TopicTemplateOut(TopicTemplateBase):
    id: int
    model_config = ConfigDict(from_attributes=True)
