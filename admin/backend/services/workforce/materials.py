"""Nuty i materiały PDF: upload do prywatnego storage i dostęp wykonawców (kontrakt E)."""

import hashlib
import io
import os
import secrets
from pathlib import Path
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models import Event
from models.institution import InstitutionSection
from models.programs import EventProgramItem
from models.workforce import (
    Engagement,
    EventPosition,
    MaterialAnnotation,
    OrganizationMember,
    PerformerProfile,
    ProductionMaterial,
)
from services.institution.api import staff_for_user
from services.lineups.logic import published_sections_for_staff
from services.programs.sheet import mark_ready
from utils.logger import logger
from utils.object_storage import ObjectNotFoundError, ObjectStorage, private_download_response
from utils.security import get_current_admin, get_current_user

from .router import _audit, _now, _require_org_access
from .schemas import AdminMaterialOut, MaterialAnnotationCreate, MaterialAnnotationOut, PerformerMaterialOut

try:  # pypdf jest opcjonalny: bez niego page_count zostaje pusty.
    from pypdf import PdfReader
except ImportError:  # pragma: no cover - zależy od obrazu
    PdfReader = None


admin_router = APIRouter()
user_router = APIRouter()

MATERIAL_MAX_UPLOAD_MB = int(os.getenv("MATERIAL_MAX_UPLOAD_MB", "50"))
ALL_SECTIONS = {"", "all", "wszyscy"}


def _max_upload_bytes() -> int:
    return MATERIAL_MAX_UPLOAD_MB * 1024 * 1024


def _normalize_section(value: Optional[str]) -> Optional[str]:
    value = (value or "").strip()
    return None if value.casefold() in ALL_SECTIONS else value


def _section_matches(target_section: Optional[str], position: EventPosition) -> bool:
    target = _normalize_section(target_section)
    if target is None:
        return True
    target = target.casefold()
    return any(value and value.strip().casefold() == target for value in (position.title, position.instrument))


def _count_pages(content: bytes) -> Optional[int]:
    if PdfReader is None:
        return None
    try:
        return len(PdfReader(io.BytesIO(content)).pages)
    except Exception:
        logger.warning("Nie udało się policzyć stron PDF", exc_info=True)
        return None


def _aware(value: Optional[datetime]) -> Optional[datetime]:
    # SQLite oddaje daty bez strefy; w API zawsze zwracamy UTC z oznaczeniem strefy.
    return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


def _etag(row: ProductionMaterial) -> Optional[str]:
    return f'"{row.file_sha256}"' if row.file_sha256 else None


def _admin_material_out(row: ProductionMaterial) -> dict:
    return {
        "id": row.id,
        "organization_id": row.organization_id,
        "event_id": row.event_id,
        "file_relpath": row.file_relpath,
        "title": row.title,
        "material_type": row.material_type,
        "target_cast_type": row.target_cast_type,
        "target_section": row.target_section,
        "is_public_to_cast": row.is_public_to_cast,
        "created_at": _aware(row.created_at),
        "original_filename": row.original_filename,
        "file_size": row.file_size,
        "page_count": row.page_count,
        "has_file": bool(row.storage_key),
        "updated_at": _aware(row.updated_at),
    }


def _performer_material_out(row: ProductionMaterial) -> dict:
    return {
        "id": row.id,
        "event_id": row.event_id,
        "title": row.title,
        "material_type": row.material_type,
        "target_section": row.target_section,
        "page_count": row.page_count,
        "updated_at": _aware(row.updated_at),
        "file_etag": _etag(row),
    }


def _admin_organization_ids(db: Session, admin) -> Optional[list[int]]:
    if admin.role == "superadmin":
        return None
    return [
        row.organization_id
        for row in db.query(OrganizationMember.organization_id).filter(
            OrganizationMember.admin_id == admin.id,
            OrganizationMember.is_active.is_(True),
        )
    ]


# --- Panel organizacji ---


