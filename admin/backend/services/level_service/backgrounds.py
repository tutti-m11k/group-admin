from __future__ import annotations
import os
import shutil
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_SIZE_BYTES = 10 * 1024 * 1024

MATERIALS_DIR = Path(os.getenv("MATERIALS_DIR", "/materials")).resolve()
BACKGROUNDS_DIR = MATERIALS_DIR / "level_backgrounds"


def _ensure_dir() -> None:
    BACKGROUNDS_DIR.mkdir(parents=True, exist_ok=True)


def save_level_background(file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Nieobsługiwany typ pliku — dozwolone: JPG, PNG, WEBP")

    _ensure_dir()
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = BACKGROUNDS_DIR / filename
    size = 0
    with dest.open("wb") as buffer:
        while chunk := file.file.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_SIZE_BYTES:
                buffer.close()
                dest.unlink(missing_ok=True)
                raise HTTPException(status_code=400, detail="Plik jest za duży (limit 10MB)")
            buffer.write(chunk)

    return f"/api/levels/backgrounds/{filename}"


def get_level_background_path(filename: str) -> Path:
    safe_name = Path(filename).name
    path = (BACKGROUNDS_DIR / safe_name).resolve()
    if BACKGROUNDS_DIR.resolve() not in path.parents or not path.is_file():
        raise HTTPException(status_code=404, detail="Plik nie istnieje")
    return path
