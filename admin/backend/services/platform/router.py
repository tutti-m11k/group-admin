import json
import os
import secrets
import time
from datetime import datetime, time as day_time, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile, status
from sqlalchemy import func, or_, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import Admin, Engagement, Notification, NotificationDelivery, Organization, WorkforceAuditLog
from models.workforce import (
    OrganizationContract,
    OrganizationPaymentSchedule,
    PlatformAnnouncement,
    SupportMessage,
    SupportTicket,
)
from utils.helpers import normalize_email
from utils.payment_schedule import days_overdue, effective_status
from utils.object_storage import ObjectNotFoundError, ObjectStorage, private_download_response
from utils.security import get_current_admin, hash_admin_password, verify_admin_password
from utils.token_blacklist import blacklist_token

from . import payment_schedule
from .auth import ROLE_FROM_API, ROLE_TO_API, end_session, is_platform_admin, require_platform_admin, rotate_session, start_session
from .schemas import (
    AnnouncementCreate,
    AnnouncementUpdate,
    PaymentCreate,
    PaymentScheduleGenerate,
    PaymentUpdate,
    PlatformLogin,
    LogoutRequest,
    RefreshRequest,
    TeamInvite,
    TeamRoleUpdate,
    TenantCreate,
    TenantUpdate,
    TicketAssign,
    TicketCreate,
    TicketReply,
    TicketStatusUpdate,
)


auth_router = APIRouter(prefix="/api/auth", tags=["Platform Auth"])
router = APIRouter(prefix="/api/backoffice", tags=["Platform Backoffice"], dependencies=[Depends(require_platform_admin)])
UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads" / "organization-contracts"


def _now():
    return datetime.now(timezone.utc)


def _require_roles(admin: Admin, *roles: str):
    if admin.role not in roles:
        raise HTTPException(status_code=403, detail="Brak uprawnień do tej operacji")


def _audit(db: Session, admin: Admin, action: str, organization_id=None, details=None):
    db.add(
        WorkforceAuditLog(
            admin_id=admin.id,
            organization_id=organization_id,
            action=action,
            entity_type="platform",
            payload_json=json.dumps(details, ensure_ascii=False, default=str) if details else None,
        )
    )


def _push_counts(db: Session) -> dict[str, int]:
    counts = {"queued": 0, "retry": 0, "failed": 0, "skipped": 0, "sent": 0}
    rows = (
        db.query(NotificationDelivery.status, func.count(NotificationDelivery.id))
        .filter(NotificationDelivery.channel == "push")
        .group_by(NotificationDelivery.status)
        .all()
    )
    for delivery_status, count in rows:
        counts[delivery_status] = count
    return counts


def _delivery_out(row: NotificationDelivery, notification: Notification) -> dict:
    return {
        "id": row.id,
        "notification_id": notification.id,
        "user_id": notification.user_id,
        "title": notification.title,
        "body": notification.body,
        "kind": notification.kind,
        "status": row.status,
        "attempt_count": row.attempt_count,
        "error": row.error,
        "last_attempt_at": row.last_attempt_at,
        "next_attempt_at": row.next_attempt_at,
        "sent_at": row.sent_at,
        "created_at": notification.created_at,
    }


def _reset_delivery(row: NotificationDelivery) -> None:
    row.status = "queued"
    row.attempt_count = 0
    row.error = None
    row.next_attempt_at = None
    row.sent_at = None


@auth_router.post("/login")
def login(data: PlatformLogin, db: Session = Depends(get_db)):
    admin = db.query(Admin).filter(Admin.email == normalize_email(data.email)).first()
    if not admin or not verify_admin_password(data.password, admin.hashed_password):
        raise HTTPException(status_code=401, detail="Błędny e-mail lub hasło")
    if not is_platform_admin(admin):
        raise HTTPException(status_code=403, detail="Konto nie ma dostępu do backoffice")
    admin.last_login_at = _now()
    tokens = start_session(db, admin)
    db.commit()
    return tokens


