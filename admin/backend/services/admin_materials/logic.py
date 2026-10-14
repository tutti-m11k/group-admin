from __future__ import annotations
import os
import shutil
import mimetypes
import hashlib
from pathlib import Path
from typing import Optional
from datetime import datetime, timezone
from fastapi import UploadFile, HTTPException
from utils.logger import logger
from .schemas import MaterialItem, MaterialsResponse, FolderItem

ALLOWED_EXTENSIONS = {".mp4", ".mov", ".pdf", ".doc", ".docx", ".jpg", ".jpeg", ".png", ".mp3", ".wav"}
MATERIALS_DIR = Path(os.getenv("MATERIALS_DIR", "/materials")).resolve()


def _root(base_dir: Path | None = None) -> Path:
    return (base_dir or MATERIALS_DIR).resolve()


def organization_materials_dir(organization_id: int | None) -> Path:
    if organization_id is None:
        return _root()
    configured = os.getenv("ORGANIZATION_MATERIALS_DIR")
    tenant_root = Path(configured).resolve() if configured else _root().parent / f"{_root().name}_organizations"
    return tenant_root / str(organization_id)


def _ensure_dir(base_dir: Path | None = None) -> None:
    _root(base_dir).mkdir(parents=True, exist_ok=True)


def _sanitize_filename(name: str) -> str:
    # Keep base name only; strip any path components
    return Path(name).name


def _sanitize_folder_path(path: str) -> str:
    """Normalize a user-supplied folder path into safe '/'-joined segments."""
    if not path:
        return ""
    segments = [Path(seg).name for seg in path.replace("\\", "/").split("/") if seg not in ("", ".", "..")]
    return "/".join(segments)


def _resolve_under_base(base: Path, user_path: str) -> Path:
    # Resolve the path and ensure it stays under base to prevent traversal
    base_resolved = base.resolve()
    target = (base / user_path).resolve()
    try:
        common = os.path.commonpath([str(base_resolved), str(target)])
    except ValueError:
        # Different drives on Windows or invalid path
        raise HTTPException(status_code=400, detail="Nieprawidłowa ścieżka pliku")
    if common != str(base_resolved):
        raise HTTPException(status_code=400, detail="Niedozwolona ścieżka pliku")
    return target


def save_material(file: UploadFile, folder: str = "", base_dir: Path | None = None) -> dict:
    safe_name = _sanitize_filename(file.filename or "")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Nieobsługiwany typ pliku")

    safe_folder = _sanitize_folder_path(folder)
    root = _root(base_dir)
    _ensure_dir(root)
    dest_dir = _resolve_under_base(root, safe_folder) if safe_folder else root
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = _resolve_under_base(root, f"{safe_folder}/{safe_name}" if safe_folder else safe_name)
    with dest.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    logger.info("Uploaded material: %s", _relpath_safe(dest, root))
    return {"filename": safe_name}


def _relpath_safe(p: Path, base_dir: Path | None = None) -> str:
    return str(p.relative_to(_root(base_dir))).replace("\\", "/")


def _file_id(p: Path, base_dir: Path | None = None) -> str:
    return hashlib.sha1(_relpath_safe(p, base_dir).encode()).hexdigest()


def _category_of(mime: str) -> str:
    if mime.startswith("audio/"):
        return "audio"
    if mime.startswith("video/"):
        return "video"
    if mime == "application/pdf":
        return "doc"
    if mime.startswith("image/"):
        return "image"
    return "other"


