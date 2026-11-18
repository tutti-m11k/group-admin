"""Program wydarzenia i wymagania składu sekcji (MVP-13–14). Migracja: 20261117_m2."""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import backref, relationship

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class EventProgramItem(Base):
    __tablename__ = "event_program_items"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    position = Column(Integer, nullable=False, default=0)
    composer = Column(String(200), nullable=True)
    title = Column(String(255), nullable=False)
    duration_min = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    event = relationship(
        "Event",
        backref=backref("program_items", cascade="all, delete-orphan", order_by="EventProgramItem.position"),
    )


class EventSectionRequirement(Base):
    __tablename__ = "event_section_requirements"
    __table_args__ = (UniqueConstraint("event_id", "section_id", name="uq_event_section_requirement"),)

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    section_id = Column(Integer, ForeignKey("institution_sections.id", ondelete="CASCADE"), nullable=False, index=True)
    required_count = Column(Integer, nullable=False)
    notes = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    event = relationship("Event", backref=backref("section_requirements", cascade="all, delete-orphan"))
