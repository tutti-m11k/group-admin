from typing import Annotated, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, constr


class UserLoginRequest(BaseModel):
    email: str
    password: Annotated[str, constr(min_length=6)]
    facility_code: Optional[str] = None


class UserTokenResponse(BaseModel):
    access_token: str


class GoogleTokenResponse(UserTokenResponse):
    is_new: bool = False


class GoogleLoginRequest(BaseModel):
    id_token: str
    facility_code: Optional[str] = None


class FacilityCodeValidationRequest(BaseModel):
    facility_code: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordViaCodeRequest(BaseModel):
    email: str
    code: str
    new_password: Annotated[str, constr(min_length=6)]


class RegistrationCodeRequest(BaseModel):
    email: str
    facility_code: Optional[str] = None


class RegisterRequest(BaseModel):
    email: str
    password: Annotated[str, constr(min_length=6)]
    facility_code: Optional[str] = None
    role: str = "rodzic"
    verify_code: str


class UserOut(BaseModel):
    id: int
    email: EmailStr
    model_config = ConfigDict(from_attributes=True)
