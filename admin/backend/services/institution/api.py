"""Kontrakt K1: funkcje instytucji dla innych modułów (składy, czat, nieobecności, powiadomienia).

Wszystkie identyfikatory pracowników to `staff_id` (rekord kartoteki). Konto
w aplikacji (`user_id`) może jeszcze nie istnieć, jeśli pracownik nie aktywował
konta; do wysyłki powiadomień służy `user_ids_for_staff`.
"""

import json
from typing import Iterable

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models.institution import InstitutionSection, StaffMember, StaffRole
from models.workforce import Organization, OrganizationMember
from utils.security import get_current_user

ORG_ADMIN_MEMBER_ROLES = {"owner", "manager"}
# Kartoteka "inactive" to osoba, która już nie pracuje; urlop długoterminowy nadal jest pracownikiem.
CURRENT_STATUSES = ("active", "long_leave")


def staff_out(staff: StaffMember) -> dict:
    """Pełny rekord kartoteki (`MemberOut` z planu, pole `staff_id` jest kluczem)."""
    return {
        "staff_id": staff.id,
        "user_id": staff.user_id,
        "admin_id": staff.admin_id,
        "first_name": staff.first_name,
        "last_name": staff.last_name,
        "full_name": f"{staff.first_name} {staff.last_name}",
        "email": staff.email,
        "phone": staff.phone,
        "job_type": staff.job_type,
        "section_id": staff.section_id,
        "section_name": staff.section.name if staff.section else None,
        "position_in_section": staff.position_in_section,
        "main_instrument": staff.main_instrument,
        "extra_instruments": json.loads(staff.extra_instruments_json) if staff.extra_instruments_json else [],
        "employment_type": staff.employment_type,
        "status": staff.status,
        "photo_url": staff.photo_url,
        "roles": sorted(role.role for role in staff.roles),
    }


def contact_out(staff: StaffMember) -> dict:
    """Dane widoczne dla współpracowników: bez danych kadrowych i ról."""
    return {
        "staff_id": staff.id,
        "full_name": f"{staff.first_name} {staff.last_name}",
        "job_type": staff.job_type,
        "section_id": staff.section_id,
        "section_name": staff.section.name if staff.section else None,
        "position_in_section": staff.position_in_section,
        "main_instrument": staff.main_instrument,
        "phone": staff.phone,
        "email": staff.email,
        "photo_url": staff.photo_url,
    }


def _staff_query(db: Session, org_id: int):
    return (
        db.query(StaffMember)
        .options(joinedload(StaffMember.section), joinedload(StaffMember.roles))
        .filter(StaffMember.organization_id == org_id)
    )


def list_sections(db: Session, org_id: int) -> list[dict]:
    """Sekcje i działy instytucji w kolejności partytury (`SectionOut`)."""
    sections = (
        db.query(InstitutionSection)
        .filter(InstitutionSection.organization_id == org_id)
        .order_by(InstitutionSection.sort_order.asc(), InstitutionSection.name.asc())
        .all()
    )
    current = (
        _staff_query(db, org_id)
        .filter(StaffMember.status.in_(CURRENT_STATUSES), StaffMember.section_id.isnot(None))
        .all()
    )
    counts: dict[int, int] = {}
    leaders: dict[int, list[int]] = {}
    for staff in current:
        counts[staff.section_id] = counts.get(staff.section_id, 0) + 1
        if any(role.role == "section_leader" for role in staff.roles):
            leaders.setdefault(staff.section_id, []).append(staff.id)
    return [
        {
            "id": section.id,
            "name": section.name,
            "kind": section.kind,
            "sort_order": section.sort_order,
            "staff_count": counts.get(section.id, 0),
            "leader_staff_ids": sorted(leaders.get(section.id, [])),
        }
        for section in sections
    ]


def section_members(
    db: Session, org_id: int, section_id: int | None = None, include_inactive: bool = False
) -> list[dict]:
    """Pracownicy instytucji (całej albo jednej sekcji) jako `MemberOut`."""
    query = _staff_query(db, org_id)
    if section_id is not None:
        query = query.filter(StaffMember.section_id == section_id)
    if not include_inactive:
        query = query.filter(StaffMember.status.in_(CURRENT_STATUSES))
    rows = query.order_by(StaffMember.last_name.asc(), StaffMember.first_name.asc()).all()
    return [staff_out(row) for row in rows]


