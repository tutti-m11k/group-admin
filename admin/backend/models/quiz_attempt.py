from sqlalchemy import Column, Integer, DateTime
from datetime import datetime, timezone
from database import Base


class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, index=True, nullable=False)
    quiz_id = Column(Integer, index=True, nullable=False)
    answered_count = Column(Integer, default=0, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
