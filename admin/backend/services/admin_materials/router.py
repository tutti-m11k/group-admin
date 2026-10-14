import mimetypes
from typing import Optional
from fastapi import APIRouter, Request, UploadFile, File, Form, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from database import get_db
from services.admin_materials.streaming import stream_file_response
from utils.security import get_current_admin
from .logic import (
    save_material,
    list_materials,
    get_material_path,
    delete_material,
    rename_material,
    move_material,
    create_folder,
    delete_folder,
    organization_materials_dir,
)
from utils.rate_limit import rate_limit
from config import RATE_LIMIT_LIST_PER_MIN, RATE_LIMIT_DOWNLOAD_PER_MIN
from utils.tenancy import resolve_organization_id
from .schemas import (
    MaterialUploadResponse,
    MaterialsResponse,
    MaterialDeleteResponse,
    MaterialRenameRequest,
    MaterialRenameResponse,
    MaterialMoveRequest,
    FolderCreateRequest,
    FolderCreateResponse,
)


router = APIRouter(prefix="/admin", tags=["Admin Materials"])


def _materials_base(db: Session, admin, organization_id: int | None, *, write: bool = False):
    resolved_id = resolve_organization_id(
        db,
        admin,
        organization_id,
        roles={"owner", "manager"} if write else None,
    )
    return organization_materials_dir(resolved_id)


@router.post("/materials/upload", response_model=MaterialUploadResponse, dependencies=[Depends(rate_limit(60, 60, scope="admin_upload"))])
def upload_material(
    file: UploadFile = File(...),
    folder: str = Form(""),
    organization_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return save_material(file, folder=folder, base_dir=_materials_base(db, admin, organization_id, write=True))


@router.get("/materials", response_model=MaterialsResponse, dependencies=[Depends(rate_limit(RATE_LIMIT_LIST_PER_MIN, 60, scope="admin_list_materials"))])
def get_materials(
    q: str = "",
    type: str = Query("any", pattern=r"^(any|audio|video|doc|image|other)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    path: Optional[str] = Query(None, description="Katalog do przeglądania; pominięcie zwraca płaską listę wszystkich plików"),
    organization_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return list_materials(q=q, type=type, page=page, page_size=page_size, path=path, base_dir=_materials_base(db, admin, organization_id))


@router.post("/materials/folders", response_model=FolderCreateResponse, dependencies=[Depends(rate_limit(30, 60, scope="admin_create_folder"))])
def create_material_folder(
    request: FolderCreateRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return create_folder(request.parent, request.name, _materials_base(db, admin, request.organization_id, write=True))


@router.delete("/materials/folders/{folderpath:path}", dependencies=[Depends(rate_limit(30, 60, scope="admin_delete_folder"))])
def remove_material_folder(folderpath: str, organization_id: Optional[int] = Query(None), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_folder(folderpath, _materials_base(db, admin, organization_id, write=True))


@router.post("/materials/move", response_model=MaterialRenameResponse, dependencies=[Depends(rate_limit(60, 60, scope="admin_move_material"))])
def move_material_route(
    request: MaterialMoveRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    """Move a material into a different folder (e.g. via drag & drop)."""
    return move_material(request.filepath, request.folder, _materials_base(db, admin, request.organization_id, write=True))


@router.get("/materials/{filepath:path}", dependencies=[Depends(rate_limit(RATE_LIMIT_DOWNLOAD_PER_MIN, 60, scope="admin_get_material"))])
def download_material(
    request: Request,
    filepath: str,
    download: bool = True,
    organization_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    path = get_material_path(filepath, _materials_base(db, admin, organization_id))
    # Streaming z pełnym wsparciem Range (206) + prawidłowe nagłówki
    return stream_file_response(request, path, as_attachment=bool(download))


@router.delete("/materials/{filepath:path}", response_model=MaterialDeleteResponse, dependencies=[Depends(rate_limit(60, 60, scope="admin_delete_material"))])
def remove_material(filepath: str, organization_id: Optional[int] = Query(None), db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    """Remove a material by its relative path."""
    return delete_material(filepath, _materials_base(db, admin, organization_id, write=True))


@router.patch("/materials/{filepath:path}", response_model=MaterialRenameResponse, dependencies=[Depends(rate_limit(60, 60, scope="admin_rename_material"))])
def rename_material_route(
    filepath: str,
    request: MaterialRenameRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    """Rename a material by its relative path."""
    return rename_material(filepath, request.new_name, _materials_base(db, admin, request.organization_id, write=True))
