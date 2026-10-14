from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime
from database import Base


class MobileAppVersion(Base):
    __tablename__ = "mobile_app_versions"

    id = Column(Integer, primary_key=True)
    platform = Column(String(20), nullable=False, unique=True)
    latest_version = Column(String(50), nullable=False)
    store_url = Column(String(255), nullable=True)
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
