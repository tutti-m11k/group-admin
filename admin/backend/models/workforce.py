from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    status = Column(String(30), nullable=False, default="trial")
    contact_email = Column(String(255), nullable=True)
    contact_phone = Column(String(60), nullable=True)
    city = Column(String(120), nullable=True)
    domain = Column(String(255), nullable=True, unique=True)
    infra_name = Column(String(120), nullable=True, unique=True)
    contact_name = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    monthly_fee_pln = Column(Float, nullable=True)
    service_margin_pct = Column(Float, nullable=True)
    rate_notes = Column(Text, nullable=True)
    trial_ends_at = Column(DateTime(timezone=True), nullable=True)  # migracja 20261014_la1
    signup_source = Column(String(40), nullable=True)  # np. "landing"; NULL = utworzona ręcznie
    legal_name = Column(String(255), nullable=True)  # migracja 20261014_bo3 (dane do umów B2B)
    tax_id = Column(String(20), nullable=True)
    address_line = Column(String(255), nullable=True)
    postal_code = Column(String(12), nullable=True)
    institution_code = Column(String(40), nullable=True, unique=True)  # migracja 20261117_l1, kod logowania pracowników
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    members = relationship("OrganizationMember", cascade="all, delete-orphan", back_populates="organization")


class OrganizationMember(Base):
    __tablename__ = "organization_members"
    __table_args__ = (
        UniqueConstraint("organization_id", "admin_id", name="uq_organization_admin"),
        UniqueConstraint("organization_id", "user_id", name="uq_organization_user"),
    )

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    admin_id = Column(Integer, ForeignKey("admins.id", ondelete="CASCADE"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    role = Column(String(40), nullable=False, default="member")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    organization = relationship("Organization", back_populates="members")
    admin = relationship("Admin")
    user = relationship("User")


class PerformerProfile(Base):
    __tablename__ = "performer_profiles"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    stage_name = Column(String(200), nullable=True)
    first_name = Column(String(100), nullable=True)
    last_name = Column(String(100), nullable=True)
    performer_type = Column(String(40), nullable=False, default="musician")
    bio = Column(Text, nullable=True)
    city = Column(String(120), nullable=True, index=True)
    country = Column(String(80), nullable=False, default="Polska")
    travel_radius_km = Column(Integer, nullable=True)
    min_rate = Column(Float, nullable=True)
    currency = Column(String(3), nullable=False, default="PLN")
    phone = Column(String(60), nullable=True)
    photo_url = Column(String(500), nullable=True)
    portfolio_url = Column(String(500), nullable=True)
    visibility = Column(String(20), nullable=False, default="public")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User")
    instruments = relationship("PerformerInstrument", cascade="all, delete-orphan", back_populates="profile")
    availability = relationship("AvailabilitySlot", cascade="all, delete-orphan", back_populates="profile")


class PerformerBillingProfile(Base):
    __tablename__ = "performer_billing_profiles"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    settlement_type = Column(String(30), nullable=False, default="individual")
    legal_name_encrypted = Column(Text, nullable=False)
    tax_id_encrypted = Column(Text, nullable=True)
    billing_address_encrypted = Column(Text, nullable=False)
    iban_encrypted = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User")


class PerformerConsent(Base):
    __tablename__ = "performer_consents"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    terms_version = Column(String(40), nullable=True)
    terms_accepted_at = Column(DateTime(timezone=True), nullable=True)
    privacy_version = Column(String(40), nullable=True)
    privacy_accepted_at = Column(DateTime(timezone=True), nullable=True)
    marketing_consent = Column(Boolean, nullable=False, default=False)
    marketing_updated_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User")


class PerformerInstrument(Base):
    __tablename__ = "performer_instruments"
    __table_args__ = (UniqueConstraint("profile_id", "name", name="uq_performer_instrument"),)

    id = Column(Integer, primary_key=True)
    profile_id = Column(Integer, ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(100), nullable=False, index=True)
    proficiency = Column(String(30), nullable=False, default="professional")
    is_primary = Column(Boolean, nullable=False, default=False)

    profile = relationship("PerformerProfile", back_populates="instruments")


class AvailabilitySlot(Base):
    __tablename__ = "availability_slots"

    id = Column(Integer, primary_key=True)
    profile_id = Column(Integer, ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    starts_at = Column(DateTime(timezone=True), nullable=False, index=True)
    ends_at = Column(DateTime(timezone=True), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="available")
    note = Column(String(300), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    profile = relationship("PerformerProfile", back_populates="availability")


class EventPosition(Base):
    __tablename__ = "event_positions"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    instrument = Column(String(100), nullable=True, index=True)
    quantity = Column(Integer, nullable=False, default=1)
    fee = Column(Float, nullable=True)
    currency = Column(String(3), nullable=False, default="PLN")
    status = Column(String(20), nullable=False, default="open")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    event = relationship("Event")
    organization = relationship("Organization")
    engagements = relationship("Engagement", cascade="all, delete-orphan", back_populates="position")


class Engagement(Base):
    __tablename__ = "engagements"
    __table_args__ = (UniqueConstraint("event_position_id", "performer_id", name="uq_position_performer"),)

    id = Column(Integer, primary_key=True)
    event_position_id = Column(Integer, ForeignKey("event_positions.id", ondelete="CASCADE"), nullable=False, index=True)
    performer_id = Column(Integer, ForeignKey("performer_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="sent", index=True)
    fee = Column(Float, nullable=True)
    currency = Column(String(3), nullable=False, default="PLN")
    response_deadline = Column(DateTime(timezone=True), nullable=True)
    message = Column(Text, nullable=True)
    responded_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    position = relationship("EventPosition", back_populates="engagements")
    performer = relationship("PerformerProfile")
    contract = relationship("Contract", cascade="all, delete-orphan", back_populates="engagement", uselist=False)


class DayPlanItem(Base):
    __tablename__ = "day_plan_items"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    starts_at = Column(DateTime(timezone=True), nullable=False)
    ends_at = Column(DateTime(timezone=True), nullable=True)
    location = Column(String(300), nullable=True)
    notes = Column(Text, nullable=True)
    sort_order = Column(Integer, nullable=False, default=0)


class Contract(Base):
    __tablename__ = "contracts"

    id = Column(Integer, primary_key=True)
    engagement_id = Column(Integer, ForeignKey("engagements.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="draft")
    version = Column(Integer, nullable=False, default=1)
    content = Column(Text, nullable=False)
    terms_hash = Column(String(64), nullable=False)
    generated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    sent_at = Column(DateTime(timezone=True), nullable=True)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    accepted_by_name = Column(String(200), nullable=True)
    accepted_by_ip = Column(String(100), nullable=True)
    # Szablon organizacji użyty do treści (migracja 20261014_ad2); NULL = dotychczasowy generator.
    template_id = Column(Integer, ForeignKey("document_templates.id", ondelete="SET NULL"), nullable=True, index=True)
    template_version = Column(Integer, nullable=True)
    content_html = Column(Text, nullable=True)

    engagement = relationship("Engagement", back_populates="contract")


class DeviceToken(Base):
    __tablename__ = "device_tokens"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token = Column(String(500), unique=True, nullable=False)
    platform = Column(String(20), nullable=False)
    active = Column(Boolean, nullable=False, default=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    kind = Column(String(50), nullable=False, default="general")
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    link = Column(String(500), nullable=True)
    read_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    deliveries = relationship("NotificationDelivery", cascade="all, delete-orphan")


class NotificationDelivery(Base):
    __tablename__ = "notification_deliveries"

    id = Column(Integer, primary_key=True)
    notification_id = Column(Integer, ForeignKey("notifications.id", ondelete="CASCADE"), nullable=False, index=True)
    channel = Column(String(20), nullable=False, default="push")
    status = Column(String(20), nullable=False, default="queued", index=True)
    attempt_count = Column(Integer, nullable=False, default=0)
    error = Column(Text, nullable=True)
    last_attempt_at = Column(DateTime(timezone=True), nullable=True)
    next_attempt_at = Column(DateTime(timezone=True), nullable=True, index=True)
    sent_at = Column(DateTime(timezone=True), nullable=True)


class WorkforceAuditLog(Base):
    __tablename__ = "workforce_audit_logs"

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    entity_type = Column(String(80), nullable=False)
    entity_id = Column(String(80), nullable=True)
    payload_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class OrganizationContract(Base):
    __tablename__ = "organization_contracts"

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    file_key = Column(String(500), nullable=False)
    filename = Column(String(255), nullable=False)
    uploaded_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    uploaded_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class OrganizationPaymentSchedule(Base):
    __tablename__ = "organization_payment_schedule"

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    due_date = Column(DateTime(timezone=True), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(3), nullable=False, default="PLN")
    status = Column(String(20), nullable=False, default="PENDING")
    note = Column(Text, nullable=True)
    series_id = Column(String(36), nullable=True, index=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class PlatformAnnouncement(Base):
    __tablename__ = "platform_announcements"

    id = Column(Integer, primary_key=True)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)
    target_tenant_type = Column(String(20), nullable=False, default="ALL")
    target_tenant_ids_json = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    banner_level = Column(String(20), nullable=False, default="INFO")
    created_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    subject = Column(String(250), nullable=False)
    category = Column(String(30), nullable=False, default="OTHER")
    priority = Column(String(20), nullable=False, default="MEDIUM")
    status = Column(String(30), nullable=False, default="OPEN", index=True)
    assigned_to_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    organization = relationship("Organization")
    assigned_to = relationship("Admin")
    messages = relationship("SupportMessage", cascade="all, delete-orphan", back_populates="ticket")


class SupportMessage(Base):
    __tablename__ = "support_messages"

    id = Column(Integer, primary_key=True)
    ticket_id = Column(Integer, ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_type = Column(String(20), nullable=False)
    sender_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    sender_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    sender_name = Column(String(200), nullable=True)
    message = Column(Text, nullable=False)
    attachments_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    ticket = relationship("SupportTicket", back_populates="messages")


class TourHotel(Base):
    __tablename__ = "tour_hotels"

    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    hotel_name = Column(String(200), nullable=False)
    city = Column(String(100), nullable=False)
    address = Column(String(255), nullable=True)
    confirmation_nr = Column(String(100), nullable=True)
    contact_email = Column(String(255), nullable=True)
    contact_phone = Column(String(60), nullable=True)
    room_rate_eur = Column(Float, nullable=False, default=120.0)
    rooms_booked = Column(Integer, nullable=False, default=1)
    free_cancellation_deadline = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(30), nullable=False, default="confirmed")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    event = relationship("Event")
    organization = relationship("Organization")


class ProductionMaterial(Base):
    __tablename__ = "production_materials"

    id = Column(Integer, primary_key=True)
    organization_id = Column(Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="SET NULL"), nullable=True, index=True)
    file_relpath = Column(String(500), nullable=False)
    title = Column(String(255), nullable=False)
    material_type = Column(String(50), nullable=False, default="score")  # score, part, script, rider, audio, other
    target_cast_type = Column(String(50), nullable=False, default="all")  # all, musician, actor, vocalist, dancer, tech_crew
    target_section = Column(String(100), nullable=True, index=True)  # np. Skrzypce I, Wiolonczele, Aktorzy Główni, Światło
    # Nuty instytucji: sekcja z kartoteki i utwór z programu (migracja 20261117_m4).
    section_id = Column(Integer, ForeignKey("institution_sections.id", ondelete="SET NULL"), nullable=True, index=True)
    program_item_id = Column(Integer, ForeignKey("event_program_items.id", ondelete="SET NULL"), nullable=True, index=True)
    is_public_to_cast = Column(Boolean, nullable=False, default=True)
    uploaded_by_admin_id = Column(Integer, ForeignKey("admins.id", ondelete="SET NULL"), nullable=True)
    # Plik PDF w prywatnym storage (migracja 20261014_ad1); stare wpisy mają tylko file_relpath.
    storage_key = Column(String(500), nullable=True)
    original_filename = Column(String(255), nullable=True)
    content_type = Column(String(100), nullable=True)
    file_size = Column(Integer, nullable=True)
    file_sha256 = Column(String(64), nullable=True)
    page_count = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    organization = relationship("Organization")
    event = relationship("Event")
    annotations = relationship("MaterialAnnotation", cascade="all, delete-orphan", back_populates="material")


class MaterialAnnotation(Base):
    __tablename__ = "material_annotations"

    id = Column(Integer, primary_key=True)
    material_id = Column(Integer, ForeignKey("production_materials.id", ondelete="CASCADE"), nullable=False, index=True)
    author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    author_role = Column(String(50), nullable=False, default="section_leader")  # concertmaster, section_leader, director, performer
    page_number = Column(Integer, nullable=False, default=1)
    layer_type = Column(String(30), nullable=False, default="section_shared")  # section_shared, personal
    section = Column(String(100), nullable=True, index=True)
    drawing_data_json = Column(Text, nullable=False, default="[]")  # wektory / kreski / tekst
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    material = relationship("ProductionMaterial", back_populates="annotations")
    author = relationship("User")
