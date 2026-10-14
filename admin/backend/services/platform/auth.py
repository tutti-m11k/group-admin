"""Autoryzacja backoffice platformy: dostęp tylko dla zespołu platformy + sesje z rotowanym refresh tokenem.

- access token: JWT podpisany ADMIN_SECRET_KEY (jak w panelu organizacji) z dodatkowym claimem ``sid``;
- refresh token: osobny JWT (``typ="refresh"``) podpisany kluczem wyprowadzonym z ADMIN_SECRET_KEY,
  więc nie zadziała jako access token i odwrotnie; w bazie tylko jego ``jti``;
- każdy refresh rotuje token; ponowne użycie zrotowanego tokenu po REUSE_GRACE unieważnia całą sesję;
- wylogowanie unieważnia sesję, a z nią refresh tokeny i access tokeny z tym ``sid``.
"""

import hashlib
import os
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from config import ADMIN_SECRET_KEY, ALGORITHM
from database import get_db
from models import Admin
from models.platform_sessions import PlatformRefreshToken, PlatformSession
from utils.security import admin_oauth2_scheme, get_current_admin
from utils.token_blacklist import is_token_blacklisted


# Konta Admin z innymi rolami (np. "worker" – administrator organizacji z panelu organizacji)
# mają ważny token tym samym kluczem, ale nie mają dostępu do backoffice platformy.
ROLE_TO_API = {"superadmin": "SUPER_ADMIN", "admin": "SUPER_ADMIN", "support_agent": "SUPPORT_AGENT", "finance": "FINANCE"}
ROLE_FROM_API = {"SUPER_ADMIN": "superadmin", "SUPPORT_AGENT": "support_agent", "FINANCE": "finance"}

ACCESS_TOKEN_TTL = timedelta(hours=2)
REFRESH_TOKEN_TTL = timedelta(days=int(os.getenv("PLATFORM_REFRESH_TTL_DAYS", "14")))
# Równoległe odświeżenia (kilka kart, niezapisane ciasteczko NextAuth) nie wylogowują użytkownika.
REUSE_GRACE = timedelta(seconds=60)
# Wygasłe tokeny i zakończone sesje sprzątamy przy logowaniu, gdy są starsze niż ten okres.
CLEANUP_AFTER = timedelta(days=7)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def _refresh_key() -> str:
    return hashlib.sha256(f"{ADMIN_SECRET_KEY}|platform-refresh-v1".encode()).hexdigest()


def is_platform_admin(admin: Admin | None) -> bool:
    return bool(admin) and getattr(admin, "is_active", True) and admin.role in ROLE_TO_API


def _unauthorized(detail: str = "Sesja wygasła – zaloguj się ponownie") -> HTTPException:
    return HTTPException(status_code=401, detail=detail)


