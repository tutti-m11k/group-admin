from __future__ import annotations
from typing import Literal
from pydantic import BaseModel, field_validator


class MessageBase(BaseModel):
    subject: str
    message: str

    @field_validator("subject")
    @classmethod
    def validate_subject(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Temat nie może być pusty.")
        if len(cleaned) > 255:
            raise ValueError("Temat może mieć maksymalnie 255 znaków.")
        return cleaned

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Treść wiadomości nie może być pusta.")
        if len(cleaned) > 5000:
            raise ValueError("Treść wiadomości jest zbyt długa (maksymalnie 5000 znaków).")
        return cleaned


class RoleMessageRequest(MessageBase):
    role: Literal["rodzic", "nauczyciel"]

    @field_validator("role", mode="before")
    @classmethod
    def normalize_role(cls, value: str) -> str:
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized:
                return normalized
        raise ValueError("Nieprawidłowa rola.")


class MailingResponse(BaseModel):
    detail: str


class FacilitiesMessageRequest(MessageBase):
    facility_ids: list[int]

    @field_validator("facility_ids")
    @classmethod
    def validate_facility_ids(cls, value: list[int]) -> list[int]:
        if not value:
            raise ValueError("Lista placówek nie może być pusta.")
        if len(set(value)) != len(value):
            raise ValueError("Lista placówek zawiera duplikaty.")
        if any(f_id <= 0 for f_id in value):
            raise ValueError("Identyfikator placówki musi być dodatnią liczbą całkowitą.")
        return value
