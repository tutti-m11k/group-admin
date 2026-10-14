from __future__ import annotations

import ipaddress
import json
import os
import re
import unicodedata
from datetime import datetime, timedelta, timezone

from fastapi import BackgroundTasks, HTTPException, Request
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from models import Admin, Organization, OrganizationMember, WorkforceAuditLog
from utils.helpers import normalize_email
from utils.logger import logger
from utils.mailer import send_general_notification_email
from utils.security import hash_admin_password

from .schemas import OrganizationSignupRequest, OrganizationSignupResponse


TRIAL_DAYS = 14
SIGNUP_SOURCE = "landing"
SLUG_MAX_LENGTH = 100
EMAIL_TAKEN_DETAIL = "Konto z tym adresem e-mail już istnieje. Zaloguj się do panelu albo użyj opcji resetu hasła."

# "ł" nie rozkłada się w NFKD, więc transliterujemy je ręcznie.
_TRANSLITERATION = str.maketrans({"ł": "l", "Ł": "L", "ß": "ss", "æ": "ae", "ø": "o", "đ": "d"})


def _now() -> datetime:
    return datetime.now(timezone.utc)


def panel_url() -> str:
    return os.environ.get("ADMIN_PANEL_URL", "http://localhost:3000").rstrip("/")


def slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value.translate(_TRANSLITERATION))
    ascii_only = normalized.encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_only).strip("-")
    slug = slug[:SLUG_MAX_LENGTH].strip("-")
    return slug or "organizacja"


def unique_slug(db: Session, name: str) -> str:
    base = slugify(name)
    taken = {
        row[0]
        for row in db.query(Organization.slug)
        .filter((Organization.slug == base) | (Organization.slug.like(f"{base}-%")))
        .all()
    }
    if base not in taken:
        return base
    suffix = 2
    while f"{base}-{suffix}" in taken:
        suffix += 1
    return f"{base}-{suffix}"


def client_ip(request: Request) -> str:
    """IP klienta końcowego.

    Formularz landingu woła backend z serwera Next.js, więc bezpośrednim klientem jest
    serwer landingu. ``X-Forwarded-For`` ufamy tylko, gdy połączenie przychodzi z adresu
    prywatnego/loopback (proxy w tej samej sieci), w przeciwnym razie łatwo go podrobić.
    """
    peer = request.client.host if request.client else "unknown"
    forwarded = request.headers.get("x-forwarded-for")
    if not forwarded:
        return peer
    try:
        trusted_peer = ipaddress.ip_address(peer).is_private
    except ValueError:
        trusted_peer = peer in {"testclient", "localhost"}
    if not trusted_peer:
        return peer
    return forwarded.split(",")[0].strip() or peer


def _welcome_message(data: OrganizationSignupRequest, trial_ends_at: datetime, url: str) -> str:
    return (
        f"Dzień dobry {data.contact_name},\n\n"
        f"konto organizacji „{data.organization_name}” w Group Admin jest gotowe. "
        f"Okres próbny trwa {TRIAL_DAYS} dni, do {trial_ends_at:%d.%m.%Y}.\n\n"
        f"Zaloguj się do panelu organizacji: {url}\n"
        f"Login: {normalize_email(data.email)}\n\n"
        "Jeśli konto zostało założone bez Twojej wiedzy, odpowiedz na tę wiadomość.\n\n"
        "Pozdrawiamy,\nZespół Group Admin"
    )


async def _send_welcome_email(recipient: str, subject: str, message: str) -> None:
    if not os.environ.get("SMTP_HOST"):
        logger.info("SMTP not configured, skipping signup welcome e-mail to %s", recipient)
        return
    try:
        await send_general_notification_email(recipient, subject, message)
    except Exception:
        # Rejestracja jest już zapisana; brak maila nie może jej cofnąć.
        logger.exception("Failed to send signup welcome e-mail to %s", recipient)


def signup_organization(
    data: OrganizationSignupRequest,
    request: Request,
    db: Session,
    background_tasks: BackgroundTasks,
) -> OrganizationSignupResponse:
    trial_ends_at = _now() + timedelta(days=TRIAL_DAYS)
    email = normalize_email(data.email)
    url = panel_url()

    if data.website:
        # Honeypot: udajemy sukces, żeby bot nie dostał sygnału, ale niczego nie zapisujemy.
        logger.warning("Organization signup honeypot triggered from %s", client_ip(request))
        return OrganizationSignupResponse(
            status="TRIAL",
            organization_name=data.organization_name,
            trial_ends_at=trial_ends_at,
            panel_url=url,
            login_email=email,
        )

    if db.query(Admin.id).filter(Admin.email.ilike(email)).first():
        raise HTTPException(status_code=409, detail=EMAIL_TAKEN_DETAIL)

    # Dwie próby: równoległa rejestracja o tej samej nazwie może zająć slug między odczytem a zapisem.
    for attempt in range(2):
        organization = Organization(
            name=data.organization_name,
            slug=unique_slug(db, data.organization_name),
            status="trial",  # API backoffice zwraca status wielkimi literami: TRIAL
            trial_ends_at=trial_ends_at,
            signup_source=SIGNUP_SOURCE,
            contact_name=data.contact_name,
            contact_email=email,
            contact_phone=data.phone,
            city=data.city,
        )
        admin = Admin(
            email=email,
            hashed_password=hash_admin_password(data.password),
            name=data.contact_name,
            city=data.city,
            role="worker",
        )
        db.add_all([organization, admin])
        try:
            db.flush()
            db.add(OrganizationMember(organization_id=organization.id, admin_id=admin.id, role="owner"))
            db.add(
                WorkforceAuditLog(
                    organization_id=organization.id,
                    admin_id=admin.id,
                    action="organization.signup",
                    entity_type="organization",
                    entity_id=str(organization.id),
                    payload_json=json.dumps(
                        {
                            "source": SIGNUP_SOURCE,
                            "slug": organization.slug,
                            "accepted_terms_version": data.accepted_terms_version,
                            "trial_ends_at": trial_ends_at,
                            "ip": client_ip(request),
                            "user_agent": request.headers.get("user-agent"),
                        },
                        ensure_ascii=False,
                        default=str,
                    ),
                )
            )
            db.commit()
            break
        except IntegrityError:
            db.rollback()
            if db.query(Admin.id).filter(Admin.email.ilike(email)).first():
                raise HTTPException(status_code=409, detail=EMAIL_TAKEN_DETAIL)
            if attempt == 1:
                logger.exception("Organization signup failed for %s", email)
                raise HTTPException(status_code=409, detail="Nie udało się utworzyć organizacji, spróbuj ponownie")

    logger.info("Organization signed up from landing: %s (%s)", organization.slug, email)
    background_tasks.add_task(
        _send_welcome_email,
        email,
        "Witamy w Group Admin – konto organizacji gotowe",
        _welcome_message(data, trial_ends_at, url),
    )
    return OrganizationSignupResponse(
        status="TRIAL",
        organization_name=organization.name,
        trial_ends_at=trial_ends_at,
        panel_url=url,
        login_email=email,
    )
