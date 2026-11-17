import json

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from database import get_db
from models import Admin, User
from models.institution import InstitutionSection, StaffMember, StaffRole
from models.workforce import Organization, OrganizationMember, WorkforceAuditLog
from utils.security import get_current_admin

from .api import (
    CURRENT_STATUSES,
    _staff_query,
    contact_out,
    current_staff,
    get_institution,
    is_org_admin,
    list_sections,
    require_admin_roles,
    section_members,
    staff_for_admin,
    staff_out,
    staff_roles,
)
from .schemas import (
    AdminMeOut,
    ContactOut,
    InstitutionOut,
    InstitutionUpdate,
    SectionCreate,
    SectionOut,
    SectionUpdate,
    StaffAccountsUpdate,
    StaffCreate,
    StaffOut,
    StaffUpdate,
    UserMeOut,
)

admin_router = APIRouter(prefix="/admin/institution", tags=["Institution Admin"])
user_router = APIRouter(prefix="/users/institution", tags=["Institution Mobile"])

MANAGE_SECTIONS = {"hr", "inspector", "director"}
VIEW_STAFF = {"hr", "inspector", "director", "artistic_director"}
EDIT_STAFF = {"hr"}
EDIT_ROLES = {"hr", "director"}
EDIT_INSTITUTION = {"hr", "director"}


def _audit(db: Session, org_id: int, admin, action: str, entity_type: str, entity_id: object, payload: dict | None = None):
    db.add(
        WorkforceAuditLog(
            organization_id=org_id,
            admin_id=admin.id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            payload_json=json.dumps(payload, ensure_ascii=False, default=str) if payload else None,
        )
    )


def _institution_out(organization: Organization) -> dict:
    return {
        "id": organization.id,
        "name": organization.name,
        "city": organization.city,
        "institution_code": organization.institution_code,
    }


def _section_or_404(db: Session, org_id: int, section_id: int) -> InstitutionSection:
    section = (
        db.query(InstitutionSection)
        .filter(InstitutionSection.id == section_id, InstitutionSection.organization_id == org_id)
        .first()
    )
    if not section:
        raise HTTPException(status_code=404, detail="Sekcja nie istnieje")
    return section


def _staff_or_404(db: Session, org_id: int, staff_id: int) -> StaffMember:
    staff = _staff_query(db, org_id).filter(StaffMember.id == staff_id).first()
    if not staff:
        raise HTTPException(status_code=404, detail="Pracownik nie istnieje")
    return staff


def _ensure_unique_email(db: Session, org_id: int, email: str | None, exclude_id: int | None = None) -> None:
    if not email:
        return
    query = db.query(StaffMember.id).filter(StaffMember.organization_id == org_id, StaffMember.email == email)
    if exclude_id is not None:
        query = query.filter(StaffMember.id != exclude_id)
    if query.first():
        raise HTTPException(status_code=409, detail="Pracownik z tym adresem e-mail już istnieje")


def _set_roles(staff: StaffMember, roles: list[str]) -> None:
    wanted = set(roles)
    for role in list(staff.roles):
        if role.role not in wanted:
            staff.roles.remove(role)
    existing = {role.role for role in staff.roles}
    for role in sorted(wanted - existing):
        staff.roles.append(StaffRole(role=role))


# --- Panel: instytucja -------------------------------------------------------------------------


@admin_router.get("/organizations/{org_id}", response_model=InstitutionOut)
def get_institution_details(org_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id)
    return _institution_out(get_institution(db, org_id))


