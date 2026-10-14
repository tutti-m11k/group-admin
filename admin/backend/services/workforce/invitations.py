"""Zaproszenia wykonawców do organizacji (kontrakt A, docs/plans/2026-10-roadmap.md)."""

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import User
from models.invitations import OrganizationInvitation
from models.workforce import Organization, OrganizationMember, PerformerProfile
import utils.rate_limit as rate_limit_utils
from utils.logger import logger
from utils.mailer import send_email
from utils.security import get_current_admin, get_current_user

from .router import _audit, _create_notification, _display_name, _now, _require_org_access
from .schemas import AdminInvitationOut, InvitationCreate, InvitationOut, InvitationRedeem, PublicInvitationOut


admin_router = APIRouter()
user_router = APIRouter()
public_router = APIRouter(prefix="/public", tags=["Public Invitations"])

INVITATION_TTL_DAYS = int(os.getenv("INVITATION_TTL_DAYS", "14"))
INVITATION_APP_URL = "groupadmin://invite/{token}"
INVITATION_WEB_BASE_URL = os.getenv("INVITATION_WEB_BASE_URL", "http://localhost:3200/zaproszenie")
INVITING_ROLES = {"owner", "manager"}
RATE_LIMIT_PUBLIC_INVITATION_PER_MIN = int(os.getenv("RATE_LIMIT_PUBLIC_INVITATION_PER_MIN", "30"))


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.strip().encode()).hexdigest()


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _refresh_expiry(row: OrganizationInvitation) -> bool:
    """Leniwie oznacza przeterminowane zaproszenia; zwraca True, gdy status się zmienił."""
    if row.status == "pending" and _aware(row.expires_at) <= _now():
        row.status = "expired"
        return True
    return False


def _invitation_out(row: OrganizationInvitation) -> dict:
    organization = row.organization
    return {
        "id": row.id,
        "organization": {"id": organization.id, "name": organization.name, "city": organization.city},
        "role": row.role,
        "status": row.status,
        "message": row.message,
        "expires_at": _aware(row.expires_at),
        "created_at": _aware(row.created_at),
    }


def _admin_invitation_out(db: Session, row: OrganizationInvitation) -> dict:
    invitee_name = None
    if row.user_id:
        profile = (
            db.query(PerformerProfile)
            .options(joinedload(PerformerProfile.user))
            .filter(PerformerProfile.user_id == row.user_id)
            .first()
        )
        invitee_name = _display_name(profile) if profile else (row.user.email if row.user else None)
    return {
        **_invitation_out(row),
        "email": row.email,
        "user_id": row.user_id,
        "invitee_name": invitee_name,
        "responded_at": _aware(row.responded_at) if row.responded_at else None,
    }


def _invitation_links(token: str) -> tuple[str, str]:
    return INVITATION_APP_URL.format(token=token), f"{INVITATION_WEB_BASE_URL.rstrip('/')}/{token}"


async def send_invitation_email(recipient: str, organization_name: str, token: str, message: Optional[str]) -> None:
    app_link, web_link = _invitation_links(token)
    personal = f"\nWiadomość od organizacji:\n{message}\n" if message else ""
    text_body = f"""Cześć!

{organization_name} zaprasza Cię do współpracy w aplikacji Group Admin.
{personal}
Otwórz zaproszenie w aplikacji: {app_link}
Jeśli link nie działa, użyj tego adresu: {web_link}

Nie masz jeszcze konta? Zarejestruj się w aplikacji Group Admin na ten adres e-mail,
a zaproszenie pojawi się automatycznie. Zaproszenie wygasa po {INVITATION_TTL_DAYS} dniach.

Pozdrawiamy,
Zespół Group Admin
"""
    try:
        await send_email(
            subject=f"Zaproszenie do organizacji {organization_name}",
            recipient=recipient,
            text_body=text_body,
            html_template="general_notification.html",
            context={"subject": f"Zaproszenie do organizacji {organization_name}", "message": text_body},
        )
    except Exception:
        # Zaproszenie pozostaje ważne i widoczne w aplikacji po e-mailu konta.
        logger.exception("Nie udało się wysłać zaproszenia do %s", recipient)


def _organization_or_404(db: Session, organization_id: int) -> Organization:
    organization = db.query(Organization).filter(Organization.id == organization_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    return organization


def _is_active_member(db: Session, organization_id: int, user_id: int) -> bool:
    return (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == organization_id,
            OrganizationMember.user_id == user_id,
            OrganizationMember.is_active.is_(True),
        )
        .first()
        is not None
    )


