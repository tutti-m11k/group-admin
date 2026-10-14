from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


Kind = Literal["b2b_service", "performer_engagement"]


class VariableSpec(BaseModel):
    label: Optional[str] = Field(default=None, max_length=200)
    required: bool = True


class TemplateCreate(BaseModel):
    kind: Kind = "b2b_service"
    name: str = Field(min_length=2, max_length=255)
    body_markdown: str = Field(min_length=1, max_length=100_000)
    variables_schema: dict[str, VariableSpec] = Field(default_factory=dict)
    is_active: bool = True


class TemplateUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=255)
    body_markdown: Optional[str] = Field(default=None, min_length=1, max_length=100_000)
    variables_schema: Optional[dict[str, VariableSpec]] = None
    is_active: Optional[bool] = None


class TemplatePreview(BaseModel):
    body_markdown: str = Field(max_length=100_000)
    variables_schema: dict[str, VariableSpec] = Field(default_factory=dict)
    tenant_id: Optional[int] = None


class ContractTermsIn(BaseModel):
    start_date: date
    monthly_fee: Optional[float] = Field(default=None, ge=0)
    currency: str = Field(default="PLN", min_length=3, max_length=3)
    payment_term_days: int = Field(default=14, ge=0, le=365)
    notice_period_days: int = Field(default=30, ge=0, le=730)


class DocumentDraft(BaseModel):
    template_id: int
    contract: ContractTermsIn
    overrides: dict[str, str] = Field(default_factory=dict)


class DocumentIssue(DocumentDraft):
    recipient_name: Optional[str] = Field(default=None, max_length=255)
    recipient_email: Optional[EmailStr] = None
    send: bool = True


class PublicAccept(BaseModel):
    full_name: str = Field(min_length=3, max_length=200)
    position: Optional[str] = Field(default=None, max_length=200)
    confirm: Literal[True]


class PublicReject(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=2000)
