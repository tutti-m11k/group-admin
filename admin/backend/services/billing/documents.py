from __future__ import annotations

import os
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from models.facility import Facility, FacilityDocument
from utils.object_storage import ObjectNotFoundError, ObjectStorage

ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png"}
MAX_SIZE_BYTES = 15 * 1024 * 1024

MATERIALS_DIR = Path(os.getenv("MATERIALS_DIR", "/materials")).resolve()
DOCUMENTS_DIR = MATERIALS_DIR / "facility_documents"


def _facility_query(db: Session, organization_ids: list[int] | None = None):
    query = db.query(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    return query


def _facility_docs_dir(facility_id: int, *, create: bool = True) -> Path:
    d = DOCUMENTS_DIR / str(facility_id)
    if create:
        d.mkdir(parents=True, exist_ok=True)
    return d


def _document_key(facility_id: int, stored_name: str) -> str:
    if "/" in stored_name:
        return stored_name
    return f"facility-documents/{facility_id}/{stored_name}"


def _to_out(doc: FacilityDocument) -> dict:
    return {"id": doc.id, "filename": doc.filename, "uploaded_at": doc.uploaded_at}


def save_document(facility_id: int, file: UploadFile, db: Session, organization_ids: list[int] | None = None) -> dict:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Nieobsługiwany typ pliku — dozwolone: PDF, DOC, DOCX, JPG, PNG")

    stored_name = f"{uuid.uuid4().hex}{ext}"
    object_key = _document_key(facility_id, stored_name)
    size = 0
    content = bytearray()
    while chunk := file.file.read(1024 * 1024):
        size += len(chunk)
        if size > MAX_SIZE_BYTES:
            raise HTTPException(status_code=400, detail="Plik jest za duży (limit 15MB)")
        content.extend(chunk)

    storage = ObjectStorage()
    storage.put(object_key, bytes(content), file.content_type or "application/octet-stream")
    doc = FacilityDocument(
        facility_id=facility_id,
        filename=Path(file.filename or stored_name).name,
        stored_name=object_key,
    )
    db.add(doc)
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(object_key)
        raise
    db.refresh(doc)
    return _to_out(doc)


def list_documents(facility_id: int, db: Session, organization_ids: list[int] | None = None) -> list[dict]:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")
    return [_to_out(d) for d in facility.documents]


def get_document_for_download(
    document_id: int,
    db: Session,
    organization_ids: list[int] | None = None,
) -> tuple[bytes, str, str | None]:
    query = db.query(FacilityDocument).join(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    doc = query.filter(FacilityDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Dokument nie istnieje")
    storage = ObjectStorage()
    try:
        content = storage.get(_document_key(doc.facility_id, doc.stored_name))
    except ObjectNotFoundError:
        legacy_path = _facility_docs_dir(doc.facility_id, create=False) / Path(doc.stored_name).name
        if not legacy_path.is_file():
            raise HTTPException(status_code=404, detail="Plik nie istnieje")
        content = legacy_path.read_bytes()
    return content, doc.filename, None


def delete_document(document_id: int, db: Session, organization_ids: list[int] | None = None) -> None:
    query = db.query(FacilityDocument).join(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    doc = query.filter(FacilityDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Dokument nie istnieje")
    ObjectStorage().delete(_document_key(doc.facility_id, doc.stored_name))
    legacy_path = _facility_docs_dir(doc.facility_id, create=False) / Path(doc.stored_name).name
    legacy_path.unlink(missing_ok=True)
    db.delete(doc)
    db.commit()
