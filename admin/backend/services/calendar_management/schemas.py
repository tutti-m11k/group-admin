from datetime import date, datetime, time
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from typing import Optional, Literal

EventType = Literal[
    "section_rehearsal",
    "tutti_rehearsal",
    "dress_rehearsal",
    "concert",
    "performance",
    "recording",
    "education",
    "chamber_concert",
    "festival",
    "gala",
    "masterclass",
    "audition",
    "meeting",
    "soundcheck",
    "travel",
]
PlaceKind = Literal["on_site", "away"]
TEXT_FIELDS = ("series", "venue_name", "address", "postal_code", "city", "dress_code")


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


class EventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    event_date: date
    start_time: time
    departure_time: Optional[time] = None
    location: Optional[str] = None
    link: Optional[str] = None
    facility_code: Optional[str] = None
    role: Optional[Literal["concert", "education", "rehearsal"]] = None
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None
    season_id: Optional[int] = None
    event_type: Optional[EventType] = None
    series: Optional[str] = Field(None, max_length=120)
    place_kind: Optional[PlaceKind] = None
    venue_name: Optional[str] = Field(None, max_length=200)
    address: Optional[str] = Field(None, max_length=255)
    postal_code: Optional[str] = Field(None, max_length=20)
    city: Optional[str] = Field(None, max_length=120)
    end_time: Optional[time] = None
    dress_code: Optional[str] = Field(None, max_length=200)

    _strip_text = field_validator(*TEXT_FIELDS, mode="before")(_blank_to_none)

    @model_validator(mode="after")
    def _require_type(self):
        if self.role is None and self.event_type is None:
            raise ValueError("Podaj typ wydarzenia")
        return self


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    event_date: Optional[date] = None
    start_time: Optional[time] = None
    departure_time: Optional[time] = None
    location: Optional[str] = None
    link: Optional[str] = None
    facility_code: Optional[str] = None
    role: Optional[Literal["concert", "education", "rehearsal"]] = None
    program: Optional[str] = None
    topic_template_id: Optional[int] = None
    event_template_id: Optional[int] = None
    organization_id: Optional[int] = None
    season_id: Optional[int] = None
    event_type: Optional[EventType] = None
    series: Optional[str] = Field(None, max_length=120)
    place_kind: Optional[PlaceKind] = None
    venue_name: Optional[str] = Field(None, max_length=200)
    address: Optional[str] = Field(None, max_length=255)
    postal_code: Optional[str] = Field(None, max_length=20)
    city: Optional[str] = Field(None, max_length=120)
    end_time: Optional[time] = None
    dress_code: Optional[str] = Field(None, max_length=200)

    _strip_text = field_validator(*TEXT_FIELDS, mode="before")(_blank_to_none)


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
    season_id: Optional[int] = None
    event_type: Optional[str] = None
    series: Optional[str] = None
    status: str = "scheduled"
    parent_event_id: Optional[int] = None
    place_kind: Optional[str] = None
    venue_name: Optional[str] = None
    address: Optional[str] = None
    postal_code: Optional[str] = None
    city: Optional[str] = None
    end_time: Optional[time] = None
    dress_code: Optional[str] = None
    revision: int = 0
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)


class SeasonCreate(BaseModel):
    organization_id: Optional[int] = None
    name: str = Field(min_length=1, max_length=120)
    starts_on: date
    ends_on: date

    _strip_name = field_validator("name", mode="before")(_blank_to_none)


class SeasonUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    starts_on: Optional[date] = None
    ends_on: Optional[date] = None

    _strip_name = field_validator("name", mode="before")(_blank_to_none)


class SeasonOut(BaseModel):
    id: int
    organization_id: int
    name: str
    starts_on: date
    ends_on: date
    status: str
    published_at: Optional[datetime] = None
    published_by_staff_id: Optional[int] = None
    event_count: int = 0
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
