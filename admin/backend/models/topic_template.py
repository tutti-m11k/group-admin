from sqlalchemy import Column, Integer, String, Text, ForeignKey
from database import Base

class TopicTemplate(Base):
    __tablename__ = "topic_templates"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    program = Column(Text, nullable=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id", ondelete="SET NULL"), nullable=True)
