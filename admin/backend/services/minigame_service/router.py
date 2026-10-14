from __future__ import annotations
import os
from pathlib import Path
import uuid
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import get_db
from models.minigames import SkySymphonyLevel, AngryInstrumentsLevel
from utils.security import get_current_admin
from .audio_utils import get_mp3_duration
from .schemas import (
    AudioUploadResponse,
    ImageUploadResponse,
    SkySymphonyLevelCreate,
    SkySymphonyLevelUpdate,
    SkySymphonyLevelOut,
    AngryInstrumentsLevelCreate,
    AngryInstrumentsLevelUpdate,
    AngryInstrumentsLevelOut,
)


MATERIALS_DIR = Path(os.getenv("MATERIALS_DIR", "./materials")).resolve()
AUDIO_DIR = MATERIALS_DIR / "audio"
IMAGE_DIR = MATERIALS_DIR / "images"

def _ensure_audio_dir() -> Path:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    return AUDIO_DIR

def _ensure_image_dir() -> Path:
    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    return IMAGE_DIR

# Public router for minigames API (v1)
v1_public_router = APIRouter(prefix="/api/v1/minigames", tags=["Minigames Public API"])

# Admin router for managing minigame levels
admin_router = APIRouter(prefix="/admin/minigames", tags=["Minigames Admin API"])



# ==========================================
# PUBLIC ENDPOINTS FOR FLUTTER APP
# ==========================================

DEFAULT_SKY_LEVELS = []


def seed_sky_symphony_if_empty(db: Session):
    pass

@v1_public_router.get("/sky-symphony/levels", response_model=List[SkySymphonyLevelOut])
def get_sky_symphony_levels(db: Session = Depends(get_db)):
    levels = db.query(SkySymphonyLevel).filter(SkySymphonyLevel.status == "published").all()
    return levels



@v1_public_router.get("/angry-instruments/levels", response_model=List[AngryInstrumentsLevelOut])
def get_angry_instruments_levels(db: Session = Depends(get_db)):
    levels = db.query(AngryInstrumentsLevel).filter(AngryInstrumentsLevel.status == "published").all()
    return levels


@v1_public_router.get("/audio/{filename}")
def get_audio_file(filename: str):
    safe_name = Path(filename).name
    path = (AUDIO_DIR / safe_name).resolve()
    if AUDIO_DIR.resolve() not in path.parents or not path.is_file():
        raise HTTPException(status_code=404, detail="Plik audio nie istnieje")
    return FileResponse(path, media_type="audio/mpeg")


@v1_public_router.get("/image/{filename}")
def get_image_file(filename: str):
    safe_name = Path(filename).name
    path = (IMAGE_DIR / safe_name).resolve()
    if IMAGE_DIR.resolve() not in path.parents or not path.is_file():
        raise HTTPException(status_code=404, detail="Plik graficzny nie istnieje")
    return FileResponse(path)


SPRITES_DIR = MATERIALS_DIR / "sprites"

@v1_public_router.get("/sprites/{filepath:path}")
def get_sprite_file(filepath: str):
    path = (SPRITES_DIR / filepath).resolve()
    if SPRITES_DIR.resolve() not in path.parents or not path.is_file():
        raise HTTPException(status_code=404, detail="Plik duszka/sprite'a nie istnieje")
    return FileResponse(path, media_type="image/png")


@v1_public_router.get("/tileset/catalog")
def get_tileset_catalog():
    angry_dir = SPRITES_DIR / "angry_instruments"
    sprites = []
    if angry_dir.exists():
        for f in sorted(angry_dir.glob("*.png")):
            sprites.append({
                "filename": f.name,
                "name": f.stem.replace("_", " ").title(),
                "url": f"/api/v1/minigames/sprites/angry_instruments/{f.name}",
                "category": "background" if f.name.startswith("bg_") else ("ground" if f.name.startswith("ground_") else "prop")
            })

    return {
        "pack_name": "Pixel Adventure & Village Props Tileset",
        "total_sprites": len(sprites),
        "sprites": sprites
    }




# ==========================================
# ADMIN ENDPOINTS - SKY SYMPHONY
# ==========================================

