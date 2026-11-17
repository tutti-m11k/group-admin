"""Instytucja (filharmonia): sekcje, kartoteka pracowników i role orkiestry.

Kartoteka (`StaffMember`) jest niezależna od kont: kadry mogą dodać pracownika
przed aktywacją konta. Konto w aplikacji (`user_id`) i konto w panelu
(`admin_id`) podpina się później. Migracja: 20261117_l1.
"""

from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


ORCHESTRA_ROLES = (
    "musician",
    "section_leader",
    "inspector",
    "director",
    "artistic_director",
    "hr",
    "librarian",
)
SECTION_KINDS = ("orchestra", "office")
JOB_TYPES = ("musician", "office")
SECTION_POSITIONS = ("concertmaster", "assistant_concertmaster", "principal", "tutti")
EMPLOYMENT_TYPES = ("employment", "contract", "guest")
STAFF_STATUSES = ("active", "long_leave", "inactive")


class InstitutionSection(Base):
    __tablename__ = "institution_sections"
    __table_args__ = (UniqueConstraint("organization_id", "name", name="uq_institution_section_name"),)

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    kind = Column(String(20), nullable=False, default="orchestra")
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    staff = relationship("StaffMember", back_populates="section")


class StaffMember(Base):
    __tablename__ = "institution_staff"
    __table_args__ = (
        UniqueConstraint("organization_id", "email", name="uq_institution_staff_email"),
        UniqueConstraint("organization_id", "user_id", name="uq_institution_staff_user"),
        UniqueConstraint("organization_id", "admin_id", name="uq_institution_staff_admin"),
    )

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    email = Column(String(255), nullable=True)
    phone = Column(String(60), nullable=True)
    job_type = Column(String(20), nullable=False, default="musician")
    section_id = Column(Integer, ForeignKey("institution_sections.id", ondelete="SET NULL"), nullable=True, index=True)
    position_in_section = Column(String(30), nullable=True)
    main_instrument = Column(String(100), nullable=True)
    extra_instruments_json = Column(Text, nullable=True)
    employment_type = Column(String(20), nullable=False, default="employment")
    status = Column(String(20), nullable=False, default="active", index=True)
    photo_url = Column(String(500), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    section = relationship("InstitutionSection", back_populates="staff")
    roles = relationship("StaffRole", cascade="all, delete-orphan", back_populates="staff")


class StaffRole(Base):
    __tablename__ = "institution_staff_roles"
    __table_args__ = (UniqueConstraint("staff_id", "role", name="uq_institution_staff_role"),)

    id = Column(Integer, primary_key=True)
    staff_id = Column(Integer, ForeignKey("institution_staff.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(30), nullable=False)

    staff = relationship("StaffMember", back_populates="roles")
