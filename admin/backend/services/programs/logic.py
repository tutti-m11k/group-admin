from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Event
from models.programs import EventProgramItem, EventSectionRequirement
from models.workforce import OrganizationMember, ProductionMaterial
from services.institution.api import admin_roles, is_org_admin, list_sections, staff_for_admin
from services.lineups.logic import sync_lineups_with_requirements

# Właściciel/manager organizacji i superadmin mają dostęp zawsze (`is_org_admin`).
PROGRAM_EDITORS = {"inspector", "artistic_director", "director"}


def _belongs_to(db: Session, admin, org_id: int) -> bool:
    member = (
        db.query(OrganizationMember.id)
        .filter(
            OrganizationMember.organization_id == org_id,
            OrganizationMember.admin_id == admin.id,
            OrganizationMember.is_active.is_(True),
        )
        .first()
    )
    return member is not None or staff_for_admin(db, admin.id, org_id) is not None


def get_event_for_admin(db: Session, admin, event_id: int) -> Event:
    """Wydarzenie widoczne dla konta panelu; 404 także dla wydarzeń innej organizacji."""
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    if admin.role == "superadmin":
        return event
    if event.organization_id is None or not _belongs_to(db, admin, event.organization_id):
        raise HTTPException(status_code=404, detail="Event not found")
    return event


def can_edit(db: Session, admin, event: Event) -> bool:
    """Wydarzenia sezonu: role z kartoteki. Wydarzenia bez sezonu: każdy członek organizacji."""
    if admin.role == "superadmin":
        return True
    if not event.season_id:
        return True
    if is_org_admin(db, admin, event.organization_id):
        return True
    return bool(admin_roles(db, admin, event.organization_id) & PROGRAM_EDITORS)


def require_edit(db: Session, admin, event: Event) -> None:
    if not can_edit(db, admin, event):
        raise HTTPException(status_code=403, detail="Brak uprawnień do tej operacji")


def program_out(event: Event, editable: bool) -> dict:
    items = sorted(event.program_items, key=lambda item: item.position)
    return {
        "event_id": event.id,
        "items": [
            {
                "id": item.id,
                "position": item.position,
                "composer": item.composer,
                "title": item.title,
                "duration_min": item.duration_min,
                "notes": item.notes,
            }
            for item in items
        ],
        "total_duration_min": sum(item.duration_min or 0 for item in items),
        "can_edit": editable,
    }


def _program_summary(items) -> str | None:
    lines = [f"{item.composer} – {item.title}" if item.composer else item.title for item in items]
    return "\n".join(lines) or None


def replace_program(db: Session, event: Event, items) -> Event:
    """Zastępuje program. `events.program` dostaje skrót tekstowy dla widoków, które czytają tylko tekst."""
    existing = {row.id: row for row in event.program_items}
    for position, item in enumerate(items, start=1):
        row = existing.pop(item.id, None) if item.id is not None else None
        if row is None:
            row = EventProgramItem()
            event.program_items.append(row)
        row.position = position
        row.composer = item.composer
        row.title = item.title
        row.duration_min = item.duration_min
        row.notes = item.notes
    if existing:
        db.query(ProductionMaterial).filter(ProductionMaterial.program_item_id.in_(list(existing))).update(
            {ProductionMaterial.program_item_id: None}, synchronize_session=False
        )
    for row in existing.values():
        event.program_items.remove(row)
    event.program = _program_summary(items)
    db.commit()
    db.refresh(event)
    return event


def _orchestra_sections(db: Session, event: Event) -> list[dict]:
    if event.organization_id is None:
        raise HTTPException(status_code=422, detail="Wydarzenie nie jest przypisane do instytucji")
    return [section for section in list_sections(db, event.organization_id) if section["kind"] == "orchestra"]


def requirements_out(db: Session, event: Event, editable: bool) -> dict:
    stored = {row.section_id: row for row in event.section_requirements}
    items = []
    for section in _orchestra_sections(db, event):
        row = stored.get(section["id"])
        items.append(
            {
                "section_id": section["id"],
                "section_name": section["name"],
                "sort_order": section["sort_order"],
                "staff_count": section["staff_count"],
                "required_count": row.required_count if row else 0,
                "notes": row.notes if row else None,
            }
        )
    return {
        "event_id": event.id,
        "organization_id": event.organization_id,
        "items": items,
        "total_required": sum(item["required_count"] for item in items),
        "can_edit": editable,
    }


def replace_requirements(db: Session, event: Event, items) -> Event:
    section_ids = {section["id"] for section in _orchestra_sections(db, event)}
    wanted: dict[int, object] = {}
    for item in items:
        if item.section_id not in section_ids:
            raise HTTPException(status_code=422, detail="Sekcja nie należy do orkiestry tej instytucji")
        if item.section_id in wanted:
            raise HTTPException(status_code=422, detail="Sekcja występuje na liście więcej niż raz")
        wanted[item.section_id] = item

    # Aktualizacja w miejscu zamiast usuń-i-dodaj: unikalność (event_id, section_id) sprawdzana jest przy flush.
    for row in list(event.section_requirements):
        item = wanted.pop(row.section_id, None)
        if item is None or item.required_count == 0:
            event.section_requirements.remove(row)
        else:
            row.required_count = item.required_count
            row.notes = item.notes
    for section_id, item in wanted.items():
        if item.required_count > 0:
            event.section_requirements.append(
                EventSectionRequirement(section_id=section_id, required_count=item.required_count, notes=item.notes)
            )
    db.flush()
    sync_lineups_with_requirements(db, event)
    db.commit()
    db.refresh(event)
    return event
