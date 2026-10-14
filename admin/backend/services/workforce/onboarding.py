"""Checklista „Pierwsze kroki” dla nowej organizacji; kroki odhaczane na podstawie danych."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import Event
from models.invitations import OrganizationInvitation
from models.workforce import Engagement, EventPosition, Organization, OrganizationMember
from utils.security import get_current_admin

from .router import _require_org_access
from .schemas import OnboardingOut


admin_router = APIRouter()


def _filled(*values) -> bool:
    return all(value is not None and str(value).strip() for value in values)


@admin_router.get("/organizations/{organization_id}/onboarding", response_model=OnboardingOut)
def organization_onboarding(organization_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization = db.query(Organization).filter(Organization.id == organization_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    _require_org_access(db, admin, organization_id)

    has_concert = (
        db.query(Event.id).filter(Event.organization_id == organization_id, Event.role == "concert").first() is not None
    )
    has_positions = db.query(EventPosition.id).filter(EventPosition.organization_id == organization_id).first() is not None
    invited = (
        db.query(OrganizationInvitation.id).filter(OrganizationInvitation.organization_id == organization_id).first() is not None
        or db.query(OrganizationMember.id)
        .filter(OrganizationMember.organization_id == organization_id, OrganizationMember.user_id.isnot(None))
        .first()
        is not None
        or db.query(Engagement.id)
        .join(EventPosition, Engagement.event_position_id == EventPosition.id)
        .filter(EventPosition.organization_id == organization_id)
        .first()
        is not None
    )
    steps = [
        {
            "key": "organization_details",
            "done": _filled(organization.name, organization.city, organization.contact_email, organization.contact_phone),
        },
        {"key": "first_concert", "done": has_concert},
        {"key": "positions", "done": has_positions},
        {"key": "invite_musicians", "done": invited},
    ]
    return {
        "organization_id": organization_id,
        "steps": steps,
        "completed": sum(step["done"] for step in steps),
        "total": len(steps),
    }
