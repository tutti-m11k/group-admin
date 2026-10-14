from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.leaderboard import LeaderboardEntry
from .schemas import LeaderboardSubmitRequest


def submit_score(db: Session, data: LeaderboardSubmitRequest) -> LeaderboardEntry:
    clean_nick = data.nick.strip()[:20]
    entry = LeaderboardEntry(
        game_id=data.game_id.lower().strip(),
        nick=clean_nick,
        score=data.score,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def get_top_scores(db: Session, game_id: str, limit: int = 10) -> list[LeaderboardEntry]:
    return (
        db.query(LeaderboardEntry)
        .filter(LeaderboardEntry.game_id == game_id.lower().strip())
        .order_by(desc(LeaderboardEntry.score), LeaderboardEntry.created_at.asc())
        .limit(limit)
        .all()
    )


def get_all_scores_admin(db: Session, game_id: str | None = None, limit: int = 100) -> list[LeaderboardEntry]:
    query = db.query(LeaderboardEntry)
    if game_id:
        query = query.filter(LeaderboardEntry.game_id == game_id.lower().strip())
    return query.order_by(desc(LeaderboardEntry.created_at)).limit(limit).all()


def delete_score_entry(db: Session, entry_id: int) -> bool:
    entry = db.query(LeaderboardEntry).filter(LeaderboardEntry.id == entry_id).first()
    if not entry:
        return False
    db.delete(entry)
    db.commit()
    return True
