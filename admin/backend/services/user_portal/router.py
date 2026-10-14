from __future__ import annotations
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_user, get_current_user_allowing_query_token
from services.calendar_management.schemas import EventOut
from services.announcement_service.schemas import AnnouncementOut
from services.calendar_management.logic import get_next_event_for_facility, get_next_concert_event
from services.admin_materials.logic import list_materials, get_material_path
from services.admin_materials.streaming import stream_file_response
from services.admin_materials.schemas import MaterialsResponse
from .schemas import FacilityRequest
from .logic import announcements_for_user
from utils.rate_limit import rate_limit
from config import RATE_LIMIT_LIST_PER_MIN, RATE_LIMIT_DOWNLOAD_PER_MIN

router = APIRouter(prefix="/users", tags=["User Data"])


@router.post("/next-event", response_model=Optional[EventOut], dependencies=[Depends(rate_limit(120, 60, scope="user_next_event"))])
def get_next_event(data: FacilityRequest, db: Session = Depends(get_db)):
    return get_next_event_for_facility(data.facility_code, db)


@router.get("/next-concert", response_model=Optional[EventOut], dependencies=[Depends(rate_limit(120, 60, scope="user_next_concert"))])
def get_next_concert(db: Session = Depends(get_db)):
    return get_next_concert_event(db)


@router.get("/announcements", response_model=list[AnnouncementOut], dependencies=[Depends(rate_limit(120, 60, scope="user_announcements"))])
def get_user_announcements(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return announcements_for_user(user, db)


@router.get("/materials", response_model=MaterialsResponse, dependencies=[Depends(rate_limit(RATE_LIMIT_LIST_PER_MIN, 60, scope="user_list_materials"))])
def get_user_materials(
    q: str = "",
    type: str = Query("any", pattern=r"^(any|audio|video|doc|image|other)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    user=Depends(get_current_user),
):
    """List available downloadable materials for users."""
    return list_materials(q=q, type=type, page=page, page_size=page_size)


@router.get("/materials/{filepath:path}", dependencies=[Depends(rate_limit(RATE_LIMIT_DOWNLOAD_PER_MIN, 60, scope="user_get_material"))])
def get_user_material(
    request: Request,
    filepath: str,
    download: bool = False,
    user=Depends(get_current_user_allowing_query_token),
):
    """Serve a material file for a user.

    The ``path`` converter enables accessing files within nested directories.
    Set ``download=true`` to force the *Content-Disposition* header so that the
    browser treats the file as an attachment. When ``download`` is ``false`` the
    file can be displayed inline for preview purposes.
    """
    path = get_material_path(filepath)
    return stream_file_response(request, path, as_attachment=bool(download))
