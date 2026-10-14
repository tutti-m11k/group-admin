from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


# --- Sky Symphony Schemas ---

class SkySymphonyPatternItem(BaseModel):
    time_sec: float = Field(..., ge=0, description="Dokładny czas pojawienia się w sekundach utworu")
    y_row: Optional[int] = Field(None, ge=1, le=12, description="Wiersz siatki od 1 (góra) do 12 (dół)")
    y_percent: float = Field(..., ge=0.0, le=1.0, description="Wysokość (0.08 do 0.90)")
    type: str = Field(..., description="Typ obiektu: golden_note, golden_box, diamond_star, clef, music_arch, storm_cloud, box")


class SkySymphonyLevelBase(BaseModel):
    title: str
    composer: Optional[str] = None
    audio_url: Optional[str] = None
    duration_seconds: float = 0.0
    speed_multiplier: float = 1.0
    difficulty: str = "easy"  # easy, medium, hard
    description: Optional[str] = None
    pattern_items: List[SkySymphonyPatternItem] = Field(default_factory=list)
    status: str = "published"


class SkySymphonyLevelCreate(SkySymphonyLevelBase):
    id: str = Field(..., description="Unikalny identyfikator poziomu, np. level_vivaldi_spring")


class SkySymphonyLevelUpdate(BaseModel):
    title: Optional[str] = None
    composer: Optional[str] = None
    audio_url: Optional[str] = None
    duration_seconds: Optional[float] = None
    speed_multiplier: Optional[float] = None
    difficulty: Optional[str] = None
    description: Optional[str] = None
    pattern_items: Optional[List[SkySymphonyPatternItem]] = None
    status: Optional[str] = None


class SkySymphonyLevelOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    composer: Optional[str] = None
    audio_url: Optional[str] = None
    duration_seconds: float
    speed_multiplier: float
    difficulty: str
    description: Optional[str] = None
    pattern_items: List[SkySymphonyPatternItem]
    status: str = "published"


class AudioUploadResponse(BaseModel):
    audio_url: str
    duration_seconds: float


class ImageUploadResponse(BaseModel):
    image_url: str



# --- Angry Instruments Schemas ---

class AngryInstrumentsSlingshot(BaseModel):
    col: int = Field(..., ge=0, description="Kolumna procy")
    row: int = Field(..., ge=0, description="Wiersz procy")


class AngryInstrumentsBlock(BaseModel):
    type: str = Field(..., description="Typ bloku: wood, stone, barrel, bad_note, ground")
    col: int = Field(..., ge=0, description="Kolumna bloku")
    row: int = Field(..., ge=0, description="Wiersz bloku")


class AngryInstrumentsLevelBase(BaseModel):
    title: str
    cols: int = 32
    rows: int = 18
    grid_preset: Optional[str] = "M"  # S, M, L, XL
    background_url: Optional[str] = None
    slingshot: AngryInstrumentsSlingshot = Field(default_factory=lambda: AngryInstrumentsSlingshot(col=5, row=12))
    blocks: List[AngryInstrumentsBlock] = Field(default_factory=list)
    status: str = "published"


class AngryInstrumentsLevelCreate(AngryInstrumentsLevelBase):
    pass


class AngryInstrumentsLevelUpdate(BaseModel):
    title: Optional[str] = None
    cols: Optional[int] = None
    rows: Optional[int] = None
    grid_preset: Optional[str] = None
    background_url: Optional[str] = None
    slingshot: Optional[AngryInstrumentsSlingshot] = None
    blocks: Optional[List[AngryInstrumentsBlock]] = None
    status: Optional[str] = None


from datetime import datetime

class AngryInstrumentsLevelOut(AngryInstrumentsLevelBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