def list_materials(
    q: str = "",
    type: str = "any",
    page: int = 1,
    page_size: int = 50,
    path: Optional[str] = None,
    base_dir: Path | None = None,
) -> MaterialsResponse:
    """List materials.

    ``path=None`` (default) preserves the original behaviour: a flat, fully
    recursive listing of every file under ``MATERIALS_DIR``. This is what the
    mobile app / user portal rely on and must stay unchanged.

    Passing ``path`` (including ``""`` for the root) switches to folder
    browsing mode: only the immediate children (subfolders + files) of that
    directory are returned, plus a ``folders`` list.
    """
    # Normalize paging params
    page = max(1, int(page))
    page_size = max(1, min(200, int(page_size)))
    root = _root(base_dir)
    _ensure_dir(root)

    browsing = path is not None
    folders: list[FolderItem] = []
    if browsing:
        safe_path = _sanitize_folder_path(path or "")
        browse_dir = _resolve_under_base(root, safe_path) if safe_path else root
        if not browse_dir.is_dir():
            raise HTTPException(status_code=404, detail="Folder nie istnieje")
        entries = browse_dir.iterdir()
    else:
        safe_path = ""
        entries = root.rglob("*")

    items: list[MaterialItem] = []
    for p in entries:
        if p.is_dir():
            if browsing and (not q or q.lower() in p.name.lower()):
                folders.append(FolderItem(name=p.name, relpath=_relpath_safe(p, root)))
            continue
        if not p.is_file():
            continue
        mime = mimetypes.guess_type(str(p))[0] or "application/octet-stream"
        cat = _category_of(mime)
        if type != "any" and type != cat:
            continue
        if q and q.lower() not in p.name.lower():
            continue
        st = p.stat()
        items.append(
            MaterialItem(
                id=_file_id(p, root),
                name=p.name,
                relpath=_relpath_safe(p, root),
                mime=mime,
                bytes=st.st_size,
                mtime=datetime.fromtimestamp(st.st_mtime, timezone.utc),
                etag=f'W/"{st.st_size}-{int(st.st_mtime)}"',
                category=cat,
            )
        )
    folders.sort(key=lambda f: f.name.lower())
    total = len(items)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return MaterialsResponse(
        items=items[start:end],
        page=page,
        page_size=page_size,
        total=total,
        folders=folders,
        path=safe_path,
    )


def create_folder(parent: str, name: str, base_dir: Path | None = None) -> FolderItem:
    safe_parent = _sanitize_folder_path(parent)
    safe_name = Path(name).name.strip()
    if not safe_name or safe_name in (".", ".."):
        raise HTTPException(status_code=400, detail="Nieprawidłowa nazwa folderu")

    root = _root(base_dir)
    _ensure_dir(root)
    relpath = f"{safe_parent}/{safe_name}" if safe_parent else safe_name
    target = _resolve_under_base(root, relpath)
    if target.exists():
        raise HTTPException(status_code=400, detail="Folder o takiej nazwie już istnieje")
    target.mkdir(parents=True)
    logger.info("Created materials folder: %s", relpath)
    return FolderItem(name=safe_name, relpath=_relpath_safe(target, root))


def delete_folder(folder_path: str, base_dir: Path | None = None) -> dict:
    safe_path = _sanitize_folder_path(folder_path)
    if not safe_path:
        raise HTTPException(status_code=400, detail="Nie można usunąć głównego katalogu")
    target = _resolve_under_base(_root(base_dir), safe_path)
    if not target.is_dir():
        raise HTTPException(status_code=404, detail="Folder nie istnieje")
    if any(target.iterdir()):
        raise HTTPException(status_code=400, detail="Folder nie jest pusty")
    target.rmdir()
    logger.info("Deleted materials folder: %s", safe_path)
    return {"deleted": True, "path": safe_path}


import urllib.parse

def _clean_material_filename(filename: str) -> str:
    unquoted = urllib.parse.unquote(filename).strip()
    unquoted = unquoted.lstrip('/')
    for prefix in ['users/materials/', 'admin/materials/', 'materials/']:
        if unquoted.startswith(prefix):
            unquoted = unquoted[len(prefix):]
    return unquoted


