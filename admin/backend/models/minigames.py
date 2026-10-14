from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, Text, DateTime
from sqlalchemy.types import JSON
from database import Base


class SkySymphonyLevel(Base):
    __tablename__ = "sky_symphony_levels"

    id = Column(String(64), primary_key=True)
    title = Column(String(255), nullable=False)
    composer = Column(String(255), nullable=True)
    audio_url = Column(String(512), nullable=True)
    duration_seconds = Column(Float, nullable=False, default=0.0)
    speed_multiplier = Column(Float, nullable=False, default=1.0)
    difficulty = Column(String(50), nullable=False, default="easy")  # easy, medium, hard
    description = Column(Text, nullable=True)
    pattern_items = Column(JSON, nullable=False, default=list)  # list of {"time_sec": float, "y_percent": float, "type": str}
    status = Column(String(20), nullable=False, default="published")  # published, draft

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class AngryInstrumentsLevel(Base):
    __tablename__ = "angry_instruments_levels"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(255), nullable=False)
    cols = Column(Integer, nullable=False, default=32)
    rows = Column(Integer, nullable=False, default=18)
    grid_preset = Column(String(10), nullable=True, default="M")  # S (16x9), M (32x18), L (48x27), XL (64x36)
    background_url = Column(String(500), nullable=True)
    slingshot = Column(JSON, nullable=False, default=lambda: {"col": 5, "row": 12})  # {"col": int, "row": int}
    blocks = Column(JSON, nullable=False, default=list)  # list of {"type": str, "col": int, "row": int}
    status = Column(String(20), nullable=False, default="published")  # published, draft


    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
