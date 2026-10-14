from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin
from .schemas import LeaderboardSubmitRequest, LeaderboardEntryOut, LeaderboardListResponse
from .logic import submit_score, get_top_scores, get_all_scores_admin, delete_score_entry

public_router = APIRouter(prefix="/leaderboard", tags=["Public Leaderboard"])
admin_router = APIRouter(prefix="/admin/leaderboard", tags=["Admin Leaderboard"])


@public_router.post("/submit", response_model=LeaderboardEntryOut)
def submit_game_score(data: LeaderboardSubmitRequest, db: Session = Depends(get_db)):
    return submit_score(db, data)


@public_router.get("/{game_id}", response_model=LeaderboardListResponse)
def get_game_leaderboard(game_id: str, limit: int = Query(10, ge=1, le=100), db: Session = Depends(get_db)):
    scores = get_top_scores(db, game_id, limit)
    return LeaderboardListResponse(game_id=game_id, items=scores)


@admin_router.get("", response_model=list[LeaderboardEntryOut])
def admin_list_leaderboards(
    game_id: str | None = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_all_scores_admin(db, game_id=game_id, limit=limit)


@admin_router.delete("/{entry_id}")
def admin_delete_leaderboard_entry(
    entry_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    success = delete_score_entry(db, entry_id)
    if not success:
        raise HTTPException(status_code=404, detail="Wynik nie został znaleziony")
    return {"ok": True, "message": f"Wpis {entry_id} został usunięty"}