@admin_router.post("/organizations/{organization_id}/invitations", response_model=AdminInvitationOut, status_code=201)
def create_invitation(
    organization_id: int,
    data: InvitationCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    organization = _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id, INVITING_ROLES)

    invited_user = None
    if data.performer_user_id is not None:
        invited_user = db.query(User).filter(User.id == data.performer_user_id).first()
        if not invited_user:
            raise HTTPException(status_code=404, detail="Nie znaleziono wykonawcy")
    known_user = invited_user or (
        db.query(User).filter(func.lower(User.email) == data.email).first() if data.email else None
    )
    if known_user and _is_active_member(db, organization_id, known_user.id):
        raise HTTPException(status_code=409, detail="Ta osoba już należy do organizacji")

    identity = []
    if invited_user:
        identity.append(OrganizationInvitation.user_id == invited_user.id)
    if data.email:
        identity.append(OrganizationInvitation.email == data.email)
    pending = (
        db.query(OrganizationInvitation)
        .filter(
            OrganizationInvitation.organization_id == organization_id,
            OrganizationInvitation.status == "pending",
            or_(*identity),
        )
        .all()
    )
    if any(not _refresh_expiry(row) for row in pending):
        db.commit()
        raise HTTPException(status_code=409, detail="Ta osoba ma już aktywne zaproszenie")

    token = secrets.token_urlsafe(32)
    row = OrganizationInvitation(
        organization_id=organization_id,
        email=data.email,
        user_id=invited_user.id if invited_user else None,
        token_hash=_hash_token(token),
        role=data.role,
        status="pending",
        message=data.message,
        invited_by_admin_id=admin.id,
        expires_at=_now() + timedelta(days=INVITATION_TTL_DAYS),
    )
    db.add(row)
    db.flush()
    if known_user:
        app_link, _ = _invitation_links(token)
        _create_notification(
            db,
            known_user.id,
            "organization_invitation",
            "Zaproszenie do organizacji",
            f"{organization.name} zaprasza Cię do współpracy.",
            app_link,
        )
    _audit(
        db,
        "invitation.created",
        "organization_invitation",
        row.id,
        organization_id,
        admin.id,
        payload={"email": data.email, "user_id": row.user_id, "role": data.role},
    )
    db.commit()
    db.refresh(row)

    recipient = data.email or (invited_user.email if invited_user else None)
    if recipient:
        background_tasks.add_task(send_invitation_email, recipient, organization.name, token, data.message)
    return _admin_invitation_out(db, row)


@admin_router.get("/organizations/{organization_id}/invitations", response_model=list[AdminInvitationOut])
def list_invitations(
    organization_id: int,
    status: Optional[str] = Query(default=None, pattern="^(pending|accepted|declined|revoked|expired)$"),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id, INVITING_ROLES)
    rows = (
        db.query(OrganizationInvitation)
        .options(joinedload(OrganizationInvitation.organization), joinedload(OrganizationInvitation.user))
        .filter(OrganizationInvitation.organization_id == organization_id)
        .order_by(OrganizationInvitation.created_at.desc(), OrganizationInvitation.id.desc())
        .all()
    )
    if any([_refresh_expiry(row) for row in rows]):
        db.commit()
    if status:
        rows = [row for row in rows if row.status == status]
    return [_admin_invitation_out(db, row) for row in rows]


