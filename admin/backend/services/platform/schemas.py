from datetime import date
from typing import Annotated, Literal, Optional, Union

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class PlatformLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class TenantCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    domain: str = Field(min_length=2, max_length=255)
    infra_name: str = Field(min_length=2, max_length=120)
    contact_name: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    notes: Optional[str] = None


class TenantUpdate(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    infra_name: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[Literal["TRIAL", "ACTIVE", "SUSPENDED", "CANCELLED"]] = None
    monthly_fee_pln: Optional[float] = Field(default=None, ge=0)
    ai_credit_margin_pct: Optional[float] = Field(default=None, ge=0)
    rate_notes: Optional[str] = None
    legal_name: Optional[str] = Field(default=None, max_length=255)
    tax_id: Optional[str] = None
    address_line: Optional[str] = Field(default=None, max_length=255)
    postal_code: Optional[str] = None
    city: Optional[str] = Field(default=None, max_length=120)

    @field_validator("tax_id")
    @classmethod
    def _valid_nip(cls, value):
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
    def _valid_postal_code(cls, value):
        if not value:
            return None
        value = value.strip()
        if len(value) != 6 or value[2] != "-" or not (value[:2] + value[3:]).isdigit():
            raise ValueError("Kod pocztowy w formacie 00-000")
        return value


class PaymentCreate(BaseModel):
    due_date: date
    amount: float = Field(gt=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    note: Optional[str] = None


class PaymentUpdate(BaseModel):
    due_date: Optional[date] = None
    amount: Optional[float] = Field(default=None, gt=0)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    status: Optional[Literal["PENDING", "PAID", "OVERDUE"]] = None
    note: Optional[str] = None


class PaymentScheduleGenerate(BaseModel):
    start_date: date
    frequency: Literal["monthly", "quarterly", "semiannual", "yearly"]
    count: Optional[int] = Field(default=None, ge=1)
    end_date: Optional[date] = None
    amount: Optional[float] = Field(default=None, gt=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    day_of_month: Optional[Union[Annotated[int, Field(ge=1, le=28)], Literal["last"]]] = None
    note_template: Optional[str] = Field(default="Abonament {period}", max_length=500)
    dry_run: bool = False
    replace_future_pending: bool = False

    @model_validator(mode="after")
    def _count_xor_end_date(self):
        if (self.count is None) == (self.end_date is None):
            raise ValueError("Podaj dokładnie jedno: liczbę rat (count) albo datę końcową (end_date)")
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("Data końcowa nie może być wcześniejsza niż data startu")
        return self

class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=10000)
    target_tenant_type: Literal["ALL", "PRO_ONLY", "SPECIFIC"] = "ALL"
    target_tenant_ids: list[str] = Field(default_factory=list)
    is_active: bool = True
    banner_level: Literal["INFO", "WARNING", "CRITICAL"] = "INFO"


class AnnouncementUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    target_tenant_type: Optional[Literal["ALL", "PRO_ONLY", "SPECIFIC"]] = None
    target_tenant_ids: Optional[list[str]] = None
    is_active: Optional[bool] = None
    banner_level: Optional[Literal["INFO", "WARNING", "CRITICAL"]] = None


class TeamInvite(BaseModel):
    email: EmailStr
    role: Literal["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"]


class TeamRoleUpdate(BaseModel):
    role: Literal["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"]


class TicketCreate(BaseModel):
    tenant_id: int
    subject: str = Field(min_length=2, max_length=250)
    category: Literal["BILLING", "EVENTS", "NOTIFICATIONS", "INTEGRATIONS", "OTHER"] = "OTHER"
    priority: Literal["LOW", "MEDIUM", "HIGH", "URGENT"] = "MEDIUM"
    message: str = Field(min_length=1, max_length=10000)


class TicketReply(BaseModel):
    message: str = Field(min_length=1, max_length=10000)


class TicketStatusUpdate(BaseModel):
    status: Literal["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]
    priority: Optional[Literal["LOW", "MEDIUM", "HIGH", "URGENT"]] = None


class TicketAssign(BaseModel):
    assigned_to_user_id: int