@admin_router.get("/sky-symphony/levels", response_model=List[SkySymphonyLevelOut])
def admin_list_sky_symphony_levels(
    db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    seed_sky_symphony_if_empty(db)
    return db.query(SkySymphonyLevel).all()


@admin_router.get("/sky-symphony/levels/{level_id}", response_model=SkySymphonyLevelOut)
def admin_get_sky_symphony_level(
    level_id: str, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    level = db.query(SkySymphonyLevel).filter(SkySymphonyLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")
    return level


@admin_router.post("/sky-symphony/levels", response_model=SkySymphonyLevelOut, status_code=status.HTTP_201_CREATED)
def admin_create_sky_symphony_level(
    payload: SkySymphonyLevelCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    existing = db.query(SkySymphonyLevel).filter(SkySymphonyLevel.id == payload.id).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Poziom o ID '{payload.id}' już istnieje")

    level_data = payload.model_dump()
    # Serialize pattern_items to json list dicts
    level_data["pattern_items"] = [item.model_dump() if hasattr(item, "model_dump") else item for item in payload.pattern_items]

    level = SkySymphonyLevel(**level_data)
    db.add(level)
    db.commit()
    db.refresh(level)
    return level


@admin_router.put("/sky-symphony/levels/{level_id}", response_model=SkySymphonyLevelOut)
def admin_update_sky_symphony_level(
    level_id: str,
    payload: SkySymphonyLevelUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    level = db.query(SkySymphonyLevel).filter(SkySymphonyLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")

    update_data = payload.model_dump(exclude_unset=True)
    if "pattern_items" in update_data and update_data["pattern_items"] is not None:
        update_data["pattern_items"] = [
            item.model_dump() if hasattr(item, "model_dump") else item
            for item in payload.pattern_items
        ]

    for key, value in update_data.items():
        setattr(level, key, value)

    db.commit()
    db.refresh(level)
    return level


@admin_router.delete("/sky-symphony/levels/{level_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_sky_symphony_level(
    level_id: str, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    level = db.query(SkySymphonyLevel).filter(SkySymphonyLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")

    db.delete(level)
    db.commit()



@admin_router.post("/sky-symphony/audio/upload", response_model=AudioUploadResponse)
def admin_upload_sky_symphony_audio(
    file: UploadFile = File(...), admin=Depends(get_current_admin)
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in [".mp3", ".wav", ".ogg", ".m4a", ".aac"]:
        raise HTTPException(status_code=400, detail="Nieobsługiwany format audio — dozwolone: MP3, WAV, OGG, M4A")

    target_dir = _ensure_audio_dir()
    clean_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = target_dir / clean_filename

    size = 0
    with dest_path.open("wb") as buffer:
        while chunk := file.file.read(1024 * 1024):
            size += len(chunk)
            if size > 50 * 1024 * 1024:  # 50MB limit
                buffer.close()
                dest_path.unlink(missing_ok=True)
                raise HTTPException(status_code=400, detail="Plik jest za duży (limit 50MB)")
            buffer.write(chunk)

    duration = get_mp3_duration(str(dest_path))
    audio_url = f"/api/v1/minigames/audio/{clean_filename}"

    return AudioUploadResponse(audio_url=audio_url, duration_seconds=duration)


# ==========================================
# ADMIN ENDPOINTS - ANGRY INSTRUMENTS
# ==========================================

@admin_router.get("/angry-instruments/levels", response_model=List[AngryInstrumentsLevelOut])
def admin_list_angry_instruments_levels(
    db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    return db.query(AngryInstrumentsLevel).all()


@admin_router.get("/angry-instruments/levels/{level_id}", response_model=AngryInstrumentsLevelOut)
def admin_get_angry_instruments_level(
    level_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    level = db.query(AngryInstrumentsLevel).filter(AngryInstrumentsLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")
    return level


@admin_router.post("/angry-instruments/levels", response_model=AngryInstrumentsLevelOut, status_code=status.HTTP_201_CREATED)
def admin_create_angry_instruments_level(
    payload: AngryInstrumentsLevelCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    level_data = payload.model_dump()
    if "slingshot" in level_data and hasattr(payload.slingshot, "model_dump"):
        level_data["slingshot"] = payload.slingshot.model_dump()
    level_data["blocks"] = [
        b.model_dump() if hasattr(b, "model_dump") else b for b in payload.blocks
    ]

    level = AngryInstrumentsLevel(**level_data)
    db.add(level)
    db.commit()
    db.refresh(level)
    return level


@admin_router.put("/angry-instruments/levels/{level_id}", response_model=AngryInstrumentsLevelOut)
def admin_update_angry_instruments_level(
    level_id: int,
    payload: AngryInstrumentsLevelUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    level = db.query(AngryInstrumentsLevel).filter(AngryInstrumentsLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")

    update_data = payload.model_dump(exclude_unset=True)
    if "slingshot" in update_data and update_data["slingshot"] is not None:
        if hasattr(payload.slingshot, "model_dump"):
            update_data["slingshot"] = payload.slingshot.model_dump()
    if "blocks" in update_data and update_data["blocks"] is not None:
        update_data["blocks"] = [
            b.model_dump() if hasattr(b, "model_dump") else b for b in payload.blocks
        ]

    for key, value in update_data.items():
        setattr(level, key, value)

    db.commit()
    db.refresh(level)
    return level


@admin_router.delete("/angry-instruments/levels/{level_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_angry_instruments_level(
    level_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    level = db.query(AngryInstrumentsLevel).filter(AngryInstrumentsLevel.id == level_id).first()
    if not level:
        raise HTTPException(status_code=404, detail="Poziom nie został znaleziony")

    db.delete(level)
    db.commit()


@admin_router.post("/angry-instruments/image/upload", response_model=ImageUploadResponse)
def admin_upload_angry_instruments_image(
    file: UploadFile = File(...), admin=Depends(get_current_admin)
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(status_code=400, detail="Nieobsługiwany format graficzny — dozwolone: JPG, PNG, WEBP")

    target_dir = _ensure_image_dir()
    clean_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = target_dir / clean_filename

    size = 0
    with dest_path.open("wb") as buffer:
        while chunk := file.file.read(1024 * 1024):
            size += len(chunk)
            if size > 20 * 1024 * 1024:  # 20MB limit
                buffer.close()
                dest_path.unlink(missing_ok=True)
                raise HTTPException(status_code=400, detail="Plik graficzny jest za duży (limit 20MB)")
            buffer.write(chunk)

    image_url = f"/api/v1/minigames/image/{clean_filename}"
    return ImageUploadResponse(image_url=image_url)

