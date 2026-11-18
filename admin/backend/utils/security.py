import uuid
import bcrypt
import random
import string
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError
from fastapi import Depends, HTTPException, Request
from config import ADMIN_SECRET_KEY, ADMIN_RESET_SECRET_KEY, ALGORITHM, USER_SECRET_KEY
from fastapi.security import OAuth2PasswordBearer
from models.admin import Admin, AdminResetCode
from sqlalchemy.orm import Session
from database import get_db
from models.user import User, UserResetCode
from utils.token_blacklist import is_token_blacklisted

ADMIN_SCHEME_NAME = "Panel"
USER_SCHEME_NAME = "Aplikacja"
admin_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/admin/login/form", scheme_name=ADMIN_SCHEME_NAME)
users_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/users/login/form", scheme_name=USER_SCHEME_NAME)
users_oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/users/login/form", scheme_name=USER_SCHEME_NAME, auto_error=False)


def hash_admin_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_admin_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())

def create_admin_token(email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": email,
        "iat": now.timestamp(),
        "exp": (now + timedelta(hours=2)).timestamp(),
        "jti": str(uuid.uuid4())
    }
    return jwt.encode(payload, ADMIN_SECRET_KEY, algorithm=ALGORITHM)


def create_user_token(email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": email,
        "iat": now.timestamp(),
        "exp": (now + timedelta(days=12)).timestamp(),
        "jti": str(uuid.uuid4())
    }
    return jwt.encode(payload, USER_SECRET_KEY, algorithm=ALGORITHM)


def create_admin_reset_token(email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=30)
    return jwt.encode({"sub": email, "exp": expire}, ADMIN_RESET_SECRET_KEY, algorithm=ALGORITHM)


def verify_admin_reset_token(token: str) -> str:
    try:
        payload = jwt.decode(token, ADMIN_RESET_SECRET_KEY, algorithms=[ALGORITHM])
        return payload.get("sub")
    except JWTError:
        raise HTTPException(status_code=401, detail="Nieprawidłowy lub wygasły token")


def admin_store_or_update_reset_code(email: str, code: str, db: Session):
    record = db.query(AdminResetCode).filter_by(email=email).first()
    if record:
        record.code = code
        record.created_at = datetime.now(timezone.utc)
    else:
        record = AdminResetCode(email=email, code=code, created_at=datetime.now(timezone.utc))
        db.add(record)
    db.commit()


def _validate_user_token(raw_token: Optional[str], db: Session) -> User:
    if not raw_token:
        raise HTTPException(status_code=401, detail="Brak dostępu")

    if is_token_blacklisted(raw_token):
        raise HTTPException(status_code=401, detail="Brak dostępu")

    try:
        payload = jwt.decode(raw_token, USER_SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if not email:
            raise HTTPException(status_code=401, detail="Nieprawidłowy token")
        user = db.query(User).filter(User.email == email).first()
        if not user:
            raise HTTPException(status_code=404, detail="Użytkownik nie istnieje")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Nieprawidłowy lub wygasły token")


def get_current_admin(token: str = Depends(admin_oauth2_scheme), db: Session = Depends(get_db)):
    if is_token_blacklisted(token):
        raise HTTPException(status_code=401, detail="Brak dostępu")

    try:
        payload = jwt.decode(token, ADMIN_SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")
        if not email:
            raise HTTPException(status_code=401, detail="Nieprawidłowy token")
        admin = db.query(Admin).filter(Admin.email == email).first()
        if not admin:
            raise HTTPException(status_code=404, detail="Admin nie istnieje")
        if not getattr(admin, "is_active", True):
            raise HTTPException(status_code=403, detail="Konto zostało dezaktywowane")
        return admin
    except JWTError:
        raise HTTPException(status_code=401, detail="Nieprawidłowy lub wygasły token")    

def require_superadmin(admin=Depends(get_current_admin)):
    if admin.role != 'superadmin':
        raise HTTPException(status_code=403, detail="Brak uprawnień. Tylko superadmin może to robić.")
    return admin
    
def get_current_user(token: str = Depends(users_oauth2_scheme), db: Session = Depends(get_db)):
    return _validate_user_token(token, db)


def get_current_user_allowing_query_token(
    request: Request,
    header_token: Optional[str] = Depends(users_oauth2_scheme_optional),
    db: Session = Depends(get_db),
):
    if header_token:
        return _validate_user_token(header_token, db)

    query_token = request.query_params.get("token")
    if query_token:
        normalized = query_token.replace(" ", "+")
        return _validate_user_token(normalized, db)

    raise HTTPException(status_code=401, detail="Brak dostępu")

def generate_reset_code(length: int = 12) -> str:
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())

def user_store_or_update_reset_code(email: str, code: str, db: Session):
    existing = db.query(UserResetCode).filter_by(email=email).first()
    if existing:
        existing.code = code
        existing.created_at = datetime.now(timezone.utc)
    else:
        db.add(UserResetCode(email=email, code=code, created_at=datetime.now(timezone.utc)))
    db.commit()
