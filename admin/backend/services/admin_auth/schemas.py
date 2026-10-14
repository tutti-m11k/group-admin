from typing import Annotated, Optional, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, constr

class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: Annotated[str, constr(min_length=6)]

class AdminTokenResponse(BaseModel):
    access_token: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordViaCodeRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: Annotated[str, constr(min_length=6)]

class AdminOut(BaseModel):
    id: int
    email: EmailStr
    name: Optional[str] = None
    city: Optional[str] = None
    role: str = "superadmin"
    model_config = ConfigDict(from_attributes=True)

# --- Worker management schemas ---

class WorkerCreate(BaseModel):
    name: str
    email: EmailStr
    password: Annotated[str, constr(min_length=6)]
    city: str
    role: Literal["worker", "superadmin"] = "worker"

class WorkerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    city: Optional[str] = None
    role: Optional[Literal["worker", "superadmin"]] = None

class WorkerOut(BaseModel):
    id: int
    name: Optional[str] = None
    email: EmailStr
    city: Optional[str] = None
    role: str
    model_config = ConfigDict(from_attributes=True)