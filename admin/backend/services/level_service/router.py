from __future__ import annotations
from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import config
from database import get_db
from utils.security import get_current_admin
from .backgrounds import get_level_background_path, save_level_background
from .schemas import LevelBackgroundUploadResponse, LevelCreate, LevelOut, LevelPublicOut, LevelUpdate
from .logic import create_level, delete_level, get_level, list_levels, list_published_levels, update_level

router = APIRouter(prefix="/admin/levels", tags=["Game Levels"])
public_router = APIRouter(prefix="/api/levels", tags=["Game Levels Public"])


def _to_out(record) -> LevelOut:
    return LevelOut.model_validate(record)


def _verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != config.GAME_API_KEY:
        raise HTTPException(status_code=403, detail="Nieprawidłowy klucz API")


@router.get("", response_model=list[LevelOut])
def admin_list_levels(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    items = list_levels(db)
    return [_to_out(item) for item in items]


@router.post("/backgrounds/upload", response_model=LevelBackgroundUploadResponse)
def admin_upload_level_background(
    file: UploadFile = File(...), admin=Depends(get_current_admin)
):
    url = save_level_background(file)
    return LevelBackgroundUploadResponse(url=url)


@router.get("/{level_id}", response_model=LevelOut)
def admin_get_level(
    level_id: str, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    record = get_level(level_id, db)
    return _to_out(record)


@router.post("", response_model=LevelOut, status_code=status.HTTP_201_CREATED)
def admin_create_level(
    payload: LevelCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    record = create_level(payload, db)
    return _to_out(record)


@router.put("/{level_id}", response_model=LevelOut)
def admin_update_level(
    level_id: str,
    payload: LevelUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    record = update_level(level_id, payload, db)
    return _to_out(record)


@router.delete("/{level_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_level(
    level_id: str, db: Session = Depends(get_db), _=Depends(get_current_admin)
):
    delete_level(level_id, db)


# --- Publiczne endpointy dla Unity ---

# No API-key check here — this just serves a static background image, and
# the Flutter/Flame game client can't as easily attach a custom header to a
# plain image request the way it does for the JSON endpoints below.
@public_router.get("/backgrounds/{filename}")
def public_get_level_background(filename: str):
    path = get_level_background_path(filename)
    return FileResponse(path)


@public_router.get("", response_model=list[LevelPublicOut])
def public_list_levels(db: Session = Depends(get_db), _=Depends(_verify_api_key)):
    items = list_published_levels(db)
    return [LevelPublicOut.model_validate(item) for item in items]


@public_router.get("/{level_id}", response_model=LevelOut)
def public_get_level(
    level_id: str, db: Session = Depends(get_db), _=Depends(_verify_api_key)
):
    record = get_level(level_id, db)
    if record.status != "published":
        raise HTTPException(status_code=404, detail="Poziom nie istnieje")
    return _to_out(record)
