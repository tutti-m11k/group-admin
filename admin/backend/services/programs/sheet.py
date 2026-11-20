"""Wymagania nutowe (MVP-15): które sekcje potrzebują nut do którego utworu i czy są gotowe.

Komórki tabeli to utwory programu × sekcje z wymaganiem składu. Wgranie PDF dla
komórki (`materials.py`) oznacza ją jako gotową.
"""

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Event
from models.programs import EventSectionRequirement, EventSheetRequirement
from models.workforce import ProductionMaterial
from services.institution.api import admin_roles, is_org_admin, list_sections

SHEET_EDITORS = {"librarian", "inspector", "director"}


def can_edit_sheet(db: Session, admin, event: Event) -> bool:
    if event.organization_id is None:
        return False
    if is_org_admin(db, admin, event.organization_id):
        return True
    return bool(admin_roles(db, admin, event.organization_id) & SHEET_EDITORS)


def _required_sections(db: Session, event: Event) -> list[dict]:
    required = {
        row.section_id
        for row in db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event.id).all()
        if row.required_count > 0
    }
    return [
        {"id": section["id"], "name": section["name"]}
        for section in list_sections(db, event.organization_id)
        if section["id"] in required
    ]


def sheet_out(db: Session, event: Event, editable: bool) -> dict:
    if event.organization_id is None:
        raise HTTPException(status_code=422, detail="Wydarzenie nie jest przypisane do instytucji")
    sections = _required_sections(db, event)
    stored = {
        (row.program_item_id, row.section_id): row
        for row in db.query(EventSheetRequirement).filter(EventSheetRequirement.event_id == event.id).all()
    }
    materials: dict[tuple[int, int], list[dict]] = {}
    for row in (
        db.query(ProductionMaterial)
        .filter(ProductionMaterial.event_id == event.id, ProductionMaterial.program_item_id.isnot(None))
        .order_by(ProductionMaterial.created_at)
        .all()
    ):
        materials.setdefault((row.program_item_id, row.section_id), []).append(
            {"id": row.id, "title": row.title, "page_count": row.page_count, "has_file": bool(row.storage_key)}
        )
    items = sorted(event.program_items, key=lambda item: item.position)
    cells = []
    for item in items:
        for section in sections:
            row = stored.get((item.id, section["id"]))
            if row is None:
                continue
            cells.append(
                {
                    "program_item_id": item.id,
                    "section_id": section["id"],
                    "parts_count": row.parts_count,
                    "notes": row.notes,
                    "status": row.status,
                    "materials": materials.get((item.id, section["id"]), []),
                }
            )
    return {
        "event_id": event.id,
        "program_items": [
            {"id": item.id, "position": item.position, "composer": item.composer, "title": item.title} for item in items
        ],
        "sections": sections,
        "cells": cells,
        "missing_count": sum(1 for cell in cells if cell["status"] == "missing"),
        "can_edit": editable,
    }


def replace_sheet(db: Session, event: Event, items) -> Event:
    program_ids = {item.id for item in event.program_items}
    section_ids = {section["id"] for section in _required_sections(db, event)}
    wanted = {}
    for item in items:
        if item.program_item_id not in program_ids:
            raise HTTPException(status_code=422, detail="Utwór nie należy do programu tego wydarzenia")
        if item.section_id not in section_ids:
            raise HTTPException(status_code=422, detail="Sekcja nie ma wymagania składu na to wydarzenie")
        key = (item.program_item_id, item.section_id)
        if key in wanted:
            raise HTTPException(status_code=422, detail="Utwór i sekcja występują na liście więcej niż raz")
        wanted[key] = item

    for row in db.query(EventSheetRequirement).filter(EventSheetRequirement.event_id == event.id).all():
        item = wanted.pop((row.program_item_id, row.section_id), None)
        if item is None or item.parts_count == 0:
            db.delete(row)
        else:
            row.parts_count = item.parts_count
            row.notes = item.notes
            row.status = item.status
    for (program_item_id, section_id), item in wanted.items():
        if item.parts_count > 0:
            db.add(
                EventSheetRequirement(
                    event_id=event.id,
                    program_item_id=program_item_id,
                    section_id=section_id,
                    parts_count=item.parts_count,
                    notes=item.notes,
                    status=item.status,
                )
            )
    db.commit()
    db.refresh(event)
    return event


def mark_ready(db: Session, event_id: int, program_item_id: int, section_id: int) -> None:
    """Wgrane nuty komórki: wymaganie istnieje i jest gotowe. Nie robi commita."""
    row = (
        db.query(EventSheetRequirement)
        .filter(
            EventSheetRequirement.event_id == event_id,
            EventSheetRequirement.program_item_id == program_item_id,
            EventSheetRequirement.section_id == section_id,
        )
        .first()
    )
    if row is None:
        db.add(
            EventSheetRequirement(
                event_id=event_id, program_item_id=program_item_id, section_id=section_id, parts_count=1, status="ready"
            )
        )
    else:
        row.status = "ready"
