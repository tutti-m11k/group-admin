from pydantic import BaseModel, ConfigDict, EmailStr
from typing import Optional, Literal

RoleType = Literal["nauczyciel", "rodzic"]


class UserBase(BaseModel):
    email: EmailStr
    facility_code: str
    role: RoleType

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    facility_code: Optional[str] = None
    role: Optional[RoleType] = None

class UserOut(UserBase):
    id: int
    model_config = ConfigDict(from_attributes=True)

class RemindPasswordRequest(BaseModel):
    email: str


class SendPasswordEmailRequest(BaseModel):
    email: EmailStr
    password: str
