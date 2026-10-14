from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime, timezone
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    facility_code = Column(String, nullable=True)  # None: wykonawca bez placówki/organizacji
    role = Column(String, default="rodzic")

class UserResetCode(Base):
    __tablename__ = "user_reset_codes"

    id = Column(Integer, primary_key=True)
    email = Column(String, index=True, nullable=False)
    code = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
