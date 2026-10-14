from __future__ import annotations
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin
from utils.tenancy import admin_organization_ids, resolve_organization_id
from .schemas import AnnouncementCreate, AnnouncementUpdate, AnnouncementOut
from .logic import (
    create_announcement,
    delete_announcement,
    get_announcement,
    get_announcements,
    update_announcement,
)

router = APIRouter(prefix="/admin", tags=["Announcements"])

@router.post("/add-announcement", response_model=AnnouncementOut)
def add_ann(data: AnnouncementCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    organization_id = resolve_organization_id(db, admin, data.organization_id, roles={"owner", "manager"})
    return create_announcement(data.model_copy(update={"organization_id": organization_id}), db)

@router.get("/announcements", response_model=list[AnnouncementOut])
def list_anns(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_announcements(db, admin_organization_ids(db, admin))

@router.get("/announcements/{ann_id}", response_model=AnnouncementOut)
def single_ann(ann_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return get_announcement(ann_id, db, admin_organization_ids(db, admin))

@router.put("/announcements/{ann_id}", response_model=AnnouncementOut)
def edit_ann(ann_id: int, data: AnnouncementUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return update_announcement(ann_id, data, db, admin_organization_ids(db, admin, {"owner", "manager"}))

@router.delete("/announcements/{ann_id}")
def remove_ann(ann_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_announcement(ann_id, db, admin_organization_ids(db, admin, {"owner", "manager"}))
