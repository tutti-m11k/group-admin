"""Sesje backoffice platformy: rotowane refresh tokeny (w bazie tylko jti, nigdy sam token)."""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class PlatformSession(Base):
    __tablename__ = "platform_sessions"

    id = Column(String(36), primary_key=True)  # claim "sid" w access i refresh tokenie
    admin_id = Column(Integer, ForeignKey("admins.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_refreshed_at = Column(DateTime(timezone=True), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)


class PlatformRefreshToken(Base):
    __tablename__ = "platform_refresh_tokens"

    jti = Column(String(36), primary_key=True)
    session_id = Column(String(36), ForeignKey("platform_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    used_at = Column(DateTime(timezone=True), nullable=True)  # zrotowany (wymieniony na nowy)