def get_material_path(filename: str, base_dir: Path | None = None) -> Path:
    root = _root(base_dir)
    clean = _clean_material_filename(filename)
    path = _resolve_under_base(root, clean)
    if not path.is_file():
        if root == _root():
            alt_base = Path("./materials").resolve()
            try:
                path_alt = _resolve_under_base(alt_base, clean)
                if path_alt.is_file():
                    return path_alt
            except Exception:
                pass

        try:
            path_raw = _resolve_under_base(root, filename)
            if path_raw.is_file():
                return path_raw
        except Exception:
            pass

        logger.warning("Material file not found: %s (clean: %s)", filename, clean)
        raise HTTPException(status_code=404, detail="Plik nie istnieje")
    return path


def delete_material(filename: str, base_dir: Path | None = None) -> dict:
    root = _root(base_dir)
    clean = _clean_material_filename(filename)
    path = _resolve_under_base(root, clean)
    if not path.is_file():
        path = _resolve_under_base(root, filename)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Plik nie istnieje")
    path.unlink()
    logger.info("Deleted material: %s", filename)
    return {"deleted": True, "filename": filename}


def rename_material(filepath: str, new_name: str, base_dir: Path | None = None) -> dict:
    root = _root(base_dir)
    logger.debug("Attempting to rename material: %s to %s", filepath, new_name)
    clean = _clean_material_filename(filepath)
    old_path = _resolve_under_base(root, clean)
    if not old_path.is_file():
        old_path = _resolve_under_base(root, filepath)
    if not old_path.is_file():
        logger.error("Rename source file not found: %s", old_path)
        raise HTTPException(status_code=404, detail="Plik nie istnieje")

    # Preserve original extension
    original_ext = old_path.suffix
    
    # Sanitize new name and ensure it has the correct extension
    clean_new_name = _sanitize_filename(new_name)
    if not clean_new_name.lower().endswith(original_ext.lower()):
        # Strip any other extension they might have tried to add and append original
        clean_new_name = Path(clean_new_name).stem + original_ext

    new_path = old_path.parent / clean_new_name
    logger.debug("Resolved new path: %s", new_path)
    
    if new_path.exists():
        logger.warning("Rename target already exists: %s", new_path)
        raise HTTPException(status_code=400, detail="Plik o takiej nazwie już istnieje")

    try:
        os.rename(old_path, new_path)
        logger.info("Renamed material: %s -> %s", filepath, clean_new_name)
        return {
            "old_relpath": filepath,
            "new_relpath": _relpath_safe(new_path, root),
            "new_name": clean_new_name
        }
    except Exception as e:
        logger.error("Error renaming file: %s", str(e))
        raise HTTPException(status_code=500, detail="Błąd podczas zmiany nazwy pliku")


def move_material(filepath: str, folder: str, base_dir: Path | None = None) -> dict:
    """Move a material into a (possibly different) folder, keeping its filename."""
    root = _root(base_dir)
    clean = _clean_material_filename(filepath)
    old_path = _resolve_under_base(root, clean)
    if not old_path.is_file():
        old_path = _resolve_under_base(root, filepath)
    if not old_path.is_file():
        raise HTTPException(status_code=404, detail="Plik nie istnieje")

    safe_folder = _sanitize_folder_path(folder)
    dest_dir = _resolve_under_base(root, safe_folder) if safe_folder else root
    dest_dir.mkdir(parents=True, exist_ok=True)

    new_path = dest_dir / old_path.name
    if new_path.resolve() == old_path.resolve():
        return {
            "old_relpath": _relpath_safe(old_path, root),
            "new_relpath": _relpath_safe(old_path, root),
            "new_name": old_path.name,
        }
    if new_path.exists():
        raise HTTPException(status_code=400, detail="Plik o takiej nazwie już istnieje w folderze docelowym")

    old_relpath = _relpath_safe(old_path, root)
    os.rename(old_path, new_path)
    logger.info("Moved material: %s -> %s", old_relpath, _relpath_safe(new_path, root))
    return {
        "old_relpath": old_relpath,
        "new_relpath": _relpath_safe(new_path, root),
        "new_name": new_path.name,
    }
