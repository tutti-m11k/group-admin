"""Szablony dokumentów (umowy B2B, umowy z wykonawcami) i wydane na ich podstawie dokumenty."""

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class DocumentTemplate(Base):
    """Jedna wersja szablonu. Wersje jednego szablonu łączy ``family_id``; aktualna ma ``is_current``."""

    __tablename__ = "document_templates"
    __table_args__ = (UniqueConstraint("family_id", "version", name="uq_document_templates_family_version"),)

    id = Column(Integer, primary_key=True)
    family_id = Column(String(36), nullable=False, index=True)
    version = Column(Integer, nullable=False, default=1)
    is_current = Column(Boolean, nullable=False, default=True)
    scope = Column(String(20), nullable=False, default="platform")  # platform | organization
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, index=True)
    kind = Column(String(40), nullable=False)  # b2b_service | performer_engagement
    name = Column(String(255), nullable=False)
    body_markdown = Column(Text, nullable=False)
    variables_schema = Column(Text, nullable=True)  # JSON: {"klucz": {"label": str, "required": bool}}
    is_active = Column(Boolean, nullable=False, default=True)
    created_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class IssuedDocument(Base):
    """Wydany dokument: niezmienny snapshot treści + ślad wysyłki i akceptacji (forma dokumentowa)."""

    __tablename__ = "issued_documents"

    id = Column(Integer, primary_key=True)
    template_id = Column(Integer, ForeignKey("document_templates.id", ondelete="SET NULL"), nullable=True, index=True)
    template_version = Column(Integer, nullable=True)
    kind = Column(String(40), nullable=False)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    recipient_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    body_html = Column(Text, nullable=False)
    content_json = Column(Text, nullable=False)
    content_hash = Column(String(64), nullable=False)
    variables_json = Column(Text, nullable=True)
    contract_terms_json = Column(Text, nullable=True)
    issuer_name = Column(String(255), nullable=False)
    recipient_name = Column(String(255), nullable=False)
    recipient_email = Column(String(255), nullable=False)
    status = Column(String(20), nullable=False, default="draft")  # draft|sent|viewed|accepted|rejected|expired
    access_token_hash = Column(String(64), nullable=True, unique=True, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    sent_at = Column(DateTime(timezone=True), nullable=True)
    viewed_at = Column(DateTime(timezone=True), nullable=True)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    accepted_by_name = Column(String(200), nullable=True)
    accepted_by_position = Column(String(200), nullable=True)
    accepted_by_ip = Column(String(100), nullable=True)
    accepted_by_user_agent = Column(Text, nullable=True)
    acceptance_hash = Column(String(64), nullable=True)
    rejected_at = Column(DateTime(timezone=True), nullable=True)
    rejection_reason = Column(Text, nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    pdf_key = Column(String(512), nullable=True)
    created_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    template = relationship("DocumentTemplate")
    organization = relationship("Organization")
