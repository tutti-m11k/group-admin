from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin
from .schemas import (
    MobileAppVersionUpsert,
    MobileAppVersionOut,
    MobileAppVersionList,
    PlatformLiteral,
    MobileAppVersionCheckRequest,
    MobileAppVersionCheckResponse,
    MobileGameUpdate,
    MobileGameOut,
    MobileGameList,
)
from .logic import (
    upsert_mobile_app_version,
    list_mobile_app_versions,
    get_mobile_app_version,
    check_mobile_app_version,
    list_mobile_games,
    list_available_mobile_games,
    update_mobile_game,
)


admin_router = APIRouter(prefix="/admin/mobile-app", tags=["Mobile App Admin"])
public_router = APIRouter(prefix="/mobile-app", tags=["Mobile App"])


def _to_out(record) -> MobileAppVersionOut:
    return MobileAppVersionOut.model_validate(record)


def _game_to_out(record) -> MobileGameOut:
    return MobileGameOut.model_validate(record)


@admin_router.get("/games", response_model=MobileGameList)
def admin_list_games(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return {"items": [_game_to_out(game) for game in list_mobile_games(db)]}


@admin_router.patch("/games/{game_id}", response_model=MobileGameOut)
def admin_update_game(
    game_id: str,
    data: MobileGameUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    return _game_to_out(update_mobile_game(game_id, data.is_available, db))


@public_router.get("/games", response_model=MobileGameList)
def public_list_games(db: Session = Depends(get_db)):
    return {"items": [_game_to_out(game) for game in list_available_mobile_games(db)]}


@admin_router.put("/versions", response_model=MobileAppVersionOut)
def admin_upsert_version(
    data: MobileAppVersionUpsert,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    record = upsert_mobile_app_version(data, db)
    return _to_out(record)


@admin_router.get("/versions", response_model=MobileAppVersionList)
def admin_list_versions(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    items = list_mobile_app_versions(db)
    return {"items": [_to_out(v) for v in items]}


@public_router.get("/versions", response_model=MobileAppVersionList)
def public_list_versions(db: Session = Depends(get_db)):
    items = list_mobile_app_versions(db)
    return {"items": [_to_out(v) for v in items]}


@public_router.get("/versions/{platform}", response_model=MobileAppVersionOut)
def public_get_version(platform: PlatformLiteral, db: Session = Depends(get_db)):
    record = get_mobile_app_version(platform, db)
    return _to_out(record)


@public_router.post("/versions/check", response_model=MobileAppVersionCheckResponse)
def public_check_version(
    data: MobileAppVersionCheckRequest, db: Session = Depends(get_db)
):
    record, update_required = check_mobile_app_version(data, db)
    message = None
    if update_required:
        message = "Aktualizacja wymagana"
    else:
        message = "Wersja aktualna"
    return MobileAppVersionCheckResponse(
        platform=data.platform,
        current_version=data.current_version,
        latest_version=record.latest_version,
        update_required=update_required,
        store_url=record.store_url,
        message=message,
    )