@auth_router.post("/refresh")
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    tokens = rotate_session(db, data.refresh_token)
    db.commit()
    return tokens


@auth_router.post("/logout", status_code=204)
def logout(request: Request, data: LogoutRequest | None = None, db: Session = Depends(get_db)):
    authorization = request.headers.get("authorization", "")
    access_token = authorization[7:] if authorization.lower().startswith("bearer ") else None
    end_session(db, refresh_token=data.refresh_token if data else None, access_token=access_token)
    if access_token:
        blacklist_token(access_token)
    db.commit()


def _contract_out(row: OrganizationContract):
    return {
        "id": str(row.id),
        "tenant_id": str(row.organization_id),
        "file_key": row.file_key,
        "file_url": f"/api/backoffice/tenants/{row.organization_id}/contracts/{row.id}",
        "filename": row.filename,
        "uploaded_by_user_id": row.uploaded_by_admin_id,
        "uploaded_at": row.uploaded_at,
    }


def _contract_key(tenant_id: int, file_key: str) -> str:
    if "/" in file_key:
        return file_key
    return f"organization-contracts/{tenant_id}/{file_key}"


def _tenant_out(db: Session, row: Organization, include_contracts=False):
    result = {
        "id": str(row.id),
        "name": row.name,
        "domain": row.domain or row.slug,
        "infra_name": row.infra_name or row.slug,
        "contact_name": row.contact_name,
        "contact_email": row.contact_email,
        "contact_phone": row.contact_phone,
        "notes": row.notes,
        "status": row.status.upper(),
        "monthly_fee_pln": row.monthly_fee_pln,
        "ai_credit_margin_pct": row.service_margin_pct,
        "rate_notes": row.rate_notes,
        "legal_name": row.legal_name,
        "tax_id": row.tax_id,
        "address_line": row.address_line,
        "postal_code": row.postal_code,
        "city": row.city,
        "trial_ends_at": row.trial_ends_at,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }
    if include_contracts:
        contracts = db.query(OrganizationContract).filter_by(organization_id=row.id).order_by(OrganizationContract.uploaded_at.desc()).all()
        result["contracts"] = [_contract_out(contract) for contract in contracts]
    return result


