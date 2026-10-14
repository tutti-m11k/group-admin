from datetime import datetime, timedelta, timezone
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy.orm import Session
from models import Admin, AdminResetCode
from utils.helpers import normalize_email
from utils.mailer import send_reset_email_code
from utils.logger import logger
from utils.security import (
    generate_reset_code,
    hash_admin_password,
    verify_admin_password,
    create_admin_token,
    admin_store_or_update_reset_code
)
from utils.token_blacklist import blacklist_token
from config import SUPER_ADMIN_LOGIN


def login_admin(data, db: Session):
    email = normalize_email(data.email)
    logger.info("Admin login attempt: %s", email)

    admin = db.query(Admin).filter(Admin.email == email).first()
    if not admin or not verify_admin_password(data.password, admin.hashed_password):
        logger.warning("Failed admin login for %s", email)
        raise HTTPException(status_code=401, detail="Błędny email lub hasło.")

    if not getattr(admin, "is_active", True):
        raise HTTPException(status_code=403, detail="Konto zostało dezaktywowane.")

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()

    logger.info("Admin logged in: %s", email)
    return {"access_token": create_admin_token(admin.email)}


def request_password_reset(email: str, db: Session, background_tasks: BackgroundTasks):
    normalized_email = normalize_email(email)

    admin = db.query(Admin).filter(Admin.email == normalized_email).first()
    if admin:
        code = generate_reset_code()
        admin_store_or_update_reset_code(normalized_email, code, db)
        background_tasks.add_task(send_reset_email_code, normalized_email, code)
        logger.info("Reset code generated for admin: %s", normalized_email)
    else:
        logger.warning("Password reset requested for nonexistent admin: %s", normalized_email)

    # Zawsze zwracaj ten sam komunikat niezależnie od tego, czy konto istnieje
    return {"detail": "Jeśli konto istnieje, kod resetujący został wysłany na podany e-mail."}

def reset_password(email: str, code: str, new_password: str, db: Session):
    record = db.query(AdminResetCode).filter_by(email=email, code=code).first()

    if not record:
        logger.warning("Invalid reset code for %s", email)
        raise HTTPException(status_code=400, detail="Nieprawidłowy kod.")

    if not record.created_at or datetime.now(timezone.utc) - record.created_at.replace(tzinfo=timezone.utc) > timedelta(minutes=30):
        logger.warning("Expired reset code for %s", email)
        raise HTTPException(status_code=400, detail="Kod wygasł.")

    admin = db.query(Admin).filter_by(email=email).first()
    if not admin:
        logger.warning("Password reset requested for unknown admin: %s", email)
        raise HTTPException(status_code=404, detail="Nie znaleziono konta.")

    admin.hashed_password = hash_admin_password(new_password)
    db.delete(record)  # usuwamy kod po użyciu
    db.commit()

    logger.info("Password reset for admin: %s", email)
    return {"detail": "Hasło zostało zaktualizowane."}

def create_admin(data, db: Session):
    email = normalize_email(data.email)

    if db.query(Admin).filter(Admin.email.ilike(email)).first():
        logger.warning("Attempted to create duplicate admin: %s", email)
        raise HTTPException(status_code=409, detail="Konto o takim adresie email już istnieje.")

    new_admin = Admin(
        email=email,
        hashed_password=hash_admin_password(data.password),
        name=getattr(data, 'name', None),
        city=getattr(data, 'city', None),
        role=getattr(data, 'role', 'worker')
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    logger.info("Admin created: %s (Role: %s)", email, new_admin.role)
    return new_admin

def get_all_workers(db: Session):
    return db.query(Admin).filter(Admin.email != SUPER_ADMIN_LOGIN).all()

def update_admin(admin_id: int, data, db: Session):
    admin = db.query(Admin).filter(Admin.id == admin_id).first()
    if not admin:
        raise HTTPException(status_code=404, detail="Nie znaleziono pracownika.")
    
    if data.email:
        email = normalize_email(data.email)
        existing = db.query(Admin).filter(Admin.email.ilike(email), Admin.id != admin_id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Email jest już zajęty przez inne konto.")
        admin.email = email
    
    if data.password:
        admin.hashed_password = hash_admin_password(data.password)
    
    if data.name is not None:
        admin.name = data.name
    if data.city is not None:
        admin.city = data.city
    if data.role:
        admin.role = data.role
        
    db.commit()
    db.refresh(admin)
    logger.info("Admin updated: %s", admin.email)
    return admin


def delete_admin(admin_id: int, db: Session):
    admin = db.query(Admin).filter(Admin.id == admin_id).first()
    if not admin:
        logger.warning("Attempted to delete nonexistent admin id=%s", admin_id)
        raise HTTPException(status_code=404, detail="Admin not found")

    db.delete(admin)
    db.commit()
    logger.info("Admin deleted id=%s", admin_id)
    return {"deleted": True, "id": admin_id}

def logout_admin(token: str):
    blacklist_token(token)
    logger.info("Admin token blacklisted")
    return {"detail": "Wylogowano"}