@admin_router.get("/materials", response_model=list[AdminMaterialOut])
def list_production_materials(
    event_id: Optional[int] = Query(None),
    target_section: Optional[str] = Query(None),
    material_type: Optional[str] = Query(None),
    organization_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    query = db.query(ProductionMaterial)
    if organization_id:
        _require_org_access(db, admin, organization_id)
        query = query.filter(ProductionMaterial.organization_id == organization_id)
    organization_ids = _admin_organization_ids(db, admin)
    if organization_ids is not None:
        query = query.filter(ProductionMaterial.organization_id.in_(organization_ids or [-1]))
    if event_id:
        query = query.filter(ProductionMaterial.event_id == event_id)
    if target_section:
        query = query.filter(
            (ProductionMaterial.target_section == target_section)
            | (ProductionMaterial.target_section.is_(None))
            | (ProductionMaterial.target_section == "all")
        )
    if material_type:
        query = query.filter(ProductionMaterial.material_type == material_type)
    return [_admin_material_out(row) for row in query.order_by(ProductionMaterial.created_at.desc()).all()]


@admin_router.post("/events/{event_id}/materials", response_model=AdminMaterialOut, status_code=201)
async def upload_event_material(
    event_id: int,
    title: str = Form(..., min_length=2, max_length=255),
    material_type: Literal["score", "part", "other"] = Form("part"),
    target_section: Optional[str] = Form(None),
    is_public_to_cast: bool = Form(True),
    section_id: Optional[int] = Form(None),
    program_item_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    if not event.organization_id:
        raise HTTPException(status_code=409, detail="Wydarzenie nie ma jeszcze organizacji. Najpierw dodaj pozycję obsady.")
    organization_id = event.organization_id
    _require_org_access(db, admin, organization_id)

    if program_item_id is not None and not db.query(EventProgramItem).filter(
        EventProgramItem.id == program_item_id, EventProgramItem.event_id == event_id
    ).first():
        raise HTTPException(status_code=422, detail="Utwór nie należy do programu tego wydarzenia")
    section = _normalize_section(target_section)
    if section_id is not None:
        institution_section = (
            db.query(InstitutionSection)
            .filter(InstitutionSection.id == section_id, InstitutionSection.organization_id == organization_id)
            .first()
        )
        if institution_section is None:
            raise HTTPException(status_code=422, detail="Sekcja nie należy do tej instytucji")
        section = institution_section.name
    elif section is not None:
        positions = db.query(EventPosition).filter(EventPosition.event_id == event_id).all()
        known = {value.strip().casefold() for p in positions for value in (p.title, p.instrument) if value}
        if section.casefold() not in known:
            raise HTTPException(status_code=422, detail="Sekcja docelowa musi odpowiadać pozycji obsady tego koncertu")

    filename = Path(file.filename or "").name or "material.pdf"
    if file.content_type != "application/pdf" or not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Materiał musi być plikiem PDF")
    limit = _max_upload_bytes()
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise HTTPException(status_code=413, detail=f"Maksymalny rozmiar pliku to {MATERIAL_MAX_UPLOAD_MB} MB")
    if not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=415, detail="Plik nie jest prawidłowym dokumentem PDF")

    object_key = f"production-materials/{organization_id}/{event_id}/{secrets.token_hex(16)}.pdf"
    storage = ObjectStorage()
    storage.put(object_key, content, "application/pdf")
    row = ProductionMaterial(
        organization_id=organization_id,
        event_id=event_id,
        file_relpath=object_key,
        storage_key=object_key,
        original_filename=filename,
        content_type="application/pdf",
        file_size=len(content),
        file_sha256=hashlib.sha256(content).hexdigest(),
        page_count=_count_pages(content),
        title=title.strip(),
        material_type=material_type,
        target_cast_type="musician",
        target_section=section,
        section_id=section_id,
        program_item_id=program_item_id,
        is_public_to_cast=is_public_to_cast,
        uploaded_by_admin_id=admin.id,
    )
    db.add(row)
    try:
        db.flush()
        if section_id is not None and program_item_id is not None:
            mark_ready(db, event_id, program_item_id, section_id)
        _audit(
            db,
            "material.uploaded",
            "production_material",
            row.id,
            organization_id,
            admin.id,
            payload={"event_id": event_id, "title": row.title, "target_section": section, "size": len(content)},
        )
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(object_key)
        raise
    db.refresh(row)
    return _admin_material_out(row)


@admin_router.get("/materials/{material_id}/file")
def download_material_admin(material_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(ProductionMaterial).filter(ProductionMaterial.id == material_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Materiał nie istnieje")
    _require_org_access(db, admin, row.organization_id)
    if not row.storage_key:
        raise HTTPException(status_code=404, detail="Materiał nie ma pliku w prywatnym storage")
    try:
        content = ObjectStorage().get(row.storage_key)
    except ObjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Plik nie istnieje") from exc
    return private_download_response(content, row.original_filename or f"material-{row.id}.pdf", "application/pdf")


@admin_router.delete("/materials/{material_id}", status_code=204)
def delete_production_material(material_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    row = db.query(ProductionMaterial).filter(ProductionMaterial.id == material_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Materiał nie istnieje")
    _require_org_access(db, admin, row.organization_id)
    storage_key = row.storage_key
    _audit(db, "material.deleted", "production_material", row.id, row.organization_id, admin.id, payload={"title": row.title})
    db.delete(row)
    db.commit()
    if storage_key:
        try:
            ObjectStorage().delete(storage_key)
        except Exception:
            logger.exception("Nie udało się usunąć pliku materiału %s", storage_key)
    return Response(status_code=204)


# --- Aplikacja wykonawcy ---


def _accepted_positions(db: Session, user_id: int, event_id: Optional[int] = None) -> list[EventPosition]:
    profile = db.query(PerformerProfile).filter(PerformerProfile.user_id == user_id).first()
    if not profile:
        return []
    query = (
        db.query(EventPosition)
        .join(Engagement, Engagement.event_position_id == EventPosition.id)
        .filter(Engagement.performer_id == profile.id, Engagement.status == "accepted")
    )
    if event_id is not None:
        query = query.filter(EventPosition.event_id == event_id)
    return query.all()


def _visible_to(row: ProductionMaterial, positions: list[EventPosition]) -> bool:
    if not row.is_public_to_cast or row.event_id is None or not row.storage_key:
        return False
    return any(
        position.event_id == row.event_id
        and position.organization_id == row.organization_id
        and _section_matches(row.target_section, position)
        for position in positions
    )


def _lineup_sections(db: Session, user_id: int, event_id: Optional[int] = None) -> dict[int, InstitutionSection]:
    """Etatowy muzyk: `{event_id: sekcja}` z opublikowanych składów (MVP-25)."""
    staff = staff_for_user(db, user_id)
    if staff is None:
        return {}
    by_event = published_sections_for_staff(db, staff.id, event_id)
    if not by_event:
        return {}
    sections = {
        section.id: section
        for section in db.query(InstitutionSection).filter(InstitutionSection.id.in_(set(by_event.values()))).all()
    }
    return {event: sections[section_id] for event, section_id in by_event.items() if section_id in sections}


def _visible_to_lineup(row: ProductionMaterial, sections: dict[int, InstitutionSection]) -> bool:
    if not row.is_public_to_cast or row.event_id is None or not row.storage_key:
        return False
    section = sections.get(row.event_id)
    if section is None or section.organization_id != row.organization_id:
        return False
    if row.section_id is not None:
        return row.section_id == section.id
    target = _normalize_section(row.target_section)
    return target is None or target.casefold() == section.name.casefold()


def _performer_material_or_404(db: Session, user, material_id: int) -> ProductionMaterial:
    row = db.query(ProductionMaterial).filter(ProductionMaterial.id == material_id).first()
    if (
        not row
        or row.event_id is None
        or not (
            _visible_to(row, _accepted_positions(db, user.id, row.event_id))
            or _visible_to_lineup(row, _lineup_sections(db, user.id, row.event_id))
        )
    ):
        raise HTTPException(status_code=404, detail="Nie znaleziono materiału")
    return row


@user_router.get("/materials", response_model=list[PerformerMaterialOut])
def list_performer_materials(
    event_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    positions = _accepted_positions(db, user.id, event_id)
    lineup_sections = _lineup_sections(db, user.id, event_id)
    event_ids = {position.event_id for position in positions} | set(lineup_sections)
    if not event_ids:
        return []
    rows = (
        db.query(ProductionMaterial)
        .filter(
            ProductionMaterial.event_id.in_(event_ids),
            ProductionMaterial.is_public_to_cast.is_(True),
            ProductionMaterial.storage_key.isnot(None),
        )
        .order_by(ProductionMaterial.event_id.asc(), ProductionMaterial.created_at.asc(), ProductionMaterial.id.asc())
        .all()
    )
    return [
        _performer_material_out(row)
        for row in rows
        if _visible_to(row, positions) or _visible_to_lineup(row, lineup_sections)
    ]


@user_router.get("/materials/{material_id}/file")
def download_performer_material(
    material_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    row = _performer_material_or_404(db, user, material_id)
    etag = _etag(row)
    headers = {"Cache-Control": "private, no-cache"}
    if etag:
        headers["ETag"] = etag
        if etag in [value.strip() for value in request.headers.get("if-none-match", "").split(",")]:
            return Response(status_code=304, headers=headers)
    try:
        content = ObjectStorage().get(row.storage_key)
    except ObjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Nie znaleziono materiału") from exc
    response = private_download_response(content, row.original_filename or f"material-{row.id}.pdf", "application/pdf")
    response.headers["Content-Disposition"] = response.headers["Content-Disposition"].replace("attachment;", "inline;", 1)
    response.headers.update(headers)
    return response


@user_router.get("/materials/{material_id}/annotations", response_model=list[MaterialAnnotationOut])
def get_material_annotations(
    material_id: int,
    page: int = Query(1, ge=1),
    section: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    _performer_material_or_404(db, user, material_id)
    query = db.query(MaterialAnnotation).filter(
        MaterialAnnotation.material_id == material_id,
        MaterialAnnotation.page_number == page,
    )
    if section:
        query = query.filter(
            ((MaterialAnnotation.layer_type == "section_shared") & (MaterialAnnotation.section == section))
            | (MaterialAnnotation.author_id == user.id)
        )
    else:
        query = query.filter(
            (MaterialAnnotation.layer_type == "section_shared")
            | (MaterialAnnotation.author_id == user.id)
        )
    return query.order_by(MaterialAnnotation.updated_at.asc()).all()


@user_router.post("/materials/{material_id}/annotations", response_model=MaterialAnnotationOut)
def save_material_annotation(
    material_id: int,
    data: MaterialAnnotationCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    _performer_material_or_404(db, user, material_id)
    row = (
        db.query(MaterialAnnotation)
        .filter(
            MaterialAnnotation.material_id == material_id,
            MaterialAnnotation.author_id == user.id,
            MaterialAnnotation.page_number == data.page_number,
            MaterialAnnotation.layer_type == data.layer_type,
        )
        .first()
    )
    now = _now()
    if row:
        row.drawing_data_json = data.drawing_data_json
        row.section = data.section
        row.updated_at = now
    else:
        row = MaterialAnnotation(
            material_id=material_id,
            author_id=user.id,
            author_role="performer",
            page_number=data.page_number,
            layer_type=data.layer_type,
            section=data.section,
            drawing_data_json=data.drawing_data_json,
            created_at=now,
            updated_at=now,
        )
        db.add(row)

    db.commit()
    db.refresh(row)
    return row
