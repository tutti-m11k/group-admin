"""Składy sekcji na wydarzenie (MVP-16–18). Migracja: 20261117_m3."""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import backref, relationship

from database import Base

LINEUP_STATUSES = ("draft", "submitted", "approved", "published")


def utcnow():
    return datetime.now(timezone.utc)


class LineupSection(Base):
    __tablename__ = "lineup_sections"
    __table_args__ = (UniqueConstraint("event_id", "section_id", name="uq_lineup_section"),)

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    section_id = Column(Integer, ForeignKey("institution_sections.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="draft", server_default="draft")
    # Notatka zwrotu do poprawy od inspektora; czyszczona przy kolejnym zgłoszeniu.
    note = Column(Text, nullable=True)
    submitted_by_staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="SET NULL"), nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    approved_by_staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="SET NULL"), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    published_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    event = relationship("Event", backref=backref("lineup_sections", cascade="all, delete-orphan"))
    section = relationship("InstitutionSection")
    members = relationship(
        "LineupMember", cascade="all, delete-orphan", back_populates="lineup", order_by="LineupMember.seat"
    )


class LineupMember(Base):
    __tablename__ = "lineup_members"
    __table_args__ = (UniqueConstraint("lineup_section_id", "staff_id", name="uq_lineup_member"),)

    id = Column(Integer, primary_key=True)
    lineup_section_id = Column(Integer, ForeignKey("lineup_sections.id", ondelete="CASCADE"), nullable=False, index=True)
    staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="CASCADE"), nullable=False, index=True)
    seat = Column(Integer, nullable=False, default=0)

    lineup = relationship("LineupSection", back_populates="members")
    staff = relationship("StaffMember")
