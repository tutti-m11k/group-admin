from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.workforce import Organization, OrganizationMember


def admin_organization_ids(
    db: Session,
    admin,
    roles: set[str] | None = None,
) -> list[int] | None:
    """Return visible organization ids; ``None`` means unrestricted superadmin access."""
    if admin.role == "superadmin":
        return None
    query = db.query(OrganizationMember).filter(
        OrganizationMember.admin_id == admin.id,
        OrganizationMember.is_active.is_(True),
    )
    if roles:
        query = query.filter(OrganizationMember.role.in_(roles))
    return [row.organization_id for row in query.all()]


def require_organization_access(
    db: Session,
    admin,
    organization_id: int,
    roles: set[str] | None = None,
) -> Organization:
    organization = db.query(Organization).filter(Organization.id == organization_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Organizacja nie istnieje")
    if admin.role == "superadmin":
        return organization
    membership = db.query(OrganizationMember).filter(
        OrganizationMember.organization_id == organization_id,
        OrganizationMember.admin_id == admin.id,
        OrganizationMember.is_active.is_(True),
    ).first()
    if not membership or (roles and membership.role not in roles):
        raise HTTPException(status_code=403, detail="Brak dostępu do tej organizacji")
    return organization


def resolve_organization_id(
    db: Session,
    admin,
    requested_id: int | None,
    *,
    roles: set[str] | None = None,
    required_for_superadmin: bool = False,
) -> int | None:
    if requested_id is not None:
        require_organization_access(db, admin, requested_id, roles)
        return requested_id
    if admin.role == "superadmin" and not required_for_superadmin:
        return None
    organization_ids = admin_organization_ids(db, admin, roles) or []
    if len(organization_ids) == 1:
        return organization_ids[0]
    raise HTTPException(status_code=422, detail="Wybierz organizację")
