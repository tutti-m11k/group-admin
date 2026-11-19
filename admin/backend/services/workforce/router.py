import hashlib
import json
from datetime import datetime, time, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.encoders import jsonable_encoder
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import Event
from models.institution import StaffMember
from models.workforce import (
    AvailabilitySlot,
    Contract,
    DayPlanItem,
    DeviceToken,
    Engagement,
    EventPosition,
    Notification,
    NotificationDelivery,
    Organization,
    OrganizationMember,
    PerformerBillingProfile,
    PerformerConsent,
    PerformerInstrument,
    PerformerProfile,
    ProductionMaterial,
    MaterialAnnotation,
    TourHotel,
    WorkforceAuditLog,
)
from utils.security import get_current_admin, get_current_user
from utils.contract_pdf import generate_contract_pdf
from utils.field_encryption import decrypt_field, encrypt_field

from .notifications import dispatch_queued_pushes
from .schemas import (
    AuditLogOut,
    AvailabilityCreate,
    AvailabilityOut,
    BillingProfileOut,
    BillingProfileUpsert,
    ConsentOut,
    ConsentUpdate,
    ContractAccept,
    ContractGenerate,
    ContractOut,
    DayPlanItemCreate,
    DayPlanItemOut,
    DeviceTokenUpsert,
    EngagementCreate,
    EngagementOut,
    EngagementResponse,
    EventPositionCreate,
    EventPositionOut,
    MaterialAnnotationCreate,
    MaterialAnnotationOut,
    NotificationOut,
    OrganizationCreate,
    OrganizationMemberCreate,
    OrganizationMemberOut,
    OrganizationOut,
    PerDiemCalculationRequest,
    PerDiemCalculationResult,
    PerformerProfileOut,
    PerformerProfileUpsert,
    ProductionMaterialCreate,
    ProductionMaterialOut,
    TourHotelCreate,
    TourHotelOut,
    TourHotelUpdate,
)


