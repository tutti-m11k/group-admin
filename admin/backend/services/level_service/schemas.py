from __future__ import annotations
from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, Field, ConfigDict


TileType = Literal[
    "empty",
    "solid",
    "platform",
    "elevator",
    "gate",
    "key",
    "note",
    "spawn",
    "goal",
    "enemy",
]

LevelStatus = Literal["draft", "published"]


class Tile(BaseModel):
    col: int = Field(..., ge=0)
    row: int = Field(..., ge=0)
    type: TileType
    layer: Literal[1, 2, 3] = 1
    params: dict[str, Any] = Field(default_factory=dict)


class SpecialObject(BaseModel):
    type: str = Field(..., min_length=1, max_length=50)
    col: int | None = Field(None, ge=0)
    row: int | None = Field(None, ge=0)
    params: dict[str, Any] = Field(default_factory=dict)


class LevelBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    status: LevelStatus
    background_image_url: str = Field(..., max_length=512)
    tile_size_px: int = Field(..., ge=8, le=256)
    grid_width: int = Field(..., ge=1, le=256)
    grid_height: int = Field(..., ge=1, le=256)
    tiles: list[Tile] = Field(..., min_length=1)
    special_objects: list[SpecialObject] = Field(default_factory=list)

    model_config = ConfigDict(extra="forbid")


class LevelCreate(LevelBase):
    id: str = Field(..., min_length=1, max_length=100)


class LevelUpdate(LevelBase):
    pass


class LevelOut(LevelBase):
    id: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LevelBackgroundUploadResponse(BaseModel):
    url: str


class LevelPublicOut(BaseModel):
    id: str
    name: str
    status: LevelStatus
    tile_size_px: int
    grid_width: int
    grid_height: int

    model_config = ConfigDict(from_attributes=True)
