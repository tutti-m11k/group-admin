from __future__ import annotations
from sqlalchemy.orm import Session
from fastapi import HTTPException
from models.mobile_app_version import MobileAppVersion
from models.mobile_game import MobileGame
from utils.logger import logger
from .schemas import MobileAppVersionUpsert, MobileAppVersionCheckRequest


MOBILE_GAME_DEFAULTS = (
    ("memory", True, 10),
    ("angry_instruments", False, 20),
    ("sound_alchemy", False, 30),
    ("sky_symphony", False, 40),
    ("platformer", False, 50),
)


def ensure_mobile_games(db: Session) -> None:
    existing_ids = {row[0] for row in db.query(MobileGame.id).all()}
    missing = [
        MobileGame(id=game_id, is_available=is_available, sort_order=sort_order)
        for game_id, is_available, sort_order in MOBILE_GAME_DEFAULTS
        if game_id not in existing_ids
    ]
    if missing:
        db.add_all(missing)
        db.commit()


def list_mobile_games(db: Session) -> list[MobileGame]:
    ensure_mobile_games(db)
    return db.query(MobileGame).order_by(MobileGame.sort_order, MobileGame.id).all()


def list_available_mobile_games(db: Session) -> list[MobileGame]:
    ensure_mobile_games(db)
    return (
        db.query(MobileGame)
        .filter(MobileGame.is_available.is_(True))
        .order_by(MobileGame.sort_order, MobileGame.id)
        .all()
    )


def update_mobile_game(game_id: str, is_available: bool, db: Session) -> MobileGame:
    ensure_mobile_games(db)
    record = db.query(MobileGame).filter(MobileGame.id == game_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Gra nie istnieje")

    record.is_available = is_available
    db.commit()
    db.refresh(record)
    return record


def upsert_mobile_app_version(data: MobileAppVersionUpsert, db: Session) -> MobileAppVersion:
    platform = data.platform
    record = db.query(MobileAppVersion).filter(MobileAppVersion.platform == platform).first()

    if record:
        logger.info("Updating mobile app version for %s", platform)
        record.latest_version = data.latest_version
        record.store_url = data.store_url
    else:
        logger.info("Creating mobile app version for %s", platform)
        record = MobileAppVersion(
            platform=platform,
            latest_version=data.latest_version,
            store_url=data.store_url,
        )
        db.add(record)

    db.commit()
    db.refresh(record)
    return record


def list_mobile_app_versions(db: Session) -> list[MobileAppVersion]:
    return db.query(MobileAppVersion).order_by(MobileAppVersion.platform).all()


def get_mobile_app_version(platform: str, db: Session) -> MobileAppVersion:
    record = db.query(MobileAppVersion).filter(MobileAppVersion.platform == platform).first()
    if not record:
        raise HTTPException(status_code=404, detail="Version not configured")
    return record


def check_mobile_app_version(
    data: MobileAppVersionCheckRequest, db: Session
) -> tuple[MobileAppVersion, bool]:
    record = get_mobile_app_version(data.platform, db)
    update_required = record.latest_version != data.current_version
    return record, update_required
