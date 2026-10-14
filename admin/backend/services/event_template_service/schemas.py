from datetime import datetime, time
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class EventTemplateBase(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: Literal["concert", "education"] = "education"
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    program: Optional[str] = None
    link: Optional[str] = Field(default=None, max_length=500)
    default_start_time: Optional[time] = None
    default_departure_time: Optional[time] = None
    active: bool = True

    @field_validator("name", "title")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Pole nie może być puste")
        return value


class EventTemplateCreate(EventTemplateBase):
    pass


class EventTemplateUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    role: Optional[Literal["concert", "education"]] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    program: Optional[str] = None
    link: Optional[str] = Field(default=None, max_length=500)
    default_start_time: Optional[time] = None
    default_departure_time: Optional[time] = None
    active: Optional[bool] = None

    @field_validator("name", "title")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Pole nie może być puste")
        return value


class EventTemplateOut(EventTemplateBase):
    id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)
