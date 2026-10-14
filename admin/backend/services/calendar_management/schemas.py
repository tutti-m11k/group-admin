from datetime import date, time
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, Literal

class EventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    event_date: date
    start_time: time
    departure_time: Optional[time] = None
    location: Optional[str] = None
    link: Optional[str] = None
    facility_code: Optional[str] = None
    role: Literal["concert", "education"]
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None

class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    event_date: Optional[date] = None
    start_time: Optional[time] = None
    departure_time: Optional[time] = None
    location: Optional[str] = None
    link: Optional[str] = None
    facility_code: Optional[str] = None
    role: Optional[Literal["concert", "education"]] = None
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None

class EventOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    event_date: date
    start_time: time
    departure_time: Optional[time] = None
    location: Optional[str] = None
    link: Optional[str] = None
    facility_code: Optional[str] = None
    role: str
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None
    model_config = ConfigDict(from_attributes=True)

class BulkGenerateRequest(BaseModel):
    facility_code: str
    start_date: date
    start_time: time
    departure_time: Optional[time] = None
    interval_days: int = 14
    occurrences: int = 20
    title: str
    description: Optional[str] = None
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None


class BulkEventRow(BaseModel):
    facility_code: str
    event_date: date
    start_time: time
    departure_time: Optional[time] = None


class BulkEventsCreateRequest(BaseModel):
    event_template_id: int
    rows: list[BulkEventRow] = Field(min_length=1, max_length=100)
    organization_id: Optional[int] = None
