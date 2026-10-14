from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base


class Lesson(Base):
    __tablename__ = "lessons"

    id = Column(Integer, primary_key=True)
    title = Column(String, nullable=False)
    description = Column(String, default="", nullable=False)
    active = Column(Boolean, default=True, nullable=False)
    teacher_visible = Column(Boolean, default=True, nullable=False)
    parent_visible = Column(Boolean, default=True, nullable=False)
    all_facilities = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    assets = relationship("LessonAsset", cascade="all, delete-orphan", back_populates="lesson")
    facilities = relationship("LessonFacility", cascade="all, delete-orphan", back_populates="lesson")

    @property
    def facility_ids(self) -> list[int]:
        return [f.facility_id for f in self.facilities]



class LessonFacility(Base):
    __tablename__ = "lesson_facilities"

    id = Column(Integer, primary_key=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)

    lesson = relationship("Lesson", back_populates="facilities")


class LessonAsset(Base):
    __tablename__ = "lesson_assets"

    id = Column(Integer, primary_key=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False)
    kind = Column(String, nullable=False)  # 'video' | 'audio' | 'pdf' | 'doc' | 'image' | 'other' | 'link'
    title = Column(String, nullable=False)
    filepath = Column(String, nullable=True)  # relative path in materials storage
    url = Column(String, nullable=True)       # external url e.g. YouTube
    order_index = Column(Integer, default=0, nullable=False)

    lesson = relationship("Lesson", back_populates="assets")
