from __future__ import annotations
from fastapi import HTTPException
from sqlalchemy.orm import Session
from models.level import GameLevel
from .schemas import LevelCreate, LevelUpdate
from .validators import ensure_level_rules


def _assign_payload(record: GameLevel, payload: LevelUpdate | LevelCreate) -> GameLevel:
    record.name = payload.name
    record.status = payload.status
    record.background_image_url = payload.background_image_url.strip()
    record.tile_size_px = payload.tile_size_px
    record.grid_width = payload.grid_width
    record.grid_height = payload.grid_height
    record.tiles = [tile.model_dump() for tile in payload.tiles]
    record.special_objects = [obj.model_dump() for obj in payload.special_objects]
    return record


def create_level(data: LevelCreate, db: Session) -> GameLevel:
    ensure_level_rules(data)
    exists = db.query(GameLevel).filter(GameLevel.id == data.id).first()
    if exists:
        raise HTTPException(status_code=400, detail="Poziom o tym ID już istnieje")
    record = GameLevel(id=data.id)
    _assign_payload(record, data)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def update_level(level_id: str, data: LevelUpdate, db: Session) -> GameLevel:
    ensure_level_rules(data)
    record = db.query(GameLevel).filter(GameLevel.id == level_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Poziom nie istnieje")
    _assign_payload(record, data)
    db.commit()
    db.refresh(record)
    return record


def list_levels(db: Session) -> list[GameLevel]:
    return db.query(GameLevel).order_by(GameLevel.created_at.desc()).all()


def get_level(level_id: str, db: Session) -> GameLevel:
    record = db.query(GameLevel).filter(GameLevel.id == level_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Poziom nie istnieje")
    return record


def delete_level(level_id: str, db: Session) -> None:
    record = db.query(GameLevel).filter(GameLevel.id == level_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Poziom nie istnieje")
    db.delete(record)
    db.commit()


def list_published_levels(db: Session) -> list[GameLevel]:
    return db.query(GameLevel).filter(GameLevel.status == "published").order_by(GameLevel.created_at.desc()).all()
