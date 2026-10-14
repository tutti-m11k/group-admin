from sqlalchemy import Column, Integer, String, Date, Time, Text, ForeignKey
from database import Base

class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    event_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=False)
    departure_time = Column(Time, nullable=True)
    location = Column(String, nullable=True)
    link = Column(String, nullable=True)
    facility_code = Column(String, nullable=True) # Education must have it, Concert is optional
    role = Column(String, nullable=False) # concert / education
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