def _access_claims(token: str) -> dict:
    try:
        return jwt.decode(token, ADMIN_SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return {}


def require_platform_admin(
    admin: Admin = Depends(get_current_admin),
    token: str = Depends(admin_oauth2_scheme),
    db: Session = Depends(get_db),
) -> Admin:
    """Zależność routerów /api/backoffice: tylko aktywne konta zespołu platformy z nieunieważnioną sesją."""
    if not is_platform_admin(admin):
        raise HTTPException(status_code=403, detail="Konto nie ma dostępu do backoffice")
    sid = _access_claims(token).get("sid")
    if sid:
        session = db.get(PlatformSession, sid)
        if not session or session.revoked_at or session.admin_id != admin.id:
            raise _unauthorized()
    return admin


def _access_token(admin: Admin, session: PlatformSession, now: datetime) -> str:
    payload = {"sub": admin.email, "sid": session.id, "typ": "access", "iat": now.timestamp(), "exp": (now + ACCESS_TOKEN_TTL).timestamp(), "jti": str(uuid.uuid4())}
    return jwt.encode(payload, ADMIN_SECRET_KEY, algorithm=ALGORITHM)


def _refresh_token(db: Session, admin: Admin, session: PlatformSession, now: datetime) -> str:
    row = PlatformRefreshToken(jti=str(uuid.uuid4()), session_id=session.id, expires_at=now + REFRESH_TOKEN_TTL)
    db.add(row)
    payload = {"sub": admin.email, "sid": session.id, "typ": "refresh", "iat": now.timestamp(), "exp": row.expires_at.timestamp(), "jti": row.jti}
    return jwt.encode(payload, _refresh_key(), algorithm=ALGORITHM)


def _token_pair(db: Session, admin: Admin, session: PlatformSession, now: datetime) -> dict:
    return {
        "access_token": _access_token(admin, session, now),
        "refresh_token": _refresh_token(db, admin, session, now),
        "token_type": "bearer",
        "expires_in": int(ACCESS_TOKEN_TTL.total_seconds()),
        "refresh_expires_in": int(REFRESH_TOKEN_TTL.total_seconds()),
        "user": {"id": admin.id, "email": admin.email, "role": admin.role},
    }


def cleanup_sessions(db: Session, admin: Admin, now: datetime | None = None) -> int:
    """Usuwa wygasłe refresh tokeny i zakończone sesje konta starsze niż CLEANUP_AFTER. Zwraca liczbę usuniętych sesji.

    Zrotowane, ale jeszcze ważne tokeny zostają do wygaśnięcia – są potrzebne do wykrywania ponownego użycia."""
    cutoff = (now or _now()) - CLEANUP_AFTER
    session_ids = [sid for (sid,) in db.query(PlatformSession.id).filter(PlatformSession.admin_id == admin.id).all()]
    if not session_ids:
        return 0
    db.query(PlatformRefreshToken).filter(PlatformRefreshToken.session_id.in_(session_ids), PlatformRefreshToken.expires_at < cutoff).delete(synchronize_session=False)
    with_tokens = {sid for (sid,) in db.query(PlatformRefreshToken.session_id).filter(PlatformRefreshToken.session_id.in_(session_ids)).distinct().all()}
    stale = [
        session.id
        for session in db.query(PlatformSession).filter(PlatformSession.id.in_(session_ids)).all()
        if (session.revoked_at and _aware(session.revoked_at) < cutoff)
        or (session.id not in with_tokens and _aware(session.last_refreshed_at or session.created_at) < cutoff)
    ]
    if stale:
        db.query(PlatformRefreshToken).filter(PlatformRefreshToken.session_id.in_(stale)).delete(synchronize_session=False)
        db.query(PlatformSession).filter(PlatformSession.id.in_(stale)).delete(synchronize_session=False)
    return len(stale)


def start_session(db: Session, admin: Admin) -> dict:
    now = _now()
    cleanup_sessions(db, admin, now)
    session = PlatformSession(id=str(uuid.uuid4()), admin_id=admin.id, created_at=now)
    db.add(session)
    db.flush()
    return _token_pair(db, admin, session, now)


def _refresh_claims(raw_token: str) -> dict:
    if not raw_token or is_token_blacklisted(raw_token):
        raise _unauthorized()
    try:
        claims = jwt.decode(raw_token, _refresh_key(), algorithms=[ALGORITHM])
    except JWTError:
        raise _unauthorized()
    if claims.get("typ") != "refresh" or not claims.get("jti") or not claims.get("sid"):
        raise _unauthorized()
    return claims


def rotate_session(db: Session, raw_refresh_token: str) -> dict:
    """Wymienia ważny refresh token na nową parę. Każdy błąd → 401; reuse po REUSE_GRACE unieważnia sesję."""
    claims = _refresh_claims(raw_refresh_token)
    now = _now()
    row = db.get(PlatformRefreshToken, claims["jti"])
    session = db.get(PlatformSession, claims["sid"])
    if not row or not session or row.session_id != session.id or session.revoked_at:
        raise _unauthorized()
    if _aware(row.expires_at) <= now:
        raise _unauthorized()
    if row.used_at:
        if now - _aware(row.used_at) > REUSE_GRACE:
            session.revoked_at = now
            db.commit()
            raise _unauthorized("Wykryto ponowne użycie tokenu – sesja została zakończona")
    else:
        row.used_at = now
    admin = db.get(Admin, session.admin_id)
    if not is_platform_admin(admin) or admin.email != claims.get("sub"):
        session.revoked_at = now
        db.commit()
        raise _unauthorized("Konto nie ma dostępu do backoffice")
    session.last_refreshed_at = now
    return _token_pair(db, admin, session, now)


def end_session(db: Session, *, refresh_token: str | None = None, access_token: str | None = None) -> None:
    """Wylogowanie: unieważnia sesję wskazaną przez refresh lub access token (oba mogą być już wygasłe)."""
    session_ids = set()
    if refresh_token:
        try:
            claims = jwt.decode(refresh_token, _refresh_key(), algorithms=[ALGORITHM], options={"verify_exp": False})
            if claims.get("typ") == "refresh":
                session_ids.add(claims.get("sid"))
        except JWTError:
            pass
    if access_token:
        try:
            session_ids.add(jwt.decode(access_token, ADMIN_SECRET_KEY, algorithms=[ALGORITHM], options={"verify_exp": False}).get("sid"))
        except JWTError:
            pass
    now = _now()
    for sid in filter(None, session_ids):
        session = db.get(PlatformSession, sid)
        if session and not session.revoked_at:
            session.revoked_at = now
