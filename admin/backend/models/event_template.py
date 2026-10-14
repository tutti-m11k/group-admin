from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text, Time, func

from database import Base


class EventTemplate(Base):
    __tablename__ = "event_templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    role = Column(String(20), nullable=False, default="education")
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    program = Column(Text, nullable=True)
    link = Column(String(500), nullable=True)
    default_start_time = Column(Time, nullable=True)
    default_departure_time = Column(Time, nullable=True)
    active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, server_default=func.now())
    updated_at = Column(DateTime, nullable=False, server_default=func.now(), onupdate=func.now())
