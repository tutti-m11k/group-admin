from fastapi import HTTPException
from sqlalchemy.orm import Session
import secrets
from typing import Optional

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from config import GOOGLE_WEB_CLIENT_ID
from models import User, Facility, UserResetCode, QuizAttempt
from utils.helpers import normalize_email, normalize_facility_code
from utils.security import (
    user_store_or_update_reset_code,
    verify_password, 
    create_user_token, 
    hash_password, 
    generate_reset_code
    )
from datetime import datetime, timedelta, timezone
from fastapi import BackgroundTasks
from utils.mailer import send_reset_email_code, send_registration_email_code
from utils.token_blacklist import blacklist_token
from utils.logger import logger


def verify_google_id_token(raw_token: str) -> dict:
    try:
        token_info = google_id_token.verify_oauth2_token(
            raw_token,
            google_requests.Request(),
            GOOGLE_WEB_CLIENT_ID,
        )
    except ValueError as exc:
        logger.warning("Google token verification failed")
        raise HTTPException(status_code=401, detail="Nieprawidłowy token Google.") from exc

    if not token_info.get("email") or token_info.get("email_verified") is not True:
        raise HTTPException(status_code=401, detail="Konto Google nie ma zweryfikowanego adresu e-mail.")
    return token_info


def _optional_facility_code(facility_code: Optional[str], db: Session) -> Optional[str]:
    """Kod placówki jest opcjonalny: brak kodu oznacza konto wykonawcy bez placówki,
    a podany kod musi istnieć (zachowanie sprzed kontraktu B)."""
    normalized = normalize_facility_code(facility_code)
    if not normalized:
        return None
    if not db.query(Facility).filter(Facility.code == normalized).first():
        logger.warning("Invalid facility code %s", normalized)
        raise HTTPException(status_code=404, detail="Nieprawidłowy kod placówki.")
    return normalized


def login_user_with_google(raw_token: str, facility_code: Optional[str], db: Session):
    normalized_facility = _optional_facility_code(facility_code, db)

    token_info = verify_google_id_token(raw_token)
    email = normalize_email(token_info["email"])
    user = db.query(User).filter(User.email == email).first()

    if user and normalized_facility and normalize_facility_code(user.facility_code) != normalized_facility:
        raise HTTPException(status_code=403, detail="Nieprawidłowy kod placówki.")

    is_new = user is None
    if is_new:
        user = User(
            email=email,
            hashed_password=hash_password(secrets.token_urlsafe(32)),
            facility_code=normalized_facility,
            role="rodzic",
        )
        db.add(user)
        db.commit()

    logger.info("User logged in with Google: %s", email)
    # is_new: aplikacja prowadzi nowe konto przez onboarding wizytówki.
    return {"access_token": create_user_token(email), "is_new": is_new}


def delete_current_user(user: User, token: str, db: Session):
    email = user.email
    db.query(QuizAttempt).filter(QuizAttempt.user_id == user.id).delete(synchronize_session=False)
    db.query(UserResetCode).filter(UserResetCode.email == email).delete(synchronize_session=False)
    db.delete(user)
    db.commit()
    blacklist_token(token)
    logger.info("User account deleted: %s", email)
    return {"detail": "Konto i powiązane dane zostały usunięte."}

def validate_facility_code(code: str, db: Session):
    normalized_code = normalize_facility_code(code)
    logger.info("Validating facility code %s", normalized_code)
    facility = db.query(Facility).filter(Facility.code == normalized_code).first()
    if not facility:
        logger.warning("Invalid facility code %s", normalized_code)
        raise HTTPException(status_code=404, detail="Nieprawidłowy kod placówki.")
    return {"valid": True, "name": facility.name}

def login_user(data, db: Session):
    email = normalize_email(data.email)
    code = normalize_facility_code(data.facility_code)
    logger.info("User login attempt: %s", email)

    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(data.password, user.hashed_password):
        logger.warning("Failed login for %s", email)
        raise HTTPException(status_code=401, detail="Błędny email lub hasło.")

    # Kod jest opcjonalny; podany musi zgadzać się z placówką konta.
    if code and normalize_facility_code(user.facility_code) != code:
        logger.warning("Invalid facility code for user %s", email)
        raise HTTPException(status_code=403, detail="Nieprawidłowy kod placówki.")

    token = create_user_token(user.email)
    logger.info("User logged in: %s", email)
    return {"access_token": token}


