from typing import List, Literal, Optional
from pydantic import BaseModel
from datetime import datetime


class MaterialUploadResponse(BaseModel):
    filename: str


class MaterialItem(BaseModel):
    id: str
    name: str
    relpath: str
    mime: str
    bytes: int
    mtime: datetime
    etag: str
    category: Literal["audio", "video", "doc", "image", "other"] = "other"


class FolderItem(BaseModel):
    name: str
    relpath: str


class MaterialsResponse(BaseModel):
    items: List[MaterialItem]
    page: int
    page_size: int
    total: int
    folders: List[FolderItem] = []
    path: str = ""


class FolderCreateRequest(BaseModel):
    organization_id: Optional[int] = None
    parent: str = ""
    name: str


class FolderCreateResponse(BaseModel):
    name: str
    relpath: str


class MaterialDeleteResponse(BaseModel):
    deleted: bool
    filename: str


class MaterialRenameRequest(BaseModel):
    organization_id: Optional[int] = None
    new_name: str


class MaterialMoveRequest(BaseModel):
    organization_id: Optional[int] = None
    filepath: str
    folder: str = ""


class MaterialRenameResponse(BaseModel):
    old_relpath: str
    new_relpath: str
    new_name: str
