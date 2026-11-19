from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi import BackgroundTasks
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import ValidationError
from services.admin_auth.logic import (
    logout_admin,
    create_admin,
    delete_admin,
    login_admin,
    request_password_reset,
    reset_password,
    get_all_workers,
    update_admin
)
from services.admin_auth.schemas import (
    AdminLoginRequest,
    AdminOut,
    AdminTokenResponse,
    ForgotPasswordRequest,
    ResetPasswordViaCodeRequest,
    WorkerCreate,
    WorkerUpdate,
    WorkerOut
)
from utils.security import ADMIN_SCHEME_NAME, get_current_admin, require_superadmin
from utils.rate_limit import rate_limit
from config import RATE_LIMIT_LOGIN_PER_MIN, RATE_LIMIT_RESET_PER_MIN
from database import get_db

router = APIRouter(prefix="/admin", tags=["Admin Auth"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/admin/login/form", scheme_name=ADMIN_SCHEME_NAME)


@router.post("/login", response_model=AdminTokenResponse, dependencies=[Depends(rate_limit(RATE_LIMIT_LOGIN_PER_MIN, 60, scope="admin_login"))])
def login(
    data: AdminLoginRequest,
    db: Session = Depends(get_db)
):
    return login_admin(data, db)


@router.post("/login/form", include_in_schema=False, dependencies=[Depends(rate_limit(RATE_LIMIT_LOGIN_PER_MIN, 60, scope="admin_login"))])
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Logowanie z okna „Authorize” w /docs: OAuth2 wysyła formularz, a nie JSON."""
    try:
        data = AdminLoginRequest(email=form.username, password=form.password)
    except ValidationError:
        raise HTTPException(status_code=422, detail="Podaj poprawny e-mail i hasło.")
    return {**login_admin(data, db), "token_type": "bearer"}

@router.post("/logout")
def logout(
    token: str = Depends(oauth2_scheme),
    admin=Depends(get_current_admin)
):
    return logout_admin(token)

@router.post("/forgot-password", dependencies=[Depends(rate_limit(RATE_LIMIT_RESET_PER_MIN, 60, scope="admin_forgot"))])
def forgot_password(
    data: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    return request_password_reset(data.email, db, background_tasks)


@router.post("/reset-password", dependencies=[Depends(rate_limit(RATE_LIMIT_RESET_PER_MIN, 60, scope="admin_reset"))])
def reset_password_endpoint(
    data: ResetPasswordViaCodeRequest,
    db: Session = Depends(get_db)
):
    return reset_password(data.email, data.code, data.new_password, db)


@router.get("/me", response_model=AdminOut)
def get_me(admin=Depends(get_current_admin)):
    return admin

@router.post("/add-admin", response_model=AdminOut)
def add_admin(data: AdminLoginRequest, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return create_admin(data, db)

@router.get("/workers", response_model=list[WorkerOut])
def list_workers(db: Session = Depends(get_db), admin=Depends(require_superadmin)):
    return get_all_workers(db)

@router.post("/add-worker", response_model=WorkerOut)
def add_worker(data: WorkerCreate, db: Session = Depends(get_db), admin=Depends(require_superadmin)):
    return create_admin(data, db)

@router.put("/workers/{worker_id}", response_model=WorkerOut)
def edit_worker(worker_id: int, data: WorkerUpdate, db: Session = Depends(get_db), admin=Depends(require_superadmin)):
    return update_admin(worker_id, data, db)

@router.delete("/workers/{worker_id}")
def remove_worker(worker_id: int, db: Session = Depends(get_db), admin=Depends(require_superadmin)):
    return delete_admin(worker_id, db)

@router.delete("/admins/{admin_id}")
def remove_admin_route(admin_id: int, db: Session = Depends(get_db), admin=Depends(require_superadmin)):
    return delete_admin(admin_id, db)

