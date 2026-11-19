from datetime import datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


OrganizationStatus = Literal["trial", "active", "suspended", "cancelled"]
MemberRole = Literal["owner", "manager", "section_leader", "finance", "member"]
EngagementStatus = Literal["sent", "accepted", "declined", "cancelled"]


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    status: OrganizationStatus = "trial"
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    city: Optional[str] = None
    # Dane do umów (kolumny z migracji 20261014_bo3); walidacja jak w backoffice.
    contact_name: Optional[str] = Field(default=None, max_length=200)
    legal_name: Optional[str] = Field(default=None, max_length=255)
    tax_id: Optional[str] = None
    address_line: Optional[str] = Field(default=None, max_length=255)
    postal_code: Optional[str] = None

    @field_validator("tax_id")
    @classmethod
    def valid_nip(cls, value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        digits = "".join(ch for ch in value.upper().removeprefix("PL") if ch.isalnum())
        if len(digits) != 10 or not digits.isdigit():
            raise ValueError("NIP musi mieć 10 cyfr")
        checksum = sum(int(d) * w for d, w in zip(digits, (6, 5, 7, 2, 3, 4, 5, 6, 7))) % 11
        if checksum == 10 or checksum != int(digits[9]):
            raise ValueError("Nieprawidłowa suma kontrolna NIP")
        return digits

    @field_validator("postal_code")
    @classmethod
    def valid_postal_code(cls, value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        value = value.strip()
        if len(value) != 6 or value[2] != "-" or not (value[:2] + value[3:]).isdigit():
            raise ValueError("Kod pocztowy w formacie 00-000")
        return value


class OrganizationOut(OrganizationCreate):
    id: int
    created_at: datetime
    # Kolumny trialu z rejestracji na landingu (migracja 20261014_la1); addytywnie.
    trial_ends_at: Optional[datetime] = None
    signup_source: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

    @field_validator("trial_ends_at", "created_at")
    @classmethod
    def assume_utc(cls, value: Optional[datetime]) -> Optional[datetime]:
        # SQLite zwraca daty bez strefy; panel liczy dni do końca trialu, więc oznaczamy UTC.
        return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


class OrganizationMemberCreate(BaseModel):
    admin_id: Optional[int] = None
    user_id: Optional[int] = None
    role: MemberRole = "member"

    @model_validator(mode="after")
    def exactly_one_identity(self):
        if (self.admin_id is None) == (self.user_id is None):
            raise ValueError("Podaj dokładnie jedno z pól: admin_id lub user_id")
        return self


class OrganizationMemberOut(BaseModel):
    id: int
    organization_id: int
    admin_id: Optional[int]
    user_id: Optional[int]
    role: str
    is_active: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class InstrumentInput(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    proficiency: Literal["student", "advanced", "professional", "principal"] = "professional"
    is_primary: bool = False


class InstrumentOut(InstrumentInput):
    id: int
    model_config = ConfigDict(from_attributes=True)


class PerformerProfileUpsert(BaseModel):
    stage_name: Optional[str] = Field(default=None, max_length=200)
    first_name: Optional[str] = Field(default=None, max_length=100)
    last_name: Optional[str] = Field(default=None, max_length=100)
    performer_type: Literal["musician", "actor", "vocalist", "conductor", "technician"] = "musician"
    bio: Optional[str] = Field(default=None, max_length=5000)
    city: Optional[str] = Field(default=None, max_length=120)
    country: str = Field(default="Polska", max_length=80)
    travel_radius_km: Optional[int] = Field(default=None, ge=0, le=5000)
    min_rate: Optional[float] = Field(default=None, ge=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    phone: Optional[str] = Field(default=None, max_length=60)
    photo_url: Optional[str] = Field(default=None, max_length=500)
    portfolio_url: Optional[str] = Field(default=None, max_length=500)
    visibility: Literal["public", "organizations", "private"] = "public"
    instruments: list[InstrumentInput] = Field(default_factory=list, max_length=30)


class PerformerProfileOut(BaseModel):
    id: int
    user_id: int
    stage_name: Optional[str]
    first_name: Optional[str]
    last_name: Optional[str]
    performer_type: str
    bio: Optional[str]
    city: Optional[str]
    country: str
    travel_radius_km: Optional[int]
    min_rate: Optional[float]
    currency: str
    phone: Optional[str]
    photo_url: Optional[str]
    portfolio_url: Optional[str]
    visibility: str
    instruments: list[InstrumentOut] = []
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class BillingProfileUpsert(BaseModel):
    settlement_type: Literal["individual", "business"] = "individual"
    legal_name: str = Field(min_length=2, max_length=250)
    tax_id: Optional[str] = Field(default=None, max_length=30)
    billing_address: str = Field(min_length=5, max_length=500)
    iban: Optional[str] = Field(default=None, max_length=34)

    @field_validator("tax_id")
    @classmethod
    def normalize_tax_id(cls, value: Optional[str]) -> Optional[str]:
        return "".join(char for char in value if char.isalnum()).upper() if value else None

    @field_validator("iban")
    @classmethod
    def normalize_iban(cls, value: Optional[str]) -> Optional[str]:
        if not value:
            return None
        normalized = "".join(value.split()).upper()
        if not normalized.isalnum() or not 15 <= len(normalized) <= 34:
            raise ValueError("Nieprawidłowy numer rachunku IBAN")
        return normalized

    @model_validator(mode="after")
    def business_requires_tax_id(self):
        if self.settlement_type == "business" and not self.tax_id:
            raise ValueError("NIP jest wymagany dla działalności")
        return self


class BillingProfileOut(BillingProfileUpsert):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime


class ConsentUpdate(BaseModel):
    terms_accepted: Optional[bool] = None
    terms_version: Optional[str] = Field(default=None, max_length=40)
    privacy_accepted: Optional[bool] = None
    privacy_version: Optional[str] = Field(default=None, max_length=40)
    marketing_consent: Optional[bool] = None

    @model_validator(mode="after")
    def accepted_consents_require_versions(self):
        if self.terms_accepted is True and not self.terms_version:
            raise ValueError("Wersja regulaminu jest wymagana przy akceptacji")
        if self.privacy_accepted is True and not self.privacy_version:
            raise ValueError("Wersja polityki prywatności jest wymagana przy akceptacji")
        return self


class ConsentOut(BaseModel):
    terms_version: Optional[str]
    terms_accepted_at: Optional[datetime]
    privacy_version: Optional[str]
    privacy_accepted_at: Optional[datetime]
    marketing_consent: bool
    marketing_updated_at: Optional[datetime]
    updated_at: datetime


class AvailabilityCreate(BaseModel):
    starts_at: datetime
    ends_at: datetime
    status: Literal["available", "unavailable"] = "available"
    note: Optional[str] = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def end_after_start(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("Koniec dostępności musi być później niż początek")
        return self


class AvailabilityOut(AvailabilityCreate):
    id: int
    profile_id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class EventPositionCreate(BaseModel):
    organization_id: int
    title: str = Field(min_length=1, max_length=150)
    instrument: Optional[str] = Field(default=None, max_length=100)
    quantity: int = Field(default=1, ge=1, le=500)
    fee: Optional[float] = Field(default=None, ge=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    notes: Optional[str] = None


class EventPositionOut(BaseModel):
    id: int
    event_id: int
    organization_id: int
    title: str
    instrument: Optional[str]
    quantity: int
    fee: Optional[float]
    currency: str
    status: str
    notes: Optional[str]
    created_at: datetime
    accepted_count: int = 0
    model_config = ConfigDict(from_attributes=True)


class EngagementCreate(BaseModel):
    performer_id: int
    fee: Optional[float] = Field(default=None, ge=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    response_deadline: Optional[datetime] = None
    message: Optional[str] = Field(default=None, max_length=5000)


class EngagementOut(BaseModel):
    id: int
    event_position_id: int
    performer_id: int
    status: str
    fee: Optional[float]
    currency: str
    response_deadline: Optional[datetime]
    message: Optional[str]
    responded_at: Optional[datetime]
    created_at: datetime
    event_id: Optional[int] = None
    event_title: Optional[str] = None
    event_date: Optional[str] = None
    position_title: Optional[str] = None
    instrument: Optional[str] = None
    performer_name: Optional[str] = None
    event_start_time: Optional[str] = None
    event_location: Optional[str] = None
    organization_name: Optional[str] = None
    contract_id: Optional[int] = None
    contract_status: Optional[str] = None
    employment_type: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class EngagementResponse(BaseModel):
    status: Literal["accepted", "declined"]


class DayPlanItemCreate(BaseModel):
    organization_id: int
    title: str = Field(min_length=1, max_length=180)
    starts_at: datetime
    ends_at: Optional[datetime] = None
    location: Optional[str] = Field(default=None, max_length=300)
    notes: Optional[str] = None
    sort_order: int = 0

    @model_validator(mode="after")
    def validate_time(self):
        if self.ends_at is not None and self.ends_at <= self.starts_at:
            raise ValueError("Koniec punktu planu musi być później niż początek")
        return self


class DayPlanItemOut(DayPlanItemCreate):
    id: int
    event_id: int
    model_config = ConfigDict(from_attributes=True)


class ContractGenerate(BaseModel):
    content: Optional[str] = Field(default=None, max_length=50000)
    # Szablon organizacji (kind=performer_engagement); bez niego działa dotychczasowy generator.
    template_id: Optional[int] = None

    @model_validator(mode="after")
    def content_or_template(self):
        if self.content and self.template_id:
            raise ValueError("Podaj treść umowy albo szablon, nie oba naraz")
        return self


class ContractAccept(BaseModel):
    accepted_by_name: str = Field(min_length=2, max_length=200)
    confirmed: bool


class ContractOut(BaseModel):
    id: int
    engagement_id: int
    status: str
    version: int
    content: str
    terms_hash: str
    generated_at: datetime
    sent_at: Optional[datetime]
    accepted_at: Optional[datetime]
    accepted_by_name: Optional[str]
    template_id: Optional[int] = None
    template_version: Optional[int] = None
    model_config = ConfigDict(from_attributes=True)


class DeviceTokenUpsert(BaseModel):
    token: str = Field(min_length=10, max_length=500)
    platform: Literal["ios", "android", "web"]


class NotificationOut(BaseModel):
    id: int
    user_id: int
    kind: str
    title: str
    body: str
    link: Optional[str]
    read_at: Optional[datetime]
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AuditLogOut(BaseModel):
    id: int
    organization_id: Optional[int]
    admin_id: Optional[int]
    user_id: Optional[int]
    action: str
    entity_type: str
    entity_id: Optional[str]
    payload_json: Optional[str]
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class TourHotelCreate(BaseModel):
    event_id: int
    organization_id: int
    hotel_name: str = Field(min_length=2, max_length=200)
    city: str = Field(min_length=2, max_length=100)
    address: Optional[str] = Field(default=None, max_length=255)
    confirmation_nr: Optional[str] = Field(default=None, max_length=100)
    contact_email: Optional[str] = Field(default=None, max_length=255)
    contact_phone: Optional[str] = Field(default=None, max_length=60)
    room_rate_eur: float = Field(default=120.0, ge=0)
    rooms_booked: int = Field(default=1, ge=1)
    free_cancellation_deadline: Optional[datetime] = None
    notes: Optional[str] = None


class TourHotelUpdate(BaseModel):
    hotel_name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    confirmation_nr: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    room_rate_eur: Optional[float] = None
    rooms_booked: Optional[int] = None
    free_cancellation_deadline: Optional[datetime] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class TourHotelOut(BaseModel):
    id: int
    event_id: int
    organization_id: int
    hotel_name: str
    city: str
    address: Optional[str]
    confirmation_nr: Optional[str]
    contact_email: Optional[str]
    contact_phone: Optional[str]
    room_rate_eur: float
    rooms_booked: int
    free_cancellation_deadline: Optional[datetime]
    status: str
    notes: Optional[str]
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class PerDiemCalculationRequest(BaseModel):
    country: str = Field(default="DE") # DE, AT, CH, FR, etc.
    musicians_count: int = Field(ge=1, default=32)
    concert_days: int = Field(ge=0, default=5)
    travel_days: int = Field(ge=0, default=2)
    off_days: int = Field(ge=0, default=1)
    custom_rate_eur: Optional[float] = None


class PerDiemCalculationResult(BaseModel):
    total_days: int
    musicians_count: int
    country: str
    daily_rate_eur: float
    travel_rate_eur: float
    total_per_musician_eur: float
    total_tour_per_diem_eur: float
    concert_days_cost_eur: float
    travel_days_cost_eur: float
    off_days_cost_eur: float
    recommended_cash_advance_eur: float
    budget_warning: Optional[str] = None


class ProductionMaterialCreate(BaseModel):
    organization_id: int
    event_id: Optional[int] = None
    file_relpath: str
    title: str = Field(min_length=2, max_length=255)
    material_type: str = Field(default="score")  # score, part, script, rider, audio, other
    target_cast_type: str = Field(default="all")  # all, musician, actor, vocalist, dancer, tech_crew
    target_section: Optional[str] = None  # np. Skrzypce I, Wiolonczele, Obsada Główna
    is_public_to_cast: bool = True


class ProductionMaterialOut(BaseModel):
    id: int
    organization_id: int
    event_id: Optional[int]
    file_relpath: str
    title: str
    material_type: str
    target_cast_type: str
    target_section: Optional[str]
    is_public_to_cast: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class MaterialAnnotationCreate(BaseModel):
    page_number: int = Field(ge=1, default=1)
    layer_type: str = Field(default="section_shared")  # section_shared, personal
    section: Optional[str] = None
    drawing_data_json: str = Field(default="[]")


class MaterialAnnotationOut(BaseModel):
    id: int
    material_id: int
    author_id: int
    author_role: str
    page_number: int
    layer_type: str
    section: Optional[str]
    drawing_data_json: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)



InvitationRole = Literal["member", "section_leader"]
InvitationStatus = Literal["pending", "accepted", "declined", "revoked", "expired"]


class InvitationCreate(BaseModel):
    email: Optional[str] = Field(default=None, max_length=255)
    performer_user_id: Optional[int] = None
    role: InvitationRole = "member"
    message: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        value = value.strip().lower()
        local, _, domain = value.partition("@")
        if not local or "." not in domain or " " in value:
            raise ValueError("Nieprawidłowy adres e-mail")
        return value

    @model_validator(mode="after")
    def identity_required(self):
        if self.email is None and self.performer_user_id is None:
            raise ValueError("Podaj e-mail albo performer_user_id")
        return self


class InvitationRedeem(BaseModel):
    # Długość tokenu sprawdza endpoint (404), żeby aplikacja dostała zwykły komunikat zamiast błędu walidacji.
    token: str = Field(max_length=2000)


class InvitationOrganizationOut(BaseModel):
    id: int
    name: str
    city: Optional[str]


class InvitationOut(BaseModel):
    id: int
    organization: InvitationOrganizationOut
    role: str
    status: InvitationStatus
    message: Optional[str]
    expires_at: datetime
    created_at: datetime


class AdminInvitationOut(InvitationOut):
    # Pola dodatkowe tylko dla panelu organizacji (nie trafiają do aplikacji wykonawcy).
    email: Optional[str]
    user_id: Optional[int]
    invitee_name: Optional[str]
    responded_at: Optional[datetime]


class PerformerMaterialOut(BaseModel):
    id: int
    event_id: Optional[int]
    title: str
    material_type: str
    target_section: Optional[str]
    page_count: Optional[int]
    updated_at: datetime
    file_etag: Optional[str]


class AdminMaterialOut(ProductionMaterialOut):
    original_filename: Optional[str] = None
    file_size: Optional[int] = None
    page_count: Optional[int] = None
    has_file: bool = False
    updated_at: Optional[datetime] = None


class PublicInvitationOrganizationOut(BaseModel):
    name: str
    city: Optional[str]


class PublicInvitationOut(BaseModel):
    organization: PublicInvitationOrganizationOut
    role: str
    status: InvitationStatus
    message: Optional[str]
    expires_at: datetime


class OnboardingStepOut(BaseModel):
    key: Literal["organization_details", "first_concert", "positions", "invite_musicians"]
    done: bool


class OnboardingOut(BaseModel):
    organization_id: int
    steps: list[OnboardingStepOut]
    completed: int
    total: int


SupportCategory = Literal["BILLING", "EVENTS", "NOTIFICATIONS", "INTEGRATIONS", "OTHER"]
SupportStatus = Literal["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]


class SupportTicketCreate(BaseModel):
    subject: str = Field(min_length=2, max_length=250)
    message: str = Field(min_length=1, max_length=10000)
    category: SupportCategory = "OTHER"


class SupportMessageCreate(BaseModel):
    message: str = Field(min_length=1, max_length=10000)


class SupportTicketOut(BaseModel):
    id: int
    organization_id: int
    subject: str
    category: str
    priority: str
    status: str
    created_at: datetime
    updated_at: datetime
    message_count: int
    last_message_at: Optional[datetime]
    awaiting_organization: bool


class SupportMessageOut(BaseModel):
    id: int
    author: Literal["organization", "support"]
    sender_name: Optional[str]
    message: str
    created_at: datetime


class SupportTicketDetailOut(SupportTicketOut):
    messages: list[SupportMessageOut]


class ContractVariableSpec(BaseModel):
    label: Optional[str] = Field(default=None, max_length=200)
    required: bool = True


class ContractTemplateCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    body_markdown: str = Field(min_length=1, max_length=100_000)
    variables_schema: dict[str, ContractVariableSpec] = Field(default_factory=dict)
    is_active: bool = True


class ContractTemplateUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=255)
    body_markdown: Optional[str] = Field(default=None, min_length=1, max_length=100_000)
    variables_schema: Optional[dict[str, ContractVariableSpec]] = None
    is_active: Optional[bool] = None


class ContractTemplatePreview(BaseModel):
    body_markdown: str = Field(max_length=100_000)
    variables_schema: dict[str, ContractVariableSpec] = Field(default_factory=dict)
    engagement_id: Optional[int] = None


class ContractTemplateOut(BaseModel):
    id: int
    family_id: str
    version: int
    is_current: bool
    name: str
    body_markdown: str
    variables_schema: dict[str, ContractVariableSpec]
    variables_used: list[str]
    is_active: bool
    is_draft_seed: bool
    contracts_count: int
    created_at: datetime
    updated_at: datetime


class ContractVariableOut(BaseModel):
    key: str
    label: str
    group: str
    sensitive: bool = False
    example: Optional[str] = None


class ContractPreviewOut(BaseModel):
    body_html: str
    text: str
    missing: list[str]
    billing_data_used: bool
