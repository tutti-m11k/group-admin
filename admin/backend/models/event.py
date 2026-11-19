from datetime import datetime, timezone

from sqlalchemy import Column, Integer, String, Date, Time, Text, ForeignKey, DateTime, UniqueConstraint
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


SEASON_STATUSES = ("draft", "published")
EVENT_TYPES = (
    "section_rehearsal",
    "tutti_rehearsal",
    "dress_rehearsal",
    "concert",
    "performance",
    "recording",
    "education",
    "chamber_concert",
    "festival",
    "gala",
    "masterclass",
    "audition",
    "meeting",
    "soundcheck",
    "travel",
)
# `role` zostaje dla obsady, rozliczeń i pulpitu, które filtrują po `concert`.
# Próby i wydarzenia wewnętrzne (przesłuchania, zebrania, przejazdy) mają `rehearsal`, więc obsada ich nie widzi.
ROLE_FOR_EVENT_TYPE = {
    "section_rehearsal": "rehearsal",
    "tutti_rehearsal": "rehearsal",
    "dress_rehearsal": "rehearsal",
    "concert": "concert",
    "performance": "concert",
    "recording": "concert",
    "education": "education",
    "chamber_concert": "concert",
    "festival": "concert",
    "gala": "concert",
    "masterclass": "education",
    "audition": "rehearsal",
    "meeting": "rehearsal",
    "soundcheck": "rehearsal",
    "travel": "rehearsal",
}
EVENT_STATUSES = ("scheduled", "cancelled")
PLACE_KINDS = ("on_site", "away")


class Season(Base):
    """Sezon jednej instytucji. Daty i ustawienia ustala sama instytucja. Migracja: 20261117_m1."""

    __tablename__ = "seasons"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    starts_on = Column(Date, nullable=False)
    ends_on = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="draft", server_default="draft")
    published_at = Column(DateTime(timezone=True), nullable=True)
    published_by_staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="SET NULL"), nullable=True)
    import_settings_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        UniqueConstraint("organization_id", "external_source", "external_id", name="uq_events_external"),
    )

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    event_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    departure_time = Column(Time, nullable=True)
    location = Column(String, nullable=True)
    link = Column(String, nullable=True)
    facility_code = Column(String, nullable=True) # Education must have it, Concert is optional
    role = Column(String, nullable=False) # concert / education / rehearsal
    program = Column(Text, nullable=True)
    topic_template_id = Column(Integer, nullable=True)
    event_template_id = Column(
        Integer,
        ForeignKey("event_templates.id", ondelete="SET NULL"),
        nullable=True,
    )
    organization_id = Column(
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    season_id = Column(Integer, ForeignKey("seasons.id", ondelete="SET NULL"), nullable=True, index=True)
    event_type = Column(String(30), nullable=True)
    series = Column(String(120), nullable=True)
    status = Column(String(20), nullable=False, default="scheduled", server_default="scheduled")
    external_source = Column(String(60), nullable=True)
    external_id = Column(String(120), nullable=True)
    parent_event_id = Column(Integer, ForeignKey("events.id", ondelete="SET NULL"), nullable=True, index=True)
    place_kind = Column(String(20), nullable=True)
    venue_name = Column(String(200), nullable=True)
    address = Column(String(255), nullable=True)
    postal_code = Column(String(20), nullable=True)
    city = Column(String(120), nullable=True)
    end_time = Column(Time, nullable=True)
    dress_code = Column(String(200), nullable=True)
    revision = Column(Integer, nullable=False, default=0, server_default="0")
    updated_at = Column(DateTime(timezone=True), nullable=True, default=utcnow, onupdate=utcnow)


class EventChange(Base):
    """Zmiana wydarzenia po publikacji sezonu: oznaczenie „Zmienione” w kalendarzu i grafiku."""

    __tablename__ = "event_changes"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    changed_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    changed_by_staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="SET NULL"), nullable=True)
    fields_json = Column(Text, nullable=False)
