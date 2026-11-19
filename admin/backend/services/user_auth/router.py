from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import ValidationError
from sqlalchemy.orm import Session
from config import ALGORITHM, USER_SECRET_KEY
from database import get_db
from services.user_auth.logic import (
    login_user,
    logout_user,
    validate_facility_code,
    request_user_password_reset,
    reset_user_password,
    send_user_registration_code,
    register_new_user,
    login_user_with_google,
    delete_current_user,
)
from services.user_auth.schemas import (
    UserLoginRequest,
    UserTokenResponse,
    GoogleTokenResponse,
    FacilityCodeValidationRequest,
    ForgotPasswordRequest,
    ResetPasswordViaCodeRequest,
    RegistrationCodeRequest,
    RegisterRequest,
    GoogleLoginRequest,
)
from utils.security import USER_SCHEME_NAME, get_current_user
from utils.rate_limit import rate_limit
from config import RATE_LIMIT_LOGIN_PER_MIN, RATE_LIMIT_RESET_PER_MIN
from utils.token_blacklist import blacklist_token
from jose import JWTError, jwt

router = APIRouter(prefix="/users", tags=["User Auth"])
users_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/users/login/form", scheme_name=USER_SCHEME_NAME)

@router.get("/me")
def get_me(user=Depends(get_current_user)):
    return {"email": user.email, "id": user.id, "facility_code": user.facility_code}

@router.post("/validate-facility", dependencies=[Depends(rate_limit(120, 60, scope="validate_facility"))])
def validate_facility(data: FacilityCodeValidationRequest, db: Session = Depends(get_db)):
    return validate_facility_code(data.facility_code, db)

@router.post("/login", response_model=UserTokenResponse, dependencies=[Depends(rate_limit(RATE_LIMIT_LOGIN_PER_MIN, 60, scope="user_login"))])
def login(data: UserLoginRequest, db: Session = Depends(get_db)):
    return login_user(data, db)


@router.post("/login/form", include_in_schema=False, dependencies=[Depends(rate_limit(RATE_LIMIT_LOGIN_PER_MIN, 60, scope="user_login"))])
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Logowanie z okna „Authorize” w /docs: OAuth2 wysyła formularz, a nie JSON."""
    try:
        data = UserLoginRequest(email=form.username, password=form.password)
    except ValidationError:
        raise HTTPException(status_code=422, detail="Podaj poprawny e-mail i hasło.")
    return {**login_user(data, db), "token_type": "bearer"}


@router.post("/google-login", response_model=GoogleTokenResponse, dependencies=[Depends(rate_limit(RATE_LIMIT_LOGIN_PER_MIN, 60, scope="user_google_login"))])
def google_login(data: GoogleLoginRequest, db: Session = Depends(get_db)):
    return login_user_with_google(data.id_token, data.facility_code, db)


@router.post("/forgot-password", dependencies=[Depends(rate_limit(RATE_LIMIT_RESET_PER_MIN, 60, scope="user_forgot"))])
def forgot_password(data: ForgotPasswordRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    return request_user_password_reset(data.email, db, background_tasks)

@router.post("/reset-password", dependencies=[Depends(rate_limit(RATE_LIMIT_RESET_PER_MIN, 60, scope="user_reset"))])
def reset_password(data: ResetPasswordViaCodeRequest, db: Session = Depends(get_db)):
    return reset_user_password(data.email, data.code, data.new_password, db)

@router.post("/registration-code", dependencies=[Depends(rate_limit(RATE_LIMIT_RESET_PER_MIN, 60, scope="user_registration_code"))])
def registration_code(data: RegistrationCodeRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    return send_user_registration_code(data.email, data.facility_code, db, background_tasks)

@router.post("/register")
def register_user_endpoint(data: RegisterRequest, db: Session = Depends(get_db)):
    return register_new_user(data, db)

@router.post("/logout")
def logout_user_endpoint(
    token: str = Depends(users_oauth2_scheme),
    user=Depends(get_current_user)
):
    return logout_user(token)


@router.delete("/me")
def delete_me(
    token: str = Depends(users_oauth2_scheme),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return delete_current_user(user, token, db)
