from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime, timezone
from database import Base


class LeaderboardEntry(Base):
    __tablename__ = "leaderboard_entries"

    id = Column(Integer, primary_key=True, index=True)
    game_id = Column(String(50), index=True, nullable=False)
    nick = Column(String(30), nullable=False)
    score = Column(Integer, index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