@admin_router.patch("/organizations/{org_id}", response_model=InstitutionOut)
def update_institution(
    org_id: int, payload: InstitutionUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    require_admin_roles(db, admin, org_id, EDIT_INSTITUTION)
    organization = get_institution(db, org_id)
    taken = (
        db.query(Organization.id)
        .filter(Organization.institution_code == payload.institution_code, Organization.id != org_id)
        .first()
    )
    if taken:
        raise HTTPException(status_code=409, detail="Ten kod instytucji jest już zajęty")
    organization.institution_code = payload.institution_code
    _audit(db, org_id, admin, "institution.code_updated", "organization", org_id, {"institution_code": payload.institution_code})
    db.commit()
    return _institution_out(organization)


@admin_router.get("/organizations/{org_id}/me", response_model=AdminMeOut)
def admin_me(org_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id)
    staff = staff_for_admin(db, admin.id, org_id)
    return {
        "organization_id": org_id,
        "staff_id": staff.id if staff else None,
        "roles": sorted(staff_roles(staff)),
        "is_org_admin": is_org_admin(db, admin, org_id),
    }


# --- Panel: sekcje i działy --------------------------------------------------------------------


@admin_router.get("/organizations/{org_id}/sections", response_model=list[SectionOut])
def admin_list_sections(org_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id)
    return list_sections(db, org_id)


@admin_router.post("/organizations/{org_id}/sections", response_model=SectionOut, status_code=201)
def create_section(org_id: int, payload: SectionCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id, MANAGE_SECTIONS)
    duplicate = (
        db.query(InstitutionSection.id)
        .filter(InstitutionSection.organization_id == org_id, InstitutionSection.name == payload.name)
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=409, detail="Sekcja o tej nazwie już istnieje")
    section = InstitutionSection(organization_id=org_id, **payload.model_dump())
    db.add(section)
    db.flush()
    _audit(db, org_id, admin, "institution.section_created", "institution_section", section.id, payload.model_dump())
    db.commit()
    return next(row for row in list_sections(db, org_id) if row["id"] == section.id)


@admin_router.patch("/organizations/{org_id}/sections/{section_id}", response_model=SectionOut)
def update_section(
    org_id: int, section_id: int, payload: SectionUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    require_admin_roles(db, admin, org_id, MANAGE_SECTIONS)
    section = _section_or_404(db, org_id, section_id)
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "name" in changes:
        duplicate = (
            db.query(InstitutionSection.id)
            .filter(
                InstitutionSection.organization_id == org_id,
                InstitutionSection.name == changes["name"],
                InstitutionSection.id != section_id,
            )
            .first()
        )
        if duplicate:
            raise HTTPException(status_code=409, detail="Sekcja o tej nazwie już istnieje")
    for key, value in changes.items():
        setattr(section, key, value)
    _audit(db, org_id, admin, "institution.section_updated", "institution_section", section_id, changes)
    db.commit()
    return next(row for row in list_sections(db, org_id) if row["id"] == section_id)


@admin_router.delete("/organizations/{org_id}/sections/{section_id}", status_code=204)
def delete_section(org_id: int, section_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id, MANAGE_SECTIONS)
    section = _section_or_404(db, org_id, section_id)
    # SQLite w testach nie wymusza ON DELETE SET NULL, więc odpinamy pracowników jawnie.
    db.query(StaffMember).filter(StaffMember.section_id == section_id).update({StaffMember.section_id: None})
    db.delete(section)
    _audit(db, org_id, admin, "institution.section_deleted", "institution_section", section_id, {"name": section.name})
    db.commit()
    return Response(status_code=204)


# --- Panel: kartoteka pracowników --------------------------------------------------------------


@admin_router.get("/organizations/{org_id}/staff", response_model=list[StaffOut])
def list_staff(
    org_id: int,
    section_id: int | None = None,
    include_inactive: bool = False,
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    require_admin_roles(db, admin, org_id, VIEW_STAFF)
    rows = section_members(db, org_id, section_id, include_inactive)
    if q:
        needle = q.strip().lower()
        rows = [row for row in rows if needle in row["full_name"].lower() or needle in (row["email"] or "")]
    return rows


@admin_router.post("/organizations/{org_id}/staff", response_model=StaffOut, status_code=201)
def create_staff(org_id: int, payload: StaffCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id, EDIT_STAFF)
    if payload.section_id is not None:
        _section_or_404(db, org_id, payload.section_id)
    _ensure_unique_email(db, org_id, payload.email)
    data = payload.model_dump(exclude={"roles", "extra_instruments"})
    staff = StaffMember(
        organization_id=org_id,
        extra_instruments_json=json.dumps(payload.extra_instruments, ensure_ascii=False) if payload.extra_instruments else None,
        **data,
    )
    roles = payload.roles if payload.roles is not None else (["musician"] if payload.job_type == "musician" else [])
    _set_roles(staff, roles)
    db.add(staff)
    db.flush()
    _audit(db, org_id, admin, "institution.staff_created", "institution_staff", staff.id, {"roles": roles})
    db.commit()
    return staff_out(_staff_or_404(db, org_id, staff.id))


@admin_router.get("/organizations/{org_id}/staff/{staff_id}", response_model=StaffOut)
def get_staff(org_id: int, staff_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    require_admin_roles(db, admin, org_id, VIEW_STAFF)
    return staff_out(_staff_or_404(db, org_id, staff_id))


@admin_router.patch("/organizations/{org_id}/staff/{staff_id}", response_model=StaffOut)
def update_staff(
    org_id: int, staff_id: int, payload: StaffUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    changes = payload.model_dump(exclude_unset=True)
    roles = changes.pop("roles", None)
    # Dane kartoteki zmieniają kadry; role mogą nadawać kadry i dyrektor.
    if changes:
        require_admin_roles(db, admin, org_id, EDIT_STAFF)
    if roles is not None:
        require_admin_roles(db, admin, org_id, EDIT_ROLES)
    if not changes and roles is None:
        require_admin_roles(db, admin, org_id, VIEW_STAFF)
    staff = _staff_or_404(db, org_id, staff_id)
    if changes.get("section_id") is not None:
        _section_or_404(db, org_id, changes["section_id"])
    if "email" in changes:
        _ensure_unique_email(db, org_id, changes["email"], exclude_id=staff_id)
    if "extra_instruments" in changes:
        extra = changes.pop("extra_instruments") or []
        staff.extra_instruments_json = json.dumps(extra, ensure_ascii=False) if extra else None
    for key, value in changes.items():
        setattr(staff, key, value)
    if roles is not None:
        _set_roles(staff, roles)
    _audit(
        db, org_id, admin, "institution.staff_updated", "institution_staff", staff_id,
        {"fields": sorted(changes), "roles": roles},
    )
    db.commit()
    return staff_out(_staff_or_404(db, org_id, staff_id))


@admin_router.put("/organizations/{org_id}/staff/{staff_id}/accounts", response_model=StaffOut)
def link_staff_accounts(
    org_id: int, staff_id: int, payload: StaffAccountsUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    """Podpina konto aplikacji i/lub panelu do kartoteki. Tylko właściciel lub manager organizacji."""
    get_institution(db, org_id)
    if not is_org_admin(db, admin, org_id):
        raise HTTPException(status_code=403, detail="Konta może podpinać tylko administrator instytucji")
    staff = _staff_or_404(db, org_id, staff_id)
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("user_id") is not None:
        if not db.query(User.id).filter(User.id == changes["user_id"]).first():
            raise HTTPException(status_code=404, detail="Konto aplikacji nie istnieje")
        taken = (
            db.query(StaffMember.id)
            .filter(StaffMember.organization_id == org_id, StaffMember.user_id == changes["user_id"], StaffMember.id != staff_id)
            .first()
        )
        if taken:
            raise HTTPException(status_code=409, detail="To konto aplikacji jest już przypisane do innego pracownika")
        _ensure_org_member(db, org_id, user_id=changes["user_id"])
    if changes.get("admin_id") is not None:
        if not db.query(Admin.id).filter(Admin.id == changes["admin_id"]).first():
            raise HTTPException(status_code=404, detail="Konto panelu nie istnieje")
        taken = (
            db.query(StaffMember.id)
            .filter(StaffMember.organization_id == org_id, StaffMember.admin_id == changes["admin_id"], StaffMember.id != staff_id)
            .first()
        )
        if taken:
            raise HTTPException(status_code=409, detail="To konto panelu jest już przypisane do innego pracownika")
        _ensure_org_member(db, org_id, admin_id=changes["admin_id"])
    for key, value in changes.items():
        setattr(staff, key, value)
    _audit(db, org_id, admin, "institution.staff_accounts_linked", "institution_staff", staff_id, changes)
    db.commit()
    return staff_out(_staff_or_404(db, org_id, staff_id))


def _ensure_org_member(db: Session, org_id: int, user_id: int | None = None, admin_id: int | None = None) -> None:
    """Pracownik z kontem jest też członkiem organizacji, żeby działały istniejące moduły (angaże, nuty)."""
    query = db.query(OrganizationMember).filter(OrganizationMember.organization_id == org_id)
    query = query.filter(OrganizationMember.user_id == user_id) if user_id else query.filter(OrganizationMember.admin_id == admin_id)
    member = query.first()
    if member:
        member.is_active = True
        return
    db.add(OrganizationMember(organization_id=org_id, user_id=user_id, admin_id=admin_id, role="member"))


# --- Aplikacja mobilna ---------------------------------------------------------------------------


@user_router.get("/me", response_model=UserMeOut)
def user_me(staff: StaffMember = Depends(current_staff), db: Session = Depends(get_db)):
    organization = get_institution(db, staff.organization_id)
    return {
        "institution": _institution_out(organization),
        "staff": staff_out(staff),
        "roles": sorted(staff_roles(staff)),
    }


@user_router.get("/sections", response_model=list[SectionOut])
def user_sections(staff: StaffMember = Depends(current_staff), db: Session = Depends(get_db)):
    return list_sections(db, staff.organization_id)


@user_router.get("/members", response_model=list[ContactOut])
def user_members(
    section_id: int | None = None, staff: StaffMember = Depends(current_staff), db: Session = Depends(get_db)
):
    query = _staff_query(db, staff.organization_id).filter(StaffMember.status.in_(CURRENT_STATUSES))
    if section_id is not None:
        query = query.filter(StaffMember.section_id == section_id)
    rows = query.order_by(StaffMember.last_name.asc(), StaffMember.first_name.asc()).all()
    return [contact_out(row) for row in rows]
