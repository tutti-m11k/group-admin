from sqlalchemy import Boolean, Column, Integer, String, DateTime
from datetime import datetime, timezone
from database import Base

class Admin(Base):
    __tablename__ = "admins"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    name = Column(String, nullable=True)
    city = Column(String, nullable=True)  # NULL = superadmin (all cities)
    role = Column(String, nullable=False, default="superadmin")  # superadmin / worker
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    last_login_at = Column(DateTime(timezone=True), nullable=True)


class AdminResetCode(Base):
    __tablename__ = "admin_reset_codes"

    id = Column(Integer, primary_key=True)
    email = Column(String, index=True, nullable=False)
    code = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
