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

class UserOut(BaseModel):
    # Odpowiedź musi przyjąć każde konto z bazy: od migracji 20261014_mo1 kod placówki
    # jest opcjonalny, a moduł angaży i kartoteka instytucji tworzą role inne niż
    # "nauczyciel"/"rodzic". Walidacja wejścia (UserBase) zostaje bez zmian.
    id: int
    email: str
    facility_code: Optional[str] = None
    role: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class RemindPasswordRequest(BaseModel):
    email: str


class SendPasswordEmailRequest(BaseModel):
    email: EmailStr
    password: str
