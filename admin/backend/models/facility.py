from sqlalchemy import Column, Integer, String, Float, Text, DateTime, Date, Boolean, ForeignKey, text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base

class Facility(Base):
    __tablename__ = "facilities"

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    code = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    city = Column(String, nullable=True)
    address = Column(String, nullable=True)
    email = Column(String, nullable=False)
    
    # Extended contact & location fields
    coordinator_name = Column(String, nullable=True)
    coordinator_phone = Column(String, nullable=True)
    region = Column(String, nullable=True)
    funnel_status = Column(String, nullable=False, default="green") # red, yellow, black, green
    notes = Column(Text, nullable=True)

    # CRM fields (restricted to superadmin)
    children_count = Column(Integer, nullable=True)
    tours_count = Column(Integer, nullable=True)
    unit_price = Column(Float, nullable=True)
    total_price = Column(Float, nullable=True)
    payment_plan = Column(String, nullable=True) # 'ratalny' | 'całość'
    payment_method = Column(String, nullable=True) # 'przelew' | 'gotówka'

    notes_list = relationship("FacilityNote", cascade="all, delete-orphan", back_populates="facility", order_by="desc(FacilityNote.created_at)")
    installments = relationship("FacilityInstallment", cascade="all, delete-orphan", back_populates="facility", order_by="FacilityInstallment.due_date")
    documents = relationship("FacilityDocument", cascade="all, delete-orphan", back_populates="facility", order_by="desc(FacilityDocument.uploaded_at)")
    organization = relationship("Organization")


class FacilityNote(Base):
    __tablename__ = "facility_notes"

    id = Column(Integer, primary_key=True, index=True)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    author_name = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    facility = relationship("Facility", back_populates="notes_list")


class FacilityInstallment(Base):
    __tablename__ = "facility_installments"

    id = Column(Integer, primary_key=True, index=True)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Float, nullable=False)
    due_date = Column(Date, nullable=False)
    paid = Column(Boolean, nullable=False, default=False, server_default=text("false"))
    paid_at = Column(DateTime(timezone=True), nullable=True)
    note = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=text("CURRENT_TIMESTAMP"))

    facility = relationship("Facility", back_populates="installments")


class FacilityDocument(Base):
    __tablename__ = "facility_documents"

    id = Column(Integer, primary_key=True, index=True)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String, nullable=False)
    stored_name = Column(String, nullable=False)
    uploaded_at = Column(DateTime(timezone=True), server_default=text("CURRENT_TIMESTAMP"))

    facility = relationship("Facility", back_populates="documents")