@admin_router.post("/organizations/{organization_id}/invitations/{invitation_id}/revoke", response_model=AdminInvitationOut)
def revoke_invitation(
    organization_id: int,
    invitation_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id, INVITING_ROLES)
    row = (
        db.query(OrganizationInvitation)
        .filter(OrganizationInvitation.id == invitation_id, OrganizationInvitation.organization_id == organization_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zaproszenia")
    if _refresh_expiry(row):
        db.commit()
    if row.status != "pending":
        raise HTTPException(status_code=409, detail="Można unieważnić tylko oczekujące zaproszenie")
    row.status = "revoked"
    row.responded_at = _now()
    _audit(db, "invitation.revoked", "organization_invitation", row.id, organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return _admin_invitation_out(db, row)


def _user_invitation_query(db: Session, user):
    email = (user.email or "").strip().lower()
    return (
        db.query(OrganizationInvitation)
        .options(joinedload(OrganizationInvitation.organization))
        .filter(
            or_(
                OrganizationInvitation.user_id == user.id,
                (OrganizationInvitation.user_id.is_(None)) & (OrganizationInvitation.email == email),
            )
        )
    )


def _ensure_respondable(db: Session, row: OrganizationInvitation) -> None:
    if _refresh_expiry(row):
        db.commit()
    if row.status == "expired":
        raise HTTPException(status_code=410, detail="Zaproszenie wygasło")
    if row.status != "pending":
        raise HTTPException(status_code=409, detail="Zaproszenie nie jest już aktywne")


@user_router.get("/invitations", response_model=list[InvitationOut])
def list_my_invitations(db: Session = Depends(get_db), user=Depends(get_current_user)):
    rows = (
        _user_invitation_query(db, user)
        .filter(OrganizationInvitation.status == "pending")
        .order_by(OrganizationInvitation.created_at.desc(), OrganizationInvitation.id.desc())
        .all()
    )
    if any([_refresh_expiry(row) for row in rows]):
        db.commit()
    return [_invitation_out(row) for row in rows if row.status == "pending"]


@user_router.post("/invitations/redeem", response_model=InvitationOut)
def redeem_invitation(data: InvitationRedeem, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = None
    if 16 <= len(data.token.strip()) <= 200:
        row = (
            db.query(OrganizationInvitation)
            .options(joinedload(OrganizationInvitation.organization))
            .filter(OrganizationInvitation.token_hash == _hash_token(data.token))
            .first()
        )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zaproszenia")
    if row.user_id is not None and row.user_id != user.id:
        raise HTTPException(status_code=409, detail="Zaproszenie zostało już przypisane do innego konta")
    if row.status == "accepted" and row.user_id == user.id:
        return _invitation_out(row)
    _ensure_respondable(db, row)
    if row.user_id is None:
        row.user_id = user.id
        _audit(db, "invitation.redeemed", "organization_invitation", row.id, row.organization_id, user_id=user.id)
        db.commit()
        db.refresh(row)
    return _invitation_out(row)


def _my_invitation_or_404(db: Session, user, invitation_id: int) -> OrganizationInvitation:
    row = _user_invitation_query(db, user).filter(OrganizationInvitation.id == invitation_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zaproszenia")
    return row


@user_router.post("/invitations/{invitation_id}/accept", response_model=InvitationOut)
def accept_invitation(invitation_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = _my_invitation_or_404(db, user, invitation_id)
    if row.status == "accepted":
        return _invitation_out(row)
    _ensure_respondable(db, row)

    member = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.organization_id == row.organization_id, OrganizationMember.user_id == user.id)
        .first()
    )
    if member is None:
        db.add(OrganizationMember(organization_id=row.organization_id, user_id=user.id, role=row.role))
    elif not member.is_active:
        member.is_active = True
        member.role = row.role
    row.user_id = user.id
    row.status = "accepted"
    row.responded_at = _now()
    _audit(db, "invitation.accepted", "organization_invitation", row.id, row.organization_id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return _invitation_out(row)


@user_router.post("/invitations/{invitation_id}/decline", response_model=InvitationOut)
def decline_invitation(invitation_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = _my_invitation_or_404(db, user, invitation_id)
    _ensure_respondable(db, row)
    row.user_id = user.id
    row.status = "declined"
    row.responded_at = _now()
    _audit(db, "invitation.declined", "organization_invitation", row.id, row.organization_id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return _invitation_out(row)


def public_invitation_rate_limit(request: Request, response: Response):
    """Limit per IP klienta końcowego (strona Landing proxuje zapytanie z serwera Next.js)."""
    if rate_limit_utils.DISABLE_RATE_LIMIT:
        return
    from services.public_signup.logic import client_ip

    limiter = rate_limit_utils._get_limiter(RATE_LIMIT_PUBLIC_INVITATION_PER_MIN, 60)
    remaining, reset_epoch = limiter.hit(f"public_invitation:{client_ip(request)}")
    response.headers.setdefault("X-RateLimit-Limit", str(RATE_LIMIT_PUBLIC_INVITATION_PER_MIN))
    response.headers.setdefault("X-RateLimit-Remaining", str(max(0, remaining)))
    response.headers.setdefault("X-RateLimit-Reset", str(reset_epoch))


@public_router.get(
    "/invitations/{token}",
    response_model=PublicInvitationOut,
    dependencies=[Depends(public_invitation_rate_limit)],
)
def public_invitation_preview(token: str, response: Response, db: Session = Depends(get_db)):
    """Kontrakt F: podgląd zaproszenia dla strony /zaproszenie/[token], bez danych zapraszanego."""
    response.headers["Cache-Control"] = "no-store"
    row = None
    if 16 <= len(token) <= 200:
        row = (
            db.query(OrganizationInvitation)
            .options(joinedload(OrganizationInvitation.organization))
            .filter(OrganizationInvitation.token_hash == _hash_token(token))
            .first()
        )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zaproszenia")
    if _refresh_expiry(row):
        db.commit()
    return {
        "organization": {"name": row.organization.name, "city": row.organization.city},
        "role": row.role,
        "status": row.status,
        "message": row.message,
        "expires_at": _aware(row.expires_at),
    }
