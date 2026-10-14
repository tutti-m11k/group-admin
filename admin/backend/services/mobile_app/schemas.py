from __future__ import annotations
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict

PlatformLiteral = Literal["android", "ios"]


class MobileAppVersionUpsert(BaseModel):
    platform: PlatformLiteral
    latest_version: str = Field(..., min_length=1, max_length=50)
    store_url: str | None = Field(None, max_length=255)


class MobileAppVersionOut(BaseModel):
    id: int
    platform: PlatformLiteral
    latest_version: str
    store_url: str | None
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MobileAppVersionList(BaseModel):
    items: list[MobileAppVersionOut]


class MobileAppVersionCheckRequest(BaseModel):
    platform: PlatformLiteral
    current_version: str = Field(..., min_length=1, max_length=50)


class MobileAppVersionCheckResponse(BaseModel):
    platform: PlatformLiteral
    current_version: str
    latest_version: str
    update_required: bool
    store_url: str | None = None
    message: str | None = None


class MobileGameUpdate(BaseModel):
    is_available: bool


class MobileGameOut(BaseModel):
    id: str
    is_available: bool
    sort_order: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MobileGameList(BaseModel):
    items: list[MobileGameOut]