admin_router = APIRouter(prefix="/admin/workforce", tags=["Workforce Admin"])
user_router = APIRouter(prefix="/users/workforce", tags=["Workforce Mobile"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _audit(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: object = None,
    organization_id: int | None = None,
    admin_id: int | None = None,
    user_id: int | None = None,
    payload: dict | None = None,
) -> None:
    db.add(
        WorkforceAuditLog(
            organization_id=organization_id,
            admin_id=admin_id,
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            payload_json=json.dumps(payload, ensure_ascii=False, default=str) if payload else None,
        )
    )


def _admin_membership(db: Session, admin_id: int, organization_id: int) -> OrganizationMember | None:
    return (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == organization_id,
            OrganizationMember.admin_id == admin_id,
            OrganizationMember.is_active.is_(True),
        )
        .first()
    )


def _require_org_access(db: Session, admin, organization_id: int, roles: set[str] | None = None) -> None:
    if admin.role == "superadmin":
        return
    member = _admin_membership(db, admin.id, organization_id)
    if not member or (roles and member.role not in roles):
        raise HTTPException(status_code=403, detail="Brak dostępu do tej organizacji")


def _profile_for_user(db: Session, user_id: int, required: bool = True) -> PerformerProfile | None:
    profile = (
        db.query(PerformerProfile)
        .options(joinedload(PerformerProfile.instruments))
        .filter(PerformerProfile.user_id == user_id)
        .first()
    )
    if required and not profile:
        raise HTTPException(status_code=404, detail="Najpierw uzupełnij profil wykonawcy")
    return profile


def _display_name(profile: PerformerProfile) -> str:
    return profile.stage_name or " ".join(filter(None, [profile.first_name, profile.last_name])) or profile.user.email


def _position_out(position: EventPosition) -> dict:
    accepted = sum(1 for row in position.engagements if row.status == "accepted")
    return {
        "id": position.id,
        "event_id": position.event_id,
        "organization_id": position.organization_id,
        "title": position.title,
        "instrument": position.instrument,
        "quantity": position.quantity,
        "fee": position.fee,
        "currency": position.currency,
        "status": position.status,
        "notes": position.notes,
        "created_at": position.created_at,
        "accepted_count": accepted,
    }


def _engagement_out(row: Engagement) -> dict:
    event = row.position.event if row.position else None
    return {
        "id": row.id,
        "event_position_id": row.event_position_id,
        "performer_id": row.performer_id,
        "status": row.status,
        "fee": row.fee,
        "currency": row.currency,
        "response_deadline": row.response_deadline,
        "message": row.message,
        "responded_at": row.responded_at,
        "created_at": row.created_at,
        "event_id": event.id if event else None,
        "event_title": event.title if event else None,
        "event_date": event.event_date.isoformat() if event and event.event_date else None,
        "position_title": row.position.title if row.position else None,
        "instrument": row.position.instrument if row.position else None,
        "performer_name": _display_name(row.performer) if row.performer else None,
        "event_start_time": event.start_time.strftime("%H:%M") if event and event.start_time else None,
        "event_location": event.location if event else None,
        "organization_name": row.position.organization.name if row.position and row.position.organization else None,
        # Wykonawca widzi umowę dopiero po wysłaniu — szkic pozostaje wewnętrzny.
        "contract_id": row.contract.id if row.contract and row.contract.status in ("sent", "accepted") else None,
        "contract_status": row.contract.status if row.contract and row.contract.status in ("sent", "accepted") else None,
    }


def _billing_out(row: PerformerBillingProfile) -> dict:
    return {
        "id": row.id,
        "user_id": row.user_id,
        "settlement_type": row.settlement_type,
        "legal_name": decrypt_field(row.legal_name_encrypted),
        "tax_id": decrypt_field(row.tax_id_encrypted),
        "billing_address": decrypt_field(row.billing_address_encrypted),
        "iban": decrypt_field(row.iban_encrypted),
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _create_notification(db: Session, user_id: int, kind: str, title: str, body: str, link: str | None = None) -> Notification:
    notification = Notification(user_id=user_id, kind=kind, title=title, body=body, link=link)
    db.add(notification)
    db.flush()
    db.add(NotificationDelivery(notification_id=notification.id, channel="push", status="queued"))
    return notification


@admin_router.get("/organizations", response_model=list[OrganizationOut])
def list_organizations(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    query = db.query(Organization).order_by(Organization.name.asc())
    if admin.role != "superadmin":
        query = query.join(OrganizationMember).filter(
            OrganizationMember.admin_id == admin.id,
            OrganizationMember.is_active.is_(True),
        )
    return query.all()


@admin_router.post("/organizations", response_model=OrganizationOut, status_code=status.HTTP_201_CREATED)
def create_organization(data: OrganizationCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization = Organization(**data.model_dump())
    db.add(organization)
    try:
        db.flush()
        db.add(OrganizationMember(organization_id=organization.id, admin_id=admin.id, role="owner"))
        _audit(db, "organization.created", "organization", organization.id, organization.id, admin.id, payload=data.model_dump())
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Organizacja o takim adresie slug już istnieje")
    db.refresh(organization)
    return organization


@admin_router.put("/organizations/{organization_id}", response_model=OrganizationOut)
def update_organization(organization_id: int, data: OrganizationCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization = db.query(Organization).filter(Organization.id == organization_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    _require_org_access(db, admin, organization_id, {"owner", "manager"})
    # Pola pominięte w żądaniu zostają bez zmian (starsze formularze nie znają danych do umów).
    changes = data.model_dump(exclude_unset=True)
    if admin.role != "superadmin":
        # Status (trial/active/...) zmienia tylko platforma, nie sama organizacja.
        changes.pop("status", None)
    for key, value in changes.items():
        setattr(organization, key, value)
    _audit(db, "organization.updated", "organization", organization.id, organization.id, admin.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Organizacja o takim adresie slug już istnieje")
    db.refresh(organization)
    return organization


@admin_router.get("/organizations/{organization_id}/members", response_model=list[OrganizationMemberOut])
def list_members(organization_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _require_org_access(db, admin, organization_id)
    return db.query(OrganizationMember).filter(OrganizationMember.organization_id == organization_id).all()


@admin_router.post("/organizations/{organization_id}/members", response_model=OrganizationMemberOut, status_code=201)
def add_member(organization_id: int, data: OrganizationMemberCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _require_org_access(db, admin, organization_id, {"owner", "manager"})
    member = OrganizationMember(organization_id=organization_id, **data.model_dump())
    db.add(member)
    try:
        db.flush()
        _audit(db, "organization.member_added", "organization_member", member.id, organization_id, admin.id, payload=data.model_dump())
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ta osoba już należy do organizacji lub nie istnieje")
    db.refresh(member)
    return member


@admin_router.get("/performers", response_model=list[PerformerProfileOut])
def search_performers(
    instrument: Optional[str] = None,
    city: Optional[str] = None,
    performer_type: Optional[str] = None,
    max_rate: Optional[float] = Query(default=None, ge=0),
    available_from: Optional[datetime] = None,
    available_to: Optional[datetime] = None,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    query = db.query(PerformerProfile).options(joinedload(PerformerProfile.instruments)).filter(
        PerformerProfile.visibility.in_(["public", "organizations"])
    )
    if instrument:
        query = query.join(PerformerInstrument).filter(PerformerInstrument.name.ilike(instrument.strip()))
    if city:
        query = query.filter(PerformerProfile.city.ilike(f"%{city.strip()}%"))
    if performer_type:
        query = query.filter(PerformerProfile.performer_type == performer_type)
    if max_rate is not None:
        query = query.filter((PerformerProfile.min_rate.is_(None)) | (PerformerProfile.min_rate <= max_rate))
    profiles = query.order_by(PerformerProfile.stage_name.asc(), PerformerProfile.last_name.asc()).all()
    if available_from or available_to:
        if not (available_from and available_to) or available_to <= available_from:
            raise HTTPException(status_code=422, detail="Podaj prawidłowy przedział available_from/available_to")
        profile_ids = {
            row.profile_id
            for row in db.query(AvailabilitySlot)
            .filter(
                AvailabilitySlot.profile_id.in_([p.id for p in profiles]),
                AvailabilitySlot.status == "available",
                AvailabilitySlot.starts_at <= available_from,
                AvailabilitySlot.ends_at >= available_to,
            )
            .all()
        }
        blocked_ids = {
            row.profile_id
            for row in db.query(AvailabilitySlot)
            .filter(
                AvailabilitySlot.profile_id.in_(profile_ids or [-1]),
                AvailabilitySlot.status == "unavailable",
                AvailabilitySlot.starts_at < available_to,
                AvailabilitySlot.ends_at > available_from,
            )
            .all()
        }
        profiles = [p for p in profiles if p.id in profile_ids and p.id not in blocked_ids]
    return profiles


@admin_router.get("/performers/{profile_id}", response_model=PerformerProfileOut)
def get_performer(profile_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    profile = db.query(PerformerProfile).options(joinedload(PerformerProfile.instruments)).filter(PerformerProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Nie znaleziono wykonawcy")
    return profile


@admin_router.get("/engagements/{engagement_id}/billing-profile", response_model=BillingProfileOut)
def get_engagement_billing_profile(engagement_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    engagement = (
        db.query(Engagement)
        .options(joinedload(Engagement.position), joinedload(Engagement.performer))
        .filter(Engagement.id == engagement_id)
        .first()
    )
    if not engagement:
        raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
    _require_org_access(db, admin, engagement.position.organization_id, {"owner", "manager", "finance"})
    if engagement.status != "accepted":
        raise HTTPException(status_code=409, detail="Dane rozliczeniowe są dostępne po akceptacji angażu")
    billing = db.query(PerformerBillingProfile).filter(
        PerformerBillingProfile.user_id == engagement.performer.user_id
    ).first()
    if not billing:
        raise HTTPException(status_code=404, detail="Wykonawca nie uzupełnił danych rozliczeniowych")
    _audit(
        db,
        "billing_profile.viewed",
        "performer_billing_profile",
        billing.id,
        engagement.position.organization_id,
        admin.id,
    )
    db.commit()
    return _billing_out(billing)


@admin_router.get("/events/{event_id}/positions", response_model=list[EventPositionOut])
def list_positions(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    rows = db.query(EventPosition).options(joinedload(EventPosition.engagements)).filter(EventPosition.event_id == event_id).all()
    for row in rows:
        _require_org_access(db, admin, row.organization_id)
    return [_position_out(row) for row in rows]


@admin_router.post("/events/{event_id}/positions", response_model=EventPositionOut, status_code=201)
def create_position(event_id: int, data: EventPositionCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    _require_org_access(db, admin, data.organization_id)
    if event.organization_id and event.organization_id != data.organization_id:
        raise HTTPException(status_code=409, detail="Wydarzenie należy do innej organizacji")
    event.organization_id = data.organization_id
    position = EventPosition(event_id=event_id, **data.model_dump())
    db.add(position)
    db.flush()
    _audit(db, "position.created", "event_position", position.id, data.organization_id, admin.id, payload=data.model_dump())
    db.commit()
    db.refresh(position)
    return _position_out(position)


@admin_router.put("/positions/{position_id}", response_model=EventPositionOut)
def update_position(position_id: int, data: EventPositionCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(EventPosition).options(joinedload(EventPosition.engagements)).filter(EventPosition.id == position_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono pozycji obsady")
    _require_org_access(db, admin, row.organization_id)
    if data.organization_id != row.organization_id:
        raise HTTPException(status_code=409, detail="Nie można przenieść pozycji do innej organizacji")
    for key, value in data.model_dump(exclude={"organization_id"}).items():
        setattr(row, key, value)
    _audit(db, "position.updated", "event_position", row.id, row.organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return _position_out(row)


@admin_router.delete("/positions/{position_id}", status_code=204)
def delete_position(position_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(EventPosition).filter(EventPosition.id == position_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono pozycji obsady")
    _require_org_access(db, admin, row.organization_id)
    _audit(db, "position.deleted", "event_position", row.id, row.organization_id, admin.id)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@admin_router.post("/positions/{position_id}/engagements", response_model=EngagementOut, status_code=201)
def create_engagement(position_id: int, data: EngagementCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    position = db.query(EventPosition).options(joinedload(EventPosition.event)).filter(EventPosition.id == position_id).first()
    profile = db.query(PerformerProfile).options(joinedload(PerformerProfile.user)).filter(PerformerProfile.id == data.performer_id).first()
    if not position or not profile:
        raise HTTPException(status_code=404, detail="Nie znaleziono pozycji lub wykonawcy")
    _require_org_access(db, admin, position.organization_id)
    accepted_count = db.query(Engagement).filter(Engagement.event_position_id == position_id, Engagement.status == "accepted").count()
    if accepted_count >= position.quantity:
        raise HTTPException(status_code=409, detail="Obsada tej pozycji jest już kompletna")
    row = Engagement(
        event_position_id=position_id,
        performer_id=data.performer_id,
        fee=data.fee if data.fee is not None else position.fee,
        currency=data.currency or position.currency,
        response_deadline=data.response_deadline,
        message=data.message,
    )
    db.add(row)
    try:
        db.flush()
        _create_notification(
            db,
            profile.user_id,
            "engagement",
            "Nowa propozycja angażu",
            f"{position.event.title}: {position.title}",
            f"/engagements/{row.id}",
        )
        _audit(db, "engagement.sent", "engagement", row.id, position.organization_id, admin.id, payload=data.model_dump())
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Wykonawca otrzymał już propozycję na tę pozycję")
    db.refresh(row)
    return _engagement_out(row)


@admin_router.get("/events/{event_id}/engagements", response_model=list[EngagementOut])
def list_event_engagements(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    rows = (
        db.query(Engagement)
        .options(joinedload(Engagement.position).joinedload(EventPosition.event), joinedload(Engagement.performer).joinedload(PerformerProfile.user))
        .join(EventPosition)
        .filter(EventPosition.event_id == event_id)
        .order_by(Engagement.created_at.desc())
        .all()
    )
    for row in rows:
        _require_org_access(db, admin, row.position.organization_id)
    user_ids = {row.performer.user_id for row in rows if row.performer and row.performer.user_id}
    employment = {}
    if user_ids:
        staff = (
            db.query(StaffMember.organization_id, StaffMember.user_id, StaffMember.employment_type)
            .filter(
                StaffMember.organization_id.in_({row.position.organization_id for row in rows}),
                StaffMember.user_id.in_(user_ids),
                StaffMember.status == "active",
            )
            .all()
        )
        employment = {(org_id, user_id): kind for org_id, user_id, kind in staff}
    result = []
    for row in rows:
        out = _engagement_out(row)
        if row.performer:
            out["employment_type"] = employment.get((row.position.organization_id, row.performer.user_id))
        result.append(out)
    return result


@admin_router.post("/engagements/{engagement_id}/cancel", response_model=EngagementOut)
def cancel_engagement(engagement_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(Engagement).options(joinedload(Engagement.position), joinedload(Engagement.performer)).filter(Engagement.id == engagement_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
    _require_org_access(db, admin, row.position.organization_id)
    row.status = "cancelled"
    row.responded_at = _now()
    _create_notification(db, row.performer.user_id, "engagement", "Angaż anulowany", row.position.title, f"/engagements/{row.id}")
    _audit(db, "engagement.cancelled", "engagement", row.id, row.position.organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return _engagement_out(row)


@admin_router.get("/events/{event_id}/day-plan", response_model=list[DayPlanItemOut])
def list_day_plan_admin(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    rows = db.query(DayPlanItem).filter(DayPlanItem.event_id == event_id).order_by(DayPlanItem.starts_at, DayPlanItem.sort_order).all()
    for row in rows:
        _require_org_access(db, admin, row.organization_id)
    return rows


@admin_router.post("/events/{event_id}/day-plan", response_model=DayPlanItemOut, status_code=201)
def add_day_plan_item(event_id: int, data: DayPlanItemCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    _require_org_access(db, admin, data.organization_id)
    if event.organization_id and event.organization_id != data.organization_id:
        raise HTTPException(status_code=409, detail="Wydarzenie należy do innej organizacji")
    event.organization_id = data.organization_id
    row = DayPlanItem(event_id=event_id, **data.model_dump())
    db.add(row)
    db.flush()
    _audit(db, "day_plan.created", "day_plan_item", row.id, data.organization_id, admin.id)
    accepted_users = (
        db.query(PerformerProfile.user_id)
        .join(Engagement, Engagement.performer_id == PerformerProfile.id)
        .join(EventPosition, Engagement.event_position_id == EventPosition.id)
        .filter(EventPosition.event_id == event_id, Engagement.status == "accepted")
        .all()
    )
    for (user_id,) in set(accepted_users):
        _create_notification(db, user_id, "day_plan", "Zaktualizowano plan dnia", event.title, f"/events/{event_id}/day-plan")
    db.commit()
    db.refresh(row)
    return row


@admin_router.delete("/day-plan/{item_id}", status_code=204)
def delete_day_plan_item(item_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(DayPlanItem).filter(DayPlanItem.id == item_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono punktu planu")
    _require_org_access(db, admin, row.organization_id)
    _audit(db, "day_plan.deleted", "day_plan_item", row.id, row.organization_id, admin.id)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


# --- Tour Hotels & Logistics ---
@admin_router.get("/events/{event_id}/hotels", response_model=list[TourHotelOut])
def list_event_hotels(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Wydarzenie nie istnieje")
    if event.organization_id:
        _require_org_access(db, admin, event.organization_id)
    return db.query(TourHotel).filter(TourHotel.event_id == event_id).order_by(TourHotel.created_at.asc()).all()


@admin_router.post("/events/{event_id}/hotels", response_model=TourHotelOut, status_code=201)
def create_event_hotel(event_id: int, data: TourHotelCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Wydarzenie nie istnieje")
    _require_org_access(db, admin, data.organization_id)
    row = TourHotel(
        event_id=event_id,
        organization_id=data.organization_id,
        hotel_name=data.hotel_name,
        city=data.city,
        address=data.address,
        confirmation_nr=data.confirmation_nr,
        contact_email=data.contact_email,
        contact_phone=data.contact_phone,
        room_rate_eur=data.room_rate_eur,
        rooms_booked=data.rooms_booked,
        free_cancellation_deadline=data.free_cancellation_deadline,
        notes=data.notes,
    )
    db.add(row)
    db.flush()
    _audit(db, "tour_hotel.created", "tour_hotel", row.id, data.organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return row


@admin_router.patch("/hotels/{hotel_id}", response_model=TourHotelOut)
def update_tour_hotel(hotel_id: int, data: TourHotelUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(TourHotel).filter(TourHotel.id == hotel_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Hotel nie został znaleziony")
    _require_org_access(db, admin, row.organization_id)
    updates = data.model_dump(exclude_unset=True)
    for field, val in updates.items():
        setattr(row, field, val)
    row.updated_at = _now()
    _audit(db, "tour_hotel.updated", "tour_hotel", row.id, row.organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return row


# --- Tour Per Diem Calculator ---
COUNTRY_DIEM_RATES = {
    "DE": {"name": "Niemcy", "daily": 49.0, "travel": 35.0},
    "AT": {"name": "Austria", "daily": 52.0, "travel": 38.0},
    "CH": {"name": "Szwajcaria", "daily": 65.0, "travel": 45.0},
    "FR": {"name": "Francja", "daily": 50.0, "travel": 36.0},
    "IT": {"name": "Włochy", "daily": 48.0, "travel": 35.0},
    "CZ": {"name": "Czechy", "daily": 41.0, "travel": 30.0},
    "UK": {"name": "Wielka Brytania", "daily": 45.0, "travel": 35.0},
}


@admin_router.post("/tours/per-diem-estimate", response_model=PerDiemCalculationResult)
def calculate_tour_per_diem(data: PerDiemCalculationRequest, admin=Depends(get_current_admin)):
    country_code = data.country.upper()
    rates = COUNTRY_DIEM_RATES.get(country_code, {"name": country_code, "daily": 49.0, "travel": 35.0})
    daily_rate = data.custom_rate_eur if data.custom_rate_eur is not None else rates["daily"]
    travel_rate = rates["travel"] if data.custom_rate_eur is None else (data.custom_rate_eur * 0.75)

    total_days = data.concert_days + data.travel_days + data.off_days

    concert_cost_per_person = data.concert_days * daily_rate
    travel_cost_per_person = data.travel_days * travel_rate
    off_day_cost_per_person = data.off_days * daily_rate
    total_per_musician = concert_cost_per_person + travel_cost_per_person + off_day_cost_per_person

    total_tour_cost = total_per_musician * data.musicians_count
    concert_days_total = concert_cost_per_person * data.musicians_count
    travel_days_total = travel_cost_per_person * data.musicians_count
    off_days_total = off_day_cost_per_person * data.musicians_count

    warning = None
    if data.travel_days == 0 and total_days > 1:
        extra_travel_cost = 2 * travel_rate * data.musicians_count
        warning = (
            f"⚠️ UWAGA BUDŻETOWA: Nie wpisano dni dojazdu/zjazdu (0 dni podróży). "
            f"Dla obsady {data.musicians_count} osób dojazd i powrót to dodatkowe ~{extra_travel_cost:.0f} EUR diet! "
            f"Pamiętaj o uwzględnieniu dni transportowych, aby uniknąć deficytu gotówki w trasie."
        )

    return PerDiemCalculationResult(
        total_days=total_days,
        musicians_count=data.musicians_count,
        country=rates["name"],
        daily_rate_eur=daily_rate,
        travel_rate_eur=travel_rate,
        total_per_musician_eur=round(total_per_musician, 2),
        total_tour_per_diem_eur=round(total_tour_cost, 2),
        concert_days_cost_eur=round(concert_days_total, 2),
        travel_days_cost_eur=round(travel_days_total, 2),
        off_days_cost_eur=round(off_days_total, 2),
        recommended_cash_advance_eur=round(total_tour_cost * 1.05, 2),
        budget_warning=warning,
    )


# --- Production Materials & Section Sheet Music ---
# Starsze przypisanie metadanych do pliku z modułu "Pliki"; upload PDF: materials.py.
@admin_router.post("/materials", response_model=ProductionMaterialOut, status_code=201)
def assign_production_material(
    data: ProductionMaterialCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _require_org_access(db, admin, data.organization_id)
    row = ProductionMaterial(
        organization_id=data.organization_id,
        event_id=data.event_id,
        file_relpath=data.file_relpath,
        title=data.title,
        material_type=data.material_type,
        target_cast_type=data.target_cast_type,
        target_section=data.target_section,
        is_public_to_cast=data.is_public_to_cast,
        uploaded_by_admin_id=admin.id,
    )
    db.add(row)
    db.flush()
    _audit(db, "material.assigned", "production_material", row.id, data.organization_id, admin.id)
    db.commit()
    db.refresh(row)
    return row


def _default_contract(row: Engagement) -> str:
    event = row.position.event
    performer = _display_name(row.performer)
    return (
        "UMOWA O WYKONANIE USŁUGI ARTYSTYCZNEJ\n\n"
        f"Organizacja: {row.position.organization.name}\n"
        f"Wykonawca: {performer}\n"
        f"Wydarzenie: {event.title}\n"
        f"Termin: {event.event_date.isoformat()} {event.start_time.strftime('%H:%M')}\n"
        f"Miejsce: {event.location or 'do ustalenia'}\n"
        f"Rola / instrument: {row.position.title} / {row.position.instrument or 'nie dotyczy'}\n"
        f"Wynagrodzenie: {row.fee or 0:.2f} {row.currency}\n\n"
        "Wykonawca zobowiązuje się wykonać usługę z należytą starannością oraz zapoznać się "
        "z aktualnym planem dnia. Akceptacja elektroniczna utrwala treść, czas oraz sumę kontrolną dokumentu."
    )


@admin_router.post("/engagements/{engagement_id}/contract", response_model=ContractOut)
def generate_contract(engagement_id: int, data: ContractGenerate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = (
        db.query(Engagement)
        .options(
            joinedload(Engagement.position).joinedload(EventPosition.event),
            joinedload(Engagement.position).joinedload(EventPosition.organization),
            joinedload(Engagement.performer).joinedload(PerformerProfile.user),
            joinedload(Engagement.contract),
        )
        .filter(Engagement.id == engagement_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
    _require_org_access(db, admin, row.position.organization_id)
    if row.contract and row.contract.status == "accepted":
        raise HTTPException(status_code=409, detail="Zaakceptowanej umowy nie można nadpisać")
    template = None
    content_html = None
    if data.template_id is not None:
        from .contract_templates import blocks_to_text, organization_template_or_404, render_for_engagement

        template = organization_template_or_404(db, row.position.organization_id, data.template_id)
        rendered = render_for_engagement(db, template, row, admin)
        # Mobile i PDF (multi_cell) pokazują treść jako tekst; HTML zostaje na przyszłość.
        content = blocks_to_text(rendered.blocks)
        content_html = rendered.body_html
    else:
        content = (data.content or _default_contract(row)).strip()
    digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
    if row.contract:
        contract = row.contract
        contract.version += 1
        contract.content = content
        contract.terms_hash = digest
        contract.generated_at = _now()
        contract.status = "draft"
        contract.sent_at = None
    else:
        contract = Contract(engagement_id=row.id, content=content, terms_hash=digest)
        db.add(contract)
    contract.template_id = template.id if template else None
    contract.template_version = template.version if template else None
    contract.content_html = content_html
    db.flush()
    _audit(
        db,
        "contract.generated",
        "contract",
        contract.id,
        row.position.organization_id,
        admin.id,
        payload={"version": contract.version, "terms_hash": digest, "template_id": contract.template_id, "template_version": contract.template_version},
    )
    db.commit()
    db.refresh(contract)
    return contract


@admin_router.post("/contracts/{contract_id}/send", response_model=ContractOut)
def send_contract(contract_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    contract = db.query(Contract).options(joinedload(Contract.engagement).joinedload(Engagement.position), joinedload(Contract.engagement).joinedload(Engagement.performer)).filter(Contract.id == contract_id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="Nie znaleziono umowy")
    _require_org_access(db, admin, contract.engagement.position.organization_id)
    contract.status = "sent"
    contract.sent_at = _now()
    _create_notification(db, contract.engagement.performer.user_id, "contract", "Umowa gotowa do akceptacji", contract.engagement.position.title, f"/contracts/{contract.id}")
    _audit(db, "contract.sent", "contract", contract.id, contract.engagement.position.organization_id, admin.id)
    db.commit()
    db.refresh(contract)
    return contract


@admin_router.get("/audit", response_model=list[AuditLogOut])
def list_audit(organization_id: Optional[int] = None, limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    query = db.query(WorkforceAuditLog)
    if organization_id is not None:
        _require_org_access(db, admin, organization_id)
        query = query.filter(WorkforceAuditLog.organization_id == organization_id)
    elif admin.role != "superadmin":
        org_ids = [row.organization_id for row in db.query(OrganizationMember).filter(OrganizationMember.admin_id == admin.id, OrganizationMember.is_active.is_(True)).all()]
        query = query.filter(WorkforceAuditLog.organization_id.in_(org_ids or [-1]))
    return query.order_by(WorkforceAuditLog.created_at.desc()).limit(limit).all()


@admin_router.post("/notifications/dispatch")
def dispatch_notifications(limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    if admin.role != "superadmin":
        raise HTTPException(status_code=403, detail="Tylko superadmin może uruchomić wysyłkę outboxa")
    return dispatch_queued_pushes(db, limit)


@user_router.get("/profile", response_model=PerformerProfileOut)
def get_my_profile(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return _profile_for_user(db, user.id)


@user_router.put("/profile", response_model=PerformerProfileOut)
def upsert_my_profile(data: PerformerProfileUpsert, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id, required=False)
    values = data.model_dump(exclude={"instruments"})
    if profile is None:
        profile = PerformerProfile(user_id=user.id, **values)
        db.add(profile)
        db.flush()
    else:
        for key, value in values.items():
            setattr(profile, key, value)
        profile.updated_at = _now()
        db.query(PerformerInstrument).filter(PerformerInstrument.profile_id == profile.id).delete()
    seen = set()
    for item in data.instruments:
        name = item.name.strip()
        key = name.casefold()
        if key in seen:
            raise HTTPException(status_code=422, detail=f"Instrument {name} został dodany więcej niż raz")
        seen.add(key)
        db.add(PerformerInstrument(profile_id=profile.id, name=name, proficiency=item.proficiency, is_primary=item.is_primary))
    _audit(db, "performer.profile_updated", "performer_profile", profile.id, user_id=user.id)
    db.commit()
    return _profile_for_user(db, user.id)


@user_router.get("/billing-profile", response_model=BillingProfileOut)
def get_my_billing_profile(db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(PerformerBillingProfile).filter(PerformerBillingProfile.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Dane rozliczeniowe nie zostały uzupełnione")
    return _billing_out(row)


@user_router.put("/billing-profile", response_model=BillingProfileOut)
def upsert_my_billing_profile(data: BillingProfileUpsert, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(PerformerBillingProfile).filter(PerformerBillingProfile.user_id == user.id).first()
    values = {
        "settlement_type": data.settlement_type,
        "legal_name_encrypted": encrypt_field(data.legal_name),
        "tax_id_encrypted": encrypt_field(data.tax_id),
        "billing_address_encrypted": encrypt_field(data.billing_address),
        "iban_encrypted": encrypt_field(data.iban),
    }
    if row:
        for key, value in values.items():
            setattr(row, key, value)
        row.updated_at = _now()
    else:
        row = PerformerBillingProfile(user_id=user.id, **values)
        db.add(row)
    db.flush()
    _audit(db, "billing_profile.updated", "performer_billing_profile", row.id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return _billing_out(row)


@user_router.get("/consents", response_model=ConsentOut)
def get_my_consents(db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(PerformerConsent).filter(PerformerConsent.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Zgody nie zostały jeszcze zapisane")
    return row


@user_router.put("/consents", response_model=ConsentOut)
def update_my_consents(data: ConsentUpdate, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(PerformerConsent).filter(PerformerConsent.user_id == user.id).first()
    if not row:
        row = PerformerConsent(user_id=user.id)
        db.add(row)
        db.flush()
    now = _now()
    if data.terms_accepted is not None:
        row.terms_accepted_at = now if data.terms_accepted else None
        row.terms_version = data.terms_version if data.terms_accepted else None
    if data.privacy_accepted is not None:
        row.privacy_accepted_at = now if data.privacy_accepted else None
        row.privacy_version = data.privacy_version if data.privacy_accepted else None
    if data.marketing_consent is not None:
        row.marketing_consent = data.marketing_consent
        row.marketing_updated_at = now
    row.updated_at = now
    _audit(db, "performer.consents_updated", "performer_consent", row.id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return row


@user_router.get("/availability", response_model=list[AvailabilityOut])
def list_my_availability(db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    return db.query(AvailabilitySlot).filter(AvailabilitySlot.profile_id == profile.id).order_by(AvailabilitySlot.starts_at).all()


@user_router.post("/availability", response_model=AvailabilityOut, status_code=201)
def add_availability(data: AvailabilityCreate, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    row = AvailabilitySlot(profile_id=profile.id, **data.model_dump())
    db.add(row)
    db.flush()
    _audit(db, "availability.created", "availability_slot", row.id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return row


@user_router.delete("/availability/{slot_id}", status_code=204)
def delete_availability(slot_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    row = db.query(AvailabilitySlot).filter(AvailabilitySlot.id == slot_id, AvailabilitySlot.profile_id == profile.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono terminu")
    _audit(db, "availability.deleted", "availability_slot", row.id, user_id=user.id)
    db.delete(row)
    db.commit()
    return Response(status_code=204)


@user_router.get("/engagements", response_model=list[EngagementOut])
def list_my_engagements(db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    rows = (
        db.query(Engagement)
        .options(joinedload(Engagement.position).joinedload(EventPosition.event), joinedload(Engagement.performer).joinedload(PerformerProfile.user))
        .filter(Engagement.performer_id == profile.id)
        .order_by(Engagement.created_at.desc())
        .all()
    )
    return [_engagement_out(row) for row in rows]


@user_router.patch("/engagements/{engagement_id}", response_model=EngagementOut)
def respond_to_engagement(engagement_id: int, data: EngagementResponse, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    row = (
        db.query(Engagement)
        .options(joinedload(Engagement.position).joinedload(EventPosition.event), joinedload(Engagement.performer).joinedload(PerformerProfile.user))
        .filter(Engagement.id == engagement_id, Engagement.performer_id == profile.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
    if row.status != "sent":
        raise HTTPException(status_code=409, detail="Na tę propozycję już odpowiedziano")
    if row.response_deadline and row.response_deadline.replace(tzinfo=row.response_deadline.tzinfo or timezone.utc) < _now():
        raise HTTPException(status_code=409, detail="Termin odpowiedzi minął")
    if data.status == "accepted":
        accepted_count = db.query(Engagement).filter(Engagement.event_position_id == row.event_position_id, Engagement.status == "accepted").count()
        if accepted_count >= row.position.quantity:
            raise HTTPException(status_code=409, detail="Obsada tej pozycji została już zamknięta")
        event = row.position.event
        event_start = datetime.combine(event.event_date, event.start_time or time.min)
        conflicting = (
            db.query(Engagement)
            .options(joinedload(Engagement.position).joinedload(EventPosition.event))
            .filter(Engagement.performer_id == profile.id, Engagement.status == "accepted", Engagement.id != row.id)
            .all()
        )
        if any(
            other.position is not None
            and other.position.event is not None
            and datetime.combine(
                other.position.event.event_date,
                other.position.event.start_time or time.min,
            )
            == event_start
            for other in conflicting
        ):
            raise HTTPException(status_code=409, detail="Masz już zaakceptowany angaż w tym terminie")
    row.status = data.status
    row.responded_at = _now()
    _audit(db, f"engagement.{data.status}", "engagement", row.id, row.position.organization_id, user_id=user.id)
    db.commit()
    db.refresh(row)
    return _engagement_out(row)


@user_router.get("/events/{event_id}/day-plan", response_model=list[DayPlanItemOut])
def list_my_day_plan(event_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    has_engagement = (
        db.query(Engagement)
        .join(EventPosition)
        .filter(EventPosition.event_id == event_id, Engagement.performer_id == profile.id, Engagement.status == "accepted")
        .first()
    )
    if not has_engagement:
        raise HTTPException(status_code=403, detail="Plan dnia jest dostępny po akceptacji angażu")
    return db.query(DayPlanItem).filter(DayPlanItem.event_id == event_id).order_by(DayPlanItem.starts_at, DayPlanItem.sort_order).all()


@user_router.get("/contracts/{contract_id}", response_model=ContractOut)
def get_my_contract(contract_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    contract = db.query(Contract).join(Engagement).filter(Contract.id == contract_id, Engagement.performer_id == profile.id).first()
    if not contract:
        raise HTTPException(status_code=404, detail="Nie znaleziono umowy")
    return contract


@user_router.get("/contracts/{contract_id}/download")
def download_my_contract(contract_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    contract = get_my_contract(contract_id, db, user)
    return Response(
        content=generate_contract_pdf(contract),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="umowa-{contract.id}-v{contract.version}.pdf"'},
    )


def _ics_escape(value: str | None) -> str:
    return (value or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


@user_router.get("/calendar.ics")
def export_my_calendar(db: Session = Depends(get_db), user=Depends(get_current_user)):
    profile = _profile_for_user(db, user.id)
    engagements = (
        db.query(Engagement)
        .join(EventPosition, Engagement.event_position_id == EventPosition.id)
        .join(Event, EventPosition.event_id == Event.id)
        .options(joinedload(Engagement.position).joinedload(EventPosition.event))
        .filter(Engagement.performer_id == profile.id, Engagement.status == "accepted")
        .all()
    )
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Group Admin//Angaze//PL", "CALSCALE:GREGORIAN"]
    for engagement in engagements:
        event = engagement.position.event
        start = datetime.combine(event.event_date, event.start_time or time.min).strftime("%Y%m%dT%H%M%S")
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:engagement-{engagement.id}@groupadmin.local",
                f"DTSTAMP:{_now().strftime('%Y%m%dT%H%M%SZ')}",
                f"DTSTART:{start}",
                f"SUMMARY:{_ics_escape(event.title)} — {_ics_escape(engagement.position.title)}",
                f"LOCATION:{_ics_escape(event.location)}",
                f"DESCRIPTION:{_ics_escape(engagement.message)}",
                "END:VEVENT",
            ]
        )
    lines.append("END:VCALENDAR")
    return Response(
        content="\r\n".join(lines) + "\r\n",
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="group-admin-angaze.ics"'},
    )


@user_router.get("/data-export")
def export_my_data(db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Return a portable snapshot of the performer's personal workforce data."""
    profile = _profile_for_user(db, user.id, required=False)
    availability = []
    engagements = []
    contracts = []
    if profile:
        availability = (
            db.query(AvailabilitySlot)
            .filter(AvailabilitySlot.profile_id == profile.id)
            .order_by(AvailabilitySlot.starts_at)
            .all()
        )
        engagement_rows = (
            db.query(Engagement)
            .options(
                joinedload(Engagement.position).joinedload(EventPosition.event),
                joinedload(Engagement.performer).joinedload(PerformerProfile.user),
                joinedload(Engagement.contract),
            )
            .filter(Engagement.performer_id == profile.id)
            .order_by(Engagement.created_at)
            .all()
        )
        engagements = [_engagement_out(row) for row in engagement_rows]
        contracts = [
            {
                "id": row.contract.id,
                "engagement_id": row.contract.engagement_id,
                "status": row.contract.status,
                "version": row.contract.version,
                "content": row.contract.content,
                "terms_hash": row.contract.terms_hash,
                "generated_at": row.contract.generated_at,
                "sent_at": row.contract.sent_at,
                "accepted_at": row.contract.accepted_at,
                "accepted_by_name": row.contract.accepted_by_name,
                "accepted_by_ip": row.contract.accepted_by_ip,
            }
            for row in engagement_rows
            if row.contract
        ]

    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at)
        .all()
    )
    memberships = (
        db.query(OrganizationMember)
        .options(joinedload(OrganizationMember.organization))
        .filter(OrganizationMember.user_id == user.id)
        .order_by(OrganizationMember.created_at)
        .all()
    )
    devices = (
        db.query(DeviceToken)
        .filter(DeviceToken.user_id == user.id)
        .order_by(DeviceToken.updated_at)
        .all()
    )
    billing_profile = db.query(PerformerBillingProfile).filter(
        PerformerBillingProfile.user_id == user.id
    ).first()
    consent = db.query(PerformerConsent).filter(PerformerConsent.user_id == user.id).first()
    _audit(db, "personal_data.exported", "user", user.id, user_id=user.id)
    db.commit()

    payload = {
        "exported_at": _now(),
        "account": {
            "id": user.id,
            "email": user.email,
            "facility_code": user.facility_code,
            "role": user.role,
        },
        "profile": PerformerProfileOut.model_validate(profile).model_dump(mode="json") if profile else None,
        "billing_profile": _billing_out(billing_profile) if billing_profile else None,
        "consents": {
            "terms_version": consent.terms_version,
            "terms_accepted_at": consent.terms_accepted_at,
            "privacy_version": consent.privacy_version,
            "privacy_accepted_at": consent.privacy_accepted_at,
            "marketing_consent": consent.marketing_consent,
            "marketing_updated_at": consent.marketing_updated_at,
            "updated_at": consent.updated_at,
        } if consent else None,
        "organization_memberships": [
            {
                "organization_id": row.organization_id,
                "organization_name": row.organization.name if row.organization else None,
                "role": row.role,
                "is_active": row.is_active,
                "created_at": row.created_at,
            }
            for row in memberships
        ],
        "availability": [
            AvailabilityOut.model_validate(row).model_dump(mode="json") for row in availability
        ],
        "engagements": engagements,
        "contracts": contracts,
        "notifications": [
            NotificationOut.model_validate(row).model_dump(mode="json") for row in notifications
        ],
        "devices": [
            {
                "platform": row.platform,
                "active": row.active,
                "updated_at": row.updated_at,
            }
            for row in devices
        ],
    }
    return Response(
        content=json.dumps(jsonable_encoder(payload), ensure_ascii=False, indent=2),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="group-admin-dane.json"'},
    )


@user_router.post("/contracts/{contract_id}/accept", response_model=ContractOut)
def accept_contract(contract_id: int, data: ContractAccept, request: Request, db: Session = Depends(get_db), user=Depends(get_current_user)):
    if not data.confirmed:
        raise HTTPException(status_code=422, detail="Potwierdzenie zapoznania się z umową jest wymagane")
    profile = _profile_for_user(db, user.id)
    contract = (
        db.query(Contract)
        .options(joinedload(Contract.engagement).joinedload(Engagement.position))
        .join(Engagement)
        .filter(Contract.id == contract_id, Engagement.performer_id == profile.id)
        .first()
    )
    if not contract:
        raise HTTPException(status_code=404, detail="Nie znaleziono umowy")
    if contract.status != "sent":
        raise HTTPException(status_code=409, detail="Umowa nie oczekuje na akceptację")
    if hashlib.sha256(contract.content.encode("utf-8")).hexdigest() != contract.terms_hash:
        raise HTTPException(status_code=409, detail="Treść umowy nie zgadza się z sumą kontrolną")
    contract.status = "accepted"
    contract.accepted_at = _now()
    contract.accepted_by_name = data.accepted_by_name
    contract.accepted_by_ip = request.client.host if request.client else None
    _audit(db, "contract.accepted", "contract", contract.id, contract.engagement.position.organization_id, user_id=user.id, payload={"terms_hash": contract.terms_hash})
    db.commit()
    db.refresh(contract)
    return contract


@user_router.put("/device-token")
def upsert_device_token(data: DeviceTokenUpsert, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(DeviceToken).filter(DeviceToken.token == data.token).first()
    if row:
        row.user_id = user.id
        row.platform = data.platform
        row.active = True
        row.updated_at = _now()
    else:
        row = DeviceToken(user_id=user.id, token=data.token, platform=data.platform)
        db.add(row)
    db.commit()
    return {"registered": True}


@user_router.delete("/device-token")
def deactivate_device_token(token: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(DeviceToken).filter(DeviceToken.user_id == user.id, DeviceToken.token == token).first()
    if row:
        row.active = False
        db.commit()
    return {"registered": False}


@user_router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(unread_only: bool = False, db: Session = Depends(get_db), user=Depends(get_current_user)):
    query = db.query(Notification).filter(Notification.user_id == user.id)
    if unread_only:
        query = query.filter(Notification.read_at.is_(None))
    return query.order_by(Notification.created_at.desc()).limit(200).all()


@user_router.patch("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(notification_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    row = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono powiadomienia")
    row.read_at = row.read_at or _now()
    db.commit()
    db.refresh(row)
    return row


# Zaproszenia (kontrakt A) i nuty (kontrakt E) żyją w osobnych modułach, ale
# korzystają z helperów powyżej, więc dołączamy je na końcu (po ich definicji).
from . import contract_templates as _contract_templates, invitations as _invitations, materials as _materials, onboarding as _onboarding, support as _support  # noqa: E402

admin_router.include_router(_invitations.admin_router)
admin_router.include_router(_materials.admin_router)
admin_router.include_router(_onboarding.admin_router)
admin_router.include_router(_support.admin_router)
admin_router.include_router(_contract_templates.admin_router)
user_router.include_router(_invitations.user_router)
user_router.include_router(_materials.user_router)