@router.get("/dashboard/stats")
def dashboard_stats(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    accepted_value = db.query(func.coalesce(func.sum(Engagement.fee), 0)).filter(Engagement.status == "accepted").scalar() or 0
    push = _push_counts(db)
    return {
        "global_gmv_pln": float(accepted_value),
        "total_merchants": db.query(Organization).count(),
        "active_merchants": db.query(Organization).filter(Organization.status == "active").count(),
        "total_ai_credits_used": db.query(Engagement).filter(Engagement.status == "accepted").count(),
        "total_ai_cost_pln": float(accepted_value),
        "pending_topup_requests": db.query(Engagement).filter(Engagement.status == "sent").count(),
        "open_tickets": db.query(SupportTicket).filter(SupportTicket.status.in_(["OPEN", "IN_PROGRESS"])).count(),
        "queued_push_deliveries": push["queued"] + push["retry"],
        "failed_push_deliveries": push["failed"],
        "system_status": "DEGRADED" if push["failed"] else "OPERATIONAL",
    }


@router.get("/dashboard/health")
def dashboard_health(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    started = time.perf_counter()
    db.execute(text("SELECT 1"))
    latency = round((time.perf_counter() - started) * 1000)
    push = _push_counts(db)
    push_configured = bool(os.getenv("FIREBASE_CREDENTIALS_PATH"))
    push_status = "DEGRADED" if push["failed"] else ("OPERATIONAL" if push_configured else "NOT_MONITORED")
    return [
        {"service": "database", "status": "OPERATIONAL", "latency_ms": latency, "checked_at": _now()},
        {"service": "api", "status": "OPERATIONAL", "latency_ms": 0, "checked_at": _now()},
        {
            "service": "push",
            "status": push_status,
            "configured": push_configured,
            "queued": push["queued"] + push["retry"],
            "failed": push["failed"],
            "skipped": push["skipped"],
            "checked_at": _now(),
        },
    ]


@router.get("/notifications/deliveries")
def list_notification_deliveries(
    delivery_status: str = Query(default="failed", alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: Admin = Depends(get_current_admin),
):
    _require_roles(admin, "superadmin", "support_agent")
    allowed = {"queued", "retry", "failed", "skipped", "sent"}
    if delivery_status not in allowed:
        raise HTTPException(status_code=422, detail="Nieprawidłowy status wysyłki")
    rows = (
        db.query(NotificationDelivery, Notification)
        .join(Notification, Notification.id == NotificationDelivery.notification_id)
        .filter(NotificationDelivery.channel == "push", NotificationDelivery.status == delivery_status)
        .order_by(NotificationDelivery.id.desc())
        .limit(limit)
        .all()
    )
    return [_delivery_out(delivery, notification) for delivery, notification in rows]


@router.post("/notifications/deliveries/retry-failed")
def retry_failed_notification_deliveries(
    db: Session = Depends(get_db),
    admin: Admin = Depends(get_current_admin),
):
    _require_roles(admin, "superadmin", "support_agent")
    rows = (
        db.query(NotificationDelivery)
        .filter(NotificationDelivery.channel == "push", NotificationDelivery.status == "failed")
        .limit(500)
        .all()
    )
    for row in rows:
        _reset_delivery(row)
    _audit(db, admin, "push.failed_requeued", details={"count": len(rows)})
    db.commit()
    return {"requeued": len(rows)}


@router.post("/notifications/deliveries/{delivery_id}/retry")
def retry_notification_delivery(
    delivery_id: int,
    db: Session = Depends(get_db),
    admin: Admin = Depends(get_current_admin),
):
    _require_roles(admin, "superadmin", "support_agent")
    row = db.query(NotificationDelivery).filter(NotificationDelivery.id == delivery_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono wysyłki")
    if row.channel != "push" or row.status not in {"failed", "skipped"}:
        raise HTTPException(status_code=409, detail="Ponowić można tylko zakończoną niepowodzeniem wysyłkę push")
    previous_status = row.status
    previous_attempts = row.attempt_count
    _reset_delivery(row)
    _audit(
        db,
        admin,
        "push.delivery_requeued",
        details={"delivery_id": row.id, "previous_status": previous_status, "previous_attempts": previous_attempts},
    )
    db.commit()
    return {"id": row.id, "status": row.status}


@router.get("/tenants")
def list_tenants(search: str = "", status_filter: str | None = Query(default=None, alias="status"), db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    query = db.query(Organization)
    if search:
        query = query.filter(or_(Organization.name.ilike(f"%{search}%"), Organization.domain.ilike(f"%{search}%")))
    if status_filter:
        query = query.filter(Organization.status == status_filter.lower())
    return [_tenant_out(db, item) for item in query.order_by(Organization.name).all()]


@router.post("/tenants", status_code=201)
def create_tenant(data: TenantCreate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    slug = data.infra_name.lower().replace("_", "-").replace(" ", "-")
    row = Organization(slug=slug, status="trial", **data.model_dump())
    db.add(row)
    try:
        db.flush()
        _audit(db, admin, "organization.created", row.id, data.model_dump())
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Domena lub identyfikator organizacji już istnieje")
    db.refresh(row)
    return _tenant_out(db, row, True)


def _tenant(db: Session, tenant_id: int):
    row = db.query(Organization).filter(Organization.id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    return row


@router.get("/tenants/credits")
def tenant_balances(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return []


@router.get("/tenants/{tenant_id}")
def get_tenant(tenant_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return _tenant_out(db, _tenant(db, tenant_id), True)


@router.patch("/tenants/{tenant_id}")
def update_tenant(tenant_id: int, data: TenantUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    row = _tenant(db, tenant_id)
    changes = data.model_dump(exclude_unset=True)
    if "status" in changes:
        changes["status"] = changes["status"].lower()
    if "ai_credit_margin_pct" in changes:
        changes["service_margin_pct"] = changes.pop("ai_credit_margin_pct")
    for key, value in changes.items():
        setattr(row, key, value)
    _audit(db, admin, "organization.updated", row.id, changes)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Domena lub identyfikator organizacji już istnieje")
    db.refresh(row)
    return _tenant_out(db, row, True)


@router.post("/tenants/{tenant_id}/contract", status_code=201)
async def upload_contract(tenant_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    _tenant(db, tenant_id)
    filename = Path(file.filename or "").name
    if file.content_type != "application/pdf" or not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Umowa musi być plikiem PDF")
    content = await file.read(10 * 1024 * 1024 + 1)
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Maksymalny rozmiar pliku to 10 MB")
    safe_name = f"{tenant_id}-{secrets.token_hex(12)}.pdf"
    object_key = _contract_key(tenant_id, safe_name)
    storage = ObjectStorage()
    storage.put(object_key, content, "application/pdf")
    row = OrganizationContract(
        organization_id=tenant_id,
        file_key=object_key,
        filename=filename,
        uploaded_by_admin_id=admin.id,
    )
    db.add(row)
    try:
        db.flush()
        _audit(db, admin, "organization.contract_uploaded", tenant_id, {"filename": filename})
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(object_key)
        raise
    db.refresh(row)
    return _contract_out(row)


@router.get("/tenants/{tenant_id}/contracts/{contract_id}")
def download_contract(tenant_id: int, contract_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    row = db.query(OrganizationContract).filter_by(id=contract_id, organization_id=tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono umowy")
    try:
        content = ObjectStorage().get(_contract_key(tenant_id, row.file_key))
    except ObjectNotFoundError:
        legacy_path = UPLOAD_ROOT / Path(row.file_key).name
        if not legacy_path.is_file():
            raise HTTPException(status_code=404, detail="Plik umowy nie istnieje")
        content = legacy_path.read_bytes()
    return private_download_response(content, row.filename, "application/pdf")


def _payment_out(row: OrganizationPaymentSchedule):
    return {"id": str(row.id), "tenant_id": str(row.organization_id), "due_date": row.due_date.date().isoformat(), "amount": row.amount, "currency": row.currency, "status": effective_status(row.status, row.due_date), "days_overdue": days_overdue(row.due_date) if row.status != "PAID" else 0, "note": row.note, "series_id": row.series_id, "paid_at": row.paid_at, "created_at": row.created_at}


@router.get("/tenants/{tenant_id}/payment-schedule")
def list_payments(tenant_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _tenant(db, tenant_id)
    return [_payment_out(row) for row in db.query(OrganizationPaymentSchedule).filter_by(organization_id=tenant_id).order_by(OrganizationPaymentSchedule.due_date).all()]


@router.post("/tenants/{tenant_id}/payment-schedule", status_code=201)
def create_payment(tenant_id: int, data: PaymentCreate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    _tenant(db, tenant_id)
    row = OrganizationPaymentSchedule(organization_id=tenant_id, due_date=datetime.combine(data.due_date, day_time.min, tzinfo=timezone.utc), amount=data.amount, currency=data.currency, note=data.note)
    db.add(row)
    db.flush()
    _audit(db, admin, "organization.payment_created", tenant_id, data.model_dump())
    db.commit()
    db.refresh(row)
    return _payment_out(row)


@router.post("/tenants/{tenant_id}/payment-schedule/generate")
def generate_payment_schedule(tenant_id: int, data: PaymentScheduleGenerate, response: Response, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    result = payment_schedule.generate(db, _tenant(db, tenant_id), data)
    if data.dry_run:
        return result
    _audit(
        db,
        admin,
        "organization.payment_schedule_generated",
        tenant_id,
        {
            "series_id": result["series_id"],
            "frequency": data.frequency,
            "count": result["count"],
            "total": result["total"],
            "currency": result["currency"],
            "first_due_date": result["items"][0]["due_date"],
            "last_due_date": result["items"][-1]["due_date"],
            "replaced_count": result["replaced_count"],
        },
    )
    db.commit()
    response.status_code = status.HTTP_201_CREATED
    return result


@router.delete("/tenants/{tenant_id}/payment-schedule/series/{series_id}")
def delete_payment_series(tenant_id: int, series_id: str, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    _tenant(db, tenant_id)
    result = payment_schedule.delete_series(db, tenant_id, series_id)
    _audit(db, admin, "organization.payment_series_deleted", tenant_id, result)
    db.commit()
    return result


@router.patch("/tenants/{tenant_id}/payment-schedule/{entry_id}")
def update_payment(tenant_id: int, entry_id: int, data: PaymentUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "finance")
    row = db.query(OrganizationPaymentSchedule).filter_by(id=entry_id, organization_id=tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono terminu płatności")
    changes = data.model_dump(exclude_unset=True)
    if "due_date" in changes:
        changes["due_date"] = datetime.combine(changes["due_date"], day_time.min, tzinfo=timezone.utc)
    if changes.get("status") == "PAID" and row.status != "PAID":
        changes["paid_at"] = _now()
    elif "status" in changes and changes["status"] != "PAID":
        changes["paid_at"] = None
    for key, value in changes.items():
        setattr(row, key, value)
    _audit(db, admin, "organization.payment_updated", tenant_id, changes)
    db.commit()
    db.refresh(row)
    return _payment_out(row)


def _announcement_out(row: PlatformAnnouncement):
    return {"id": str(row.id), "title": row.title, "content": row.content, "target_tenant_type": row.target_tenant_type, "target_tenant_ids": json.loads(row.target_tenant_ids_json or "[]"), "is_active": row.is_active, "banner_level": row.banner_level, "created_at": row.created_at}


@router.get("/announcements")
def list_announcements(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return [_announcement_out(row) for row in db.query(PlatformAnnouncement).order_by(PlatformAnnouncement.created_at.desc()).all()]


@router.post("/announcements", status_code=201)
def create_announcement(data: AnnouncementCreate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "support_agent")
    values = data.model_dump(exclude={"target_tenant_ids"})
    row = PlatformAnnouncement(**values, target_tenant_ids_json=json.dumps(data.target_tenant_ids), created_by_admin_id=admin.id)
    db.add(row)
    db.flush()
    _audit(db, admin, "announcement.created", details={"id": row.id})
    db.commit()
    db.refresh(row)
    return _announcement_out(row)


@router.patch("/announcements/{announcement_id}")
def update_announcement(announcement_id: int, data: AnnouncementUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "support_agent")
    row = db.query(PlatformAnnouncement).filter_by(id=announcement_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono ogłoszenia")
    changes = data.model_dump(exclude_unset=True)
    if "target_tenant_ids" in changes:
        changes["target_tenant_ids_json"] = json.dumps(changes.pop("target_tenant_ids"))
    for key, value in changes.items():
        setattr(row, key, value)
    _audit(db, admin, "announcement.updated", details={"id": row.id})
    db.commit()
    db.refresh(row)
    return _announcement_out(row)


@router.delete("/announcements/{announcement_id}", status_code=204)
def delete_announcement(announcement_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin", "support_agent")
    row = db.query(PlatformAnnouncement).filter_by(id=announcement_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono ogłoszenia")
    db.delete(row)
    _audit(db, admin, "announcement.deleted", details={"id": announcement_id})
    db.commit()


def _member_out(row: Admin):
    return {"id": str(row.id), "email": row.email, "name": row.name or row.email.split("@")[0], "role": ROLE_TO_API.get(row.role, "SUPPORT_AGENT"), "is_active": row.is_active, "created_at": row.created_at, "last_login_at": row.last_login_at}


@router.get("/team")
def list_team(db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    return [_member_out(row) for row in db.query(Admin).filter(Admin.role.in_(ROLE_TO_API.keys())).order_by(Admin.email).all()]


@router.post("/team", status_code=201)
def invite_team(data: TeamInvite, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    email = normalize_email(data.email)
    if db.query(Admin).filter(Admin.email == email).first():
        raise HTTPException(status_code=409, detail="Konto o tym adresie już istnieje")
    password = secrets.token_urlsafe(9)
    row = Admin(email=email, name=email.split("@")[0], role=ROLE_FROM_API[data.role], hashed_password=hash_admin_password(password))
    db.add(row)
    db.flush()
    _audit(db, admin, "team.invited", details={"admin_id": row.id, "role": data.role})
    db.commit()
    db.refresh(row)
    return {**_member_out(row), "temporary_password": password}


def _team_member(db: Session, member_id: int):
    row = db.query(Admin).filter(Admin.id == member_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono członka zespołu")
    return row


@router.patch("/team/{member_id}/role")
def change_team_role(member_id: int, data: TeamRoleUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    row = _team_member(db, member_id)
    row.role = ROLE_FROM_API[data.role]
    _audit(db, admin, "team.role_changed", details={"admin_id": row.id, "role": data.role})
    db.commit()
    db.refresh(row)
    return _member_out(row)


@router.post("/team/{member_id}/deactivate", status_code=204)
def deactivate_team(member_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    if member_id == admin.id:
        raise HTTPException(status_code=409, detail="Nie możesz dezaktywować własnego konta")
    row = _team_member(db, member_id)
    row.is_active = False
    _audit(db, admin, "team.deactivated", details={"admin_id": row.id})
    db.commit()


@router.post("/team/{member_id}/reset-password")
def reset_team_password(member_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    row = _team_member(db, member_id)
    password = secrets.token_urlsafe(9)
    row.hashed_password = hash_admin_password(password)
    _audit(db, admin, "team.password_reset", details={"admin_id": row.id})
    db.commit()
    return {**_member_out(row), "temporary_password": password}


def _ticket_out(row: SupportTicket):
    return {"id": str(row.id), "tenant_id": str(row.organization_id), "tenant_name": row.organization.name if row.organization else None, "subject": row.subject, "category": row.category, "priority": row.priority, "status": row.status, "assigned_to_user_id": row.assigned_to_admin_id, "assigned_to_name": (row.assigned_to.name or row.assigned_to.email) if row.assigned_to else None, "created_at": row.created_at, "updated_at": row.updated_at, "message_count": len(row.messages)}


def _ticket(db: Session, ticket_id: int):
    row = db.query(SupportTicket).options(joinedload(SupportTicket.organization), joinedload(SupportTicket.assigned_to), joinedload(SupportTicket.messages)).filter_by(id=ticket_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zgłoszenia")
    return row


@router.get("/tickets")
def list_tickets(status_filter: str | None = Query(default=None, alias="status"), priority: str | None = None, assigned_to_user_id: int | None = None, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    query = db.query(SupportTicket).options(joinedload(SupportTicket.organization), joinedload(SupportTicket.assigned_to), joinedload(SupportTicket.messages))
    if status_filter:
        query = query.filter(SupportTicket.status == status_filter)
    if priority:
        query = query.filter(SupportTicket.priority == priority)
    if assigned_to_user_id:
        query = query.filter(SupportTicket.assigned_to_admin_id == assigned_to_user_id)
    return [_ticket_out(row) for row in query.order_by(SupportTicket.updated_at.desc()).all()]


@router.post("/tickets", status_code=201)
def create_ticket(data: TicketCreate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _tenant(db, data.tenant_id)
    row = SupportTicket(organization_id=data.tenant_id, subject=data.subject, category=data.category, priority=data.priority)
    db.add(row)
    db.flush()
    db.add(SupportMessage(ticket_id=row.id, sender_type="MERCHANT", sender_name=admin.name or admin.email, sender_admin_id=admin.id, message=data.message))
    _audit(db, admin, "ticket.created", data.tenant_id, {"ticket_id": row.id})
    db.commit()
    return _ticket_out(_ticket(db, row.id))


@router.get("/tickets/{ticket_id}")
def get_ticket(ticket_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return _ticket_out(_ticket(db, ticket_id))


@router.get("/tickets/{ticket_id}/messages")
def ticket_messages(ticket_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    row = _ticket(db, ticket_id)
    return [{"id": str(item.id), "ticket_id": str(item.ticket_id), "sender_type": item.sender_type, "sender_id": item.sender_admin_id or item.sender_user_id or 0, "sender_name": item.sender_name, "message": item.message, "attachments": json.loads(item.attachments_json or "[]"), "created_at": item.created_at} for item in sorted(row.messages, key=lambda item: item.created_at)]


@router.post("/tickets/{ticket_id}/reply", status_code=201)
def reply_ticket(ticket_id: int, data: TicketReply, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    row = _ticket(db, ticket_id)
    message = SupportMessage(ticket_id=row.id, sender_type="SUPERADMIN", sender_admin_id=admin.id, sender_name=admin.name or admin.email, message=data.message)
    db.add(message)
    row.updated_at = _now()
    if row.status == "OPEN":
        row.status = "IN_PROGRESS"
    _audit(db, admin, "ticket.replied", row.organization_id, {"ticket_id": row.id})
    db.commit()
    db.refresh(message)
    return {"id": str(message.id), "ticket_id": str(message.ticket_id), "sender_type": message.sender_type, "sender_id": admin.id, "sender_name": message.sender_name, "message": message.message, "attachments": [], "created_at": message.created_at}


@router.patch("/tickets/{ticket_id}/status")
def update_ticket_status(ticket_id: int, data: TicketStatusUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    row = _ticket(db, ticket_id)
    row.status = data.status
    if data.priority:
        row.priority = data.priority
    row.updated_at = _now()
    _audit(db, admin, "ticket.status_changed", row.organization_id, data.model_dump())
    db.commit()
    return _ticket_out(_ticket(db, ticket_id))


@router.patch("/tickets/{ticket_id}/assign")
def assign_ticket(ticket_id: int, data: TicketAssign, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    row = _ticket(db, ticket_id)
    assignee = _team_member(db, data.assigned_to_user_id)
    row.assigned_to_admin_id = assignee.id
    row.updated_at = _now()
    _audit(db, admin, "ticket.assigned", row.organization_id, {"ticket_id": row.id, "admin_id": assignee.id})
    db.commit()
    return _ticket_out(_ticket(db, ticket_id))


@router.get("/audit-log")
def audit_log(tenant_id: int | None = None, actor_user_id: int | None = None, page: int = 1, page_size: int = Query(default=50, ge=1, le=200), db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, "superadmin")
    query = db.query(WorkforceAuditLog)
    if tenant_id:
        query = query.filter(WorkforceAuditLog.organization_id == tenant_id)
    if actor_user_id:
        query = query.filter(WorkforceAuditLog.admin_id == actor_user_id)
    total = query.count()
    rows = query.order_by(WorkforceAuditLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    org_ids = {row.organization_id for row in rows if row.organization_id}
    orgs = {row.id: row.name for row in db.query(Organization).filter(Organization.id.in_(org_ids)).all()} if org_ids else {}
    admin_ids = {row.admin_id for row in rows if row.admin_id}
    admins = {row.id: row for row in db.query(Admin).filter(Admin.id.in_(admin_ids)).all()} if admin_ids else {}
    return {"items": [{"id": str(row.id), "actor_user_id": row.admin_id or row.user_id or 0, "actor_name": (admins[row.admin_id].name or admins[row.admin_id].email) if row.admin_id in admins else "Użytkownik", "action": row.action, "tenant_id": str(row.organization_id) if row.organization_id else None, "tenant_name": orgs.get(row.organization_id), "details": row.payload_json, "created_at": row.created_at} for row in rows], "total": total, "page": page, "page_size": page_size}
