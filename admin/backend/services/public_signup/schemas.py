from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class OrganizationSignupRequest(BaseModel):
    organization_name: str = Field(min_length=2, max_length=200)
    contact_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=40)
    city: Optional[str] = Field(default=None, max_length=120)
    # bcrypt bierze pod uwagę tylko pierwsze 72 bajty hasła.
    password: str = Field(min_length=10, max_length=72)
    accepted_terms_version: str = Field(min_length=1, max_length=40)
    # Honeypot: pole ukryte w formularzu, wypełniają je tylko boty.
    website: Optional[str] = Field(default=None, max_length=500)

    @field_validator("organization_name", "contact_name", "accepted_terms_version", "phone", "city", mode="before")
    @classmethod
    def _collapse_whitespace(cls, value):
        # Normalizujemy przed walidacją długości, żeby same spacje nie przeszły jako nazwa.
        if isinstance(value, str):
            value = " ".join(value.split())
        return value

    @field_validator("phone", "city")
    @classmethod
    def _empty_to_none(cls, value: Optional[str]) -> Optional[str]:
        return value or None

    @field_validator("phone")
    @classmethod
    def _phone_format(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        digits = [ch for ch in value if ch.isdigit()]
        if len(digits) < 7 or any(not (ch.isdigit() or ch in "+ -()") for ch in value):
            raise ValueError("Nieprawidłowy numer telefonu")
        return value

    @field_validator("password")
    @classmethod
    def _password_strength(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Hasło jest za długie")
        if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
            raise ValueError("Hasło musi zawierać litery i cyfry")
        return value


class OrganizationSignupResponse(BaseModel):
    status: str
    organization_name: str
    trial_ends_at: datetime
    panel_url: str
    login_email: str
