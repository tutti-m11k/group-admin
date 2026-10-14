"""Zgłoszenia do supportu platformy z panelu organizacji (backoffice: services/platform)."""

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models.workforce import Organization, SupportMessage, SupportTicket
from utils.security import get_current_admin

from .router import _audit, _now, _require_org_access
from .schemas import SupportMessageCreate, SupportTicketCreate, SupportTicketDetailOut, SupportTicketOut


admin_router = APIRouter()

# Backoffice zapisuje MERCHANT/SUPERADMIN, seed demo customer/agent. Organizacja widzi tylko te
# typy; każdy inny (np. przyszłe notatki wewnętrzne supportu) pozostaje ukryty.
ORGANIZATION_SENDERS = {"MERCHANT", "customer"}
SUPPORT_SENDERS = {"SUPERADMIN", "agent"}
VISIBLE_SENDERS = ORGANIZATION_SENDERS | SUPPORT_SENDERS


def _aware(value: Optional[datetime]) -> Optional[datetime]:
    return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


def _visible_messages(row: SupportTicket) -> list[SupportMessage]:
    return sorted(
        (item for item in row.messages if item.sender_type in VISIBLE_SENDERS),
        key=lambda item: (_aware(item.created_at), item.id),
    )


def _ticket_out(row: SupportTicket) -> dict:
    messages = _visible_messages(row)
    last = messages[-1] if messages else None
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "subject": row.subject,
        "category": row.category,
        "priority": row.priority,
        "status": row.status,
        "created_at": _aware(row.created_at),
        "updated_at": _aware(row.updated_at),
        "message_count": len(messages),
        "last_message_at": _aware(last.created_at) if last else None,
        # Ostatnie słowo należy do supportu, a zgłoszenie nie jest zamknięte: czeka na organizację.
        "awaiting_organization": bool(last and last.sender_type in SUPPORT_SENDERS and row.status in {"OPEN", "IN_PROGRESS"}),
    }


def _message_out(item: SupportMessage) -> dict:
    from_support = item.sender_type in SUPPORT_SENDERS
    return {
        "id": item.id,
        "author": "support" if from_support else "organization",
        "sender_name": item.sender_name or ("Wsparcie Group Admin" if from_support else None),
        "message": item.message,
        "created_at": _aware(item.created_at),
    }


def _organization_ticket(db: Session, organization_id: int, ticket_id: int) -> SupportTicket:
    row = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.id == ticket_id, SupportTicket.organization_id == organization_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono zgłoszenia")
    return row


def _require_organization(db: Session, admin, organization_id: int) -> None:
    if not db.query(Organization.id).filter(Organization.id == organization_id).first():
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    _require_org_access(db, admin, organization_id)


@admin_router.post("/organizations/{organization_id}/support-tickets", response_model=SupportTicketDetailOut, status_code=201)
def create_support_ticket(
    organization_id: int,
    data: SupportTicketCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _require_organization(db, admin, organization_id)
    row = SupportTicket(organization_id=organization_id, subject=data.subject, category=data.category, priority="MEDIUM", status="OPEN")
    db.add(row)
    db.flush()
    db.add(
        SupportMessage(
            ticket_id=row.id,
            sender_type="MERCHANT",
            sender_admin_id=admin.id,
            sender_name=admin.name or admin.email,
            message=data.message,
        )
    )
    _audit(db, "support_ticket.created", "support_ticket", row.id, organization_id, admin.id, payload={"subject": data.subject, "category": data.category})
    db.commit()
    return get_support_ticket(organization_id, row.id, db, admin)


@admin_router.get("/organizations/{organization_id}/support-tickets", response_model=list[SupportTicketOut])
def list_support_tickets(
    organization_id: int,
    status: Optional[str] = Query(default=None, pattern="^(OPEN|IN_PROGRESS|RESOLVED|CLOSED)$"),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _require_organization(db, admin, organization_id)
    query = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.organization_id == organization_id)
    )
    if status:
        query = query.filter(SupportTicket.status == status)
    return [_ticket_out(row) for row in query.order_by(SupportTicket.updated_at.desc(), SupportTicket.id.desc()).all()]


@admin_router.get("/organizations/{organization_id}/support-tickets/{ticket_id}", response_model=SupportTicketDetailOut)
def get_support_ticket(organization_id: int, ticket_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _require_organization(db, admin, organization_id)
    row = _organization_ticket(db, organization_id, ticket_id)
    return {**_ticket_out(row), "messages": [_message_out(item) for item in _visible_messages(row)]}


@admin_router.post("/organizations/{organization_id}/support-tickets/{ticket_id}/messages", response_model=SupportTicketDetailOut, status_code=201)
def reply_support_ticket(
    organization_id: int,
    ticket_id: int,
    data: SupportMessageCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _require_organization(db, admin, organization_id)
    row = _organization_ticket(db, organization_id, ticket_id)
    if row.status == "CLOSED":
        raise HTTPException(status_code=409, detail="Zgłoszenie jest zamknięte. Utwórz nowe zgłoszenie.")
    db.add(
        SupportMessage(
            ticket_id=row.id,
            sender_type="MERCHANT",
            sender_admin_id=admin.id,
            sender_name=admin.name or admin.email,
            message=data.message,
        )
    )
    if row.status == "RESOLVED":
        # Odpowiedź organizacji na rozwiązane zgłoszenie wraca do kolejki supportu.
        row.status = "OPEN"
    row.updated_at = _now()
    _audit(db, "support_ticket.replied", "support_ticket", row.id, organization_id, admin.id)
    db.commit()
    db.expire_all()
    return get_support_ticket(organization_id, row.id, db, admin)