def request_user_password_reset(email: str, db: Session, background_tasks: BackgroundTasks):
    normalized_email = normalize_email(email)
    logger.info("User password reset requested for %s", normalized_email)

    user = db.query(User).filter(User.email == normalized_email).first()
    if not user:
        logger.warning("Password reset for nonexistent user %s", normalized_email)
        raise HTTPException(status_code=404, detail="Nie znaleziono konta.")

    code = generate_reset_code()
    user_store_or_update_reset_code(normalized_email, code, db)

    existing = db.query(UserResetCode).filter_by(email=normalized_email).first()
    if existing:
        existing.code = code
        existing.created_at = datetime.now(timezone.utc)
    else:
        db.add(UserResetCode(email=normalized_email, code=code, created_at=datetime.now(timezone.utc)))

    db.commit()
    background_tasks.add_task(send_reset_email_code, normalized_email, code)
    logger.info("Reset code sent to %s", normalized_email)

    return {"detail": "Kod resetujący został wysłany e-mailem."}


def reset_user_password(email: str, code: str, new_password: str, db: Session):
    normalized_email = normalize_email(email)
    normalized_code = normalize_facility_code(code)
    
    user = db.query(User).filter_by(email=normalized_email).first()
    reset = db.query(UserResetCode).filter_by(email=normalized_email, code=normalized_code).first()

    try:
        if not user or not reset:
            logger.warning("Invalid reset attempt for %s", email)
            raise ValueError("Niepoprawne dane.")

        created_at = reset.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)

        if datetime.now(timezone.utc) - created_at > timedelta(minutes=30):
            logger.warning("Expired reset code for %s", email)
            raise ValueError("Kod wygasł.")

        user.hashed_password = hash_password(new_password)
        db.delete(reset)
        db.commit()

        logger.info("Password reset for user %s", email)
        return {"detail": "Hasło zostało zresetowane."}

    except Exception:
        # Zwracamy ogólny komunikat niezależnie od przyczyny
        logger.warning("Password reset failed for %s", email)
        return {"detail": "Nie udało się zresetować hasła. Sprawdź dane i spróbuj ponownie."}

def logout_user(token: str):
    blacklist_token(token)
    logger.info("User logged out")
    return {"detail": "Wylogowano"}


def send_user_registration_code(email: str, facility_code: Optional[str], db: Session, background_tasks: BackgroundTasks):
    normalized_email = normalize_email(email)
    logger.info("Registration code requested for %s", normalized_email)
    _optional_facility_code(facility_code, db)

    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        logger.warning("Registration attempt for existing user %s", normalized_email)
        raise HTTPException(status_code=409, detail="Konto już istnieje.")

    code = generate_reset_code()
    user_store_or_update_reset_code(normalized_email, code, db)
    background_tasks.add_task(send_registration_email_code, normalized_email, code)
    logger.info("Registration code sent to %s", normalized_email)

    return {"detail": "Kod weryfikacyjny został wysłany e-mailem."}


def register_new_user(data, db: Session):
    normalized_email = normalize_email(data.email)
    logger.info("User registration attempt: %s", normalized_email)
    normalized_facility = _optional_facility_code(data.facility_code, db)

    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        logger.warning("Registration attempt for existing user %s", normalized_email)
        raise HTTPException(status_code=409, detail="Konto już istnieje.")

    reset = db.query(UserResetCode).filter_by(email=normalized_email, code=data.verify_code).first()
    if not reset:
        logger.warning("Invalid registration code for %s", normalized_email)
        raise HTTPException(status_code=400, detail="Kod nieprawidłowy")

    created_at = reset.created_at
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) - created_at > timedelta(minutes=30):
        db.delete(reset)
        db.commit()
        logger.warning("Expired registration code for %s", normalized_email)
        raise HTTPException(status_code=400, detail="Kod wygasł")

    user = User(
        email=normalized_email,
        hashed_password=hash_password(data.password),
        facility_code=normalized_facility,
        role=data.role,
    )
    db.add(user)
    db.delete(reset)
    db.commit()
    logger.info("User registered %s", normalized_email)

    return {"detail": "Konto utworzone."}
