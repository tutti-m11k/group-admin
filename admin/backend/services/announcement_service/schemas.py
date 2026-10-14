from pydantic import BaseModel, ConfigDict
from typing import Optional, List

class AnnouncementCreate(BaseModel):
    organization_id: Optional[int] = None
    title: str
    message: str
    facility_codes: Optional[List[str]] = None

class AnnouncementUpdate(BaseModel):
    title: Optional[str] = None
    message: Optional[str] = None
    facility_codes: Optional[List[str]] = None

class AnnouncementOut(BaseModel):
    id: int
    organization_id: Optional[int] = None
    title: str
    message: str
    facility_codes: List[str]
    model_config = ConfigDict(from_attributes=True)