def staff_for_user(db: Session, user_id: int, org_id: int | None = None) -> StaffMember | None:
    """Rekord kartoteki konta z aplikacji. W MVP jeden użytkownik należy do jednej instytucji."""
    query = (
        db.query(StaffMember)
        .options(joinedload(StaffMember.section), joinedload(StaffMember.roles))
        .filter(StaffMember.user_id == user_id, StaffMember.status.in_(CURRENT_STATUSES))
    )
    if org_id is not None:
        query = query.filter(StaffMember.organization_id == org_id)
    return query.order_by(StaffMember.id.asc()).first()


def staff_for_admin(db: Session, admin_id: int, org_id: int) -> StaffMember | None:
    return (
        db.query(StaffMember)
        .options(joinedload(StaffMember.roles))
        .filter(
            StaffMember.organization_id == org_id,
            StaffMember.admin_id == admin_id,
            StaffMember.status.in_(CURRENT_STATUSES),
        )
        .first()
    )


def staff_roles(staff: StaffMember | None) -> set[str]:
    return {role.role for role in staff.roles} if staff else set()


def user_roles(db: Session, org_id: int, user_id: int) -> set[str]:
    return staff_roles(staff_for_user(db, user_id, org_id))


def user_ids_for_staff(db: Session, org_id: int, staff_ids: Iterable[int]) -> dict[int, int]:
    """Mapa staff_id -> user_id dla osób z aktywnym kontem w aplikacji (do powiadomień)."""
    ids = list(set(staff_ids))
    if not ids:
        return {}
    rows = (
        db.query(StaffMember.id, StaffMember.user_id)
        .filter(
            StaffMember.organization_id == org_id,
            StaffMember.id.in_(ids),
            StaffMember.user_id.isnot(None),
            StaffMember.status.in_(CURRENT_STATUSES),
        )
        .all()
    )
    return {staff_id: user_id for staff_id, user_id in rows}


def get_institution(db: Session, org_id: int) -> Organization:
    organization = db.query(Organization).filter(Organization.id == org_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Instytucja nie istnieje")
    return organization


# --- Uprawnienia w panelu (konta Admin) ---------------------------------------------------------


def is_org_admin(db: Session, admin, org_id: int) -> bool:
    """Superadmin albo właściciel/manager organizacji ma pełny dostęp do instytucji."""
    if admin.role == "superadmin":
        return True
    member = (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == org_id,
            OrganizationMember.admin_id == admin.id,
            OrganizationMember.is_active.is_(True),
        )
        .first()
    )
    return bool(member and member.role in ORG_ADMIN_MEMBER_ROLES)


def admin_roles(db: Session, admin, org_id: int) -> set[str]:
    return staff_roles(staff_for_admin(db, admin.id, org_id))


def require_admin_roles(db: Session, admin, org_id: int, roles: set[str] | None = None) -> None:
    """403, jeśli konto panelu nie ma żadnej z ról (`roles=None`: wystarczy przynależność)."""
    get_institution(db, org_id)
    if is_org_admin(db, admin, org_id):
        return
    staff = staff_for_admin(db, admin.id, org_id)
    if staff is None:
        member = (
            db.query(OrganizationMember)
            .filter(
                OrganizationMember.organization_id == org_id,
                OrganizationMember.admin_id == admin.id,
                OrganizationMember.is_active.is_(True),
            )
            .first()
        )
        if roles is None and member is not None:
            return
        raise HTTPException(status_code=403, detail="Brak dostępu do tej instytucji")
    if roles is not None and not (staff_roles(staff) & roles):
        raise HTTPException(status_code=403, detail="Brak uprawnień do tej operacji")


# --- Zależności FastAPI dla aplikacji mobilnej (konta User) -------------------------------------


def current_staff(user=Depends(get_current_user), db: Session = Depends(get_db)) -> StaffMember:
    """Pracownik zalogowany w aplikacji; 404, gdy konto nie jest powiązane z kartoteką."""
    staff = staff_for_user(db, user.id)
    if staff is None:
        raise HTTPException(status_code=404, detail="To konto nie jest przypisane do żadnej instytucji")
    return staff


def require_staff_roles(*roles: str):
    """Zależność: pracownik z co najmniej jedną z ról, np. `Depends(require_staff_roles("inspector"))`."""
    wanted = set(roles)

    def dependency(staff: StaffMember = Depends(current_staff)) -> StaffMember:
        if wanted and not (staff_roles(staff) & wanted):
            raise HTTPException(status_code=403, detail="Brak uprawnień do tej operacji")
        return staff

    return dependency


def staff_has_role(db: Session, staff_id: int, role: str) -> bool:
    return (
        db.query(StaffRole.id).filter(StaffRole.staff_id == staff_id, StaffRole.role == role).first() is not None
    )
