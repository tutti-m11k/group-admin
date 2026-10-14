from __future__ import annotations
from pydantic import BaseModel, Field, model_validator
from typing import List, Literal


AssetKind = Literal["video", "audio", "pdf", "doc", "image", "other", "link"]


class LessonAssetAdmin(BaseModel):
    kind: AssetKind
    title: str = Field(..., min_length=1)
    filepath: str | None = None
    url: str | None = None
    order_index: int = 0

    @model_validator(mode="after")
    def validate_source(cls, values):
        kind = values.kind
        filepath = values.filepath
        url = values.url
        if kind in {"pdf", "doc", "image", "other"}:
            if not filepath:
                raise ValueError(f"{kind} requires filepath")
        elif kind in {"video", "audio"}:
            if not filepath and not url:
                raise ValueError(f"{kind} requires either filepath or url")
        elif kind == "link":
            if not url:
                raise ValueError("link requires url")
        return values


class LessonCreate(BaseModel):
    title: str = Field(..., min_length=1)
    description: str = ""
    active: bool = True
    teacher_visible: bool = True
    parent_visible: bool = True
    all_facilities: bool = True
    facility_ids: List[int] | None = None
    assets: List[LessonAssetAdmin] = Field(default_factory=list)


class LessonUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    active: bool | None = None
    teacher_visible: bool | None = None
    parent_visible: bool | None = None
    all_facilities: bool | None = None
    facility_ids: List[int] | None = None
    assets: List[LessonAssetAdmin] | None = None


class LessonAssetAdminOut(BaseModel):
    id: int
    kind: AssetKind
    title: str
    filepath: str | None = None
    url: str | None = None
    order_index: int


class LessonOutAdmin(BaseModel):
    id: int
    title: str
    description: str
    active: bool
    teacher_visible: bool
    parent_visible: bool
    all_facilities: bool
    facility_ids: List[int] = []
    assets: List[LessonAssetAdminOut] = []


class LessonAssetUserOut(BaseModel):
    kind: AssetKind
    title: str
    # Only one of the below will be provided depending on kind/source
    url: str | None = None
    stream_url: str | None = None
    download_url: str | None = None
    order_index: int


class LessonOutUser(BaseModel):
    id: int
    title: str
    description: str
    assets: List[LessonAssetUserOut]


class LessonListItem(BaseModel):
    id: int
    title: str
    active: bool


class LessonListResponse(BaseModel):
    items: List[LessonListItem]
