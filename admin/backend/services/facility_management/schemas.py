from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr

class FacilityNoteCreate(BaseModel):
    content: str

class FacilityNoteOut(BaseModel):
    id: int
    facility_id: int
    author_name: str
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class FacilityBase(BaseModel):
    organization_id: Optional[int] = None
    code: str
    name: str
    city: Optional[str] = None
    address: Optional[str] = None
    email: EmailStr
    coordinator_name: Optional[str] = None
    coordinator_phone: Optional[str] = None
    region: Optional[str] = None
    funnel_status: Optional[str] = "green"
    notes: Optional[str] = None

    # CRM fields
    children_count: Optional[int] = None
    tours_count: Optional[int] = None
    unit_price: Optional[float] = None
    total_price: Optional[float] = None
    payment_plan: Optional[str] = None
    payment_method: Optional[str] = None

class FacilityCreate(FacilityBase):
    pass

class FacilityUpdate(BaseModel):
    organization_id: Optional[int] = None
    code: Optional[str] = None
    name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    email: Optional[EmailStr] = None
    coordinator_name: Optional[str] = None
    coordinator_phone: Optional[str] = None
    region: Optional[str] = None
    funnel_status: Optional[str] = None
    notes: Optional[str] = None

    # CRM fields
    children_count: Optional[int] = None
    tours_count: Optional[int] = None
    unit_price: Optional[float] = None
    total_price: Optional[float] = None
    payment_plan: Optional[str] = None
    payment_method: Optional[str] = None

class FacilityOut(FacilityBase):
    id: int
    parent_count: int = 0
    teacher_count: int = 0
    notes_list: List[FacilityNoteOut] = []
    model_config = ConfigDict(from_attributes=True)

class FacilityRecentNoteOut(BaseModel):
    id: int
    facility_id: int
    facility_name: Optional[str] = None
    facility_code: Optional[str] = None
    author_name: str
    content: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
