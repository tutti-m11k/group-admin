from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


class ProgramItemIn(BaseModel):
    # Istniejący utwór zachowuje id, a z nim wymagania nutowe i przypięte nuty.
    id: Optional[int] = None
    composer: Optional[str] = Field(default=None, max_length=200)
    title: str = Field(min_length=1, max_length=255)
    duration_min: Optional[int] = Field(default=None, ge=1, le=600)
    notes: Optional[str] = Field(default=None, max_length=2000)

    _strip_text = field_validator("composer", "title", "notes", mode="before")(_blank_to_none)


class ProgramIn(BaseModel):
    """Pełna lista utworów w kolejności wykonania; zastępuje dotychczasowy program."""

    items: list[ProgramItemIn] = Field(default_factory=list, max_length=100)


class ProgramItemOut(BaseModel):
    id: int
    position: int
    composer: Optional[str]
    title: str
    duration_min: Optional[int]
    notes: Optional[str]


class ProgramOut(BaseModel):
    event_id: int
    items: list[ProgramItemOut]
    total_duration_min: int
    can_edit: bool


class RequirementIn(BaseModel):
    section_id: int
    required_count: int = Field(ge=0, le=200)
    notes: Optional[str] = Field(default=None, max_length=1000)

    _strip_notes = field_validator("notes", mode="before")(_blank_to_none)


class RequirementsIn(BaseModel):
    """Liczba osób na sekcję. Sekcja pominięta albo z liczbą 0 nie ma wymagań."""

    items: list[RequirementIn] = Field(default_factory=list, max_length=100)


class RequirementOut(BaseModel):
    section_id: int
    section_name: str
    sort_order: int
    staff_count: int
    required_count: int
    notes: Optional[str]


class SheetCellIn(BaseModel):
    program_item_id: int
    section_id: int
    parts_count: int = Field(ge=0, le=100)
    notes: Optional[str] = Field(default=None, max_length=1000)
    status: Literal["missing", "ready"] = "missing"

    _strip_notes = field_validator("notes", mode="before")(_blank_to_none)


class SheetIn(BaseModel):
    """Pełna lista komórek utwór × sekcja; komórka pominięta albo z 0 głosów znika."""

    items: list[SheetCellIn] = Field(default_factory=list, max_length=2000)


class RequirementsOut(BaseModel):
    event_id: int
    organization_id: int
    items: list[RequirementOut]
    total_required: int
    can_edit: bool
