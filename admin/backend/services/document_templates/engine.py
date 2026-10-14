"""Silnik szablonów dokumentów – API wywoływalne z innych modułów (kontrakt D).

Zasady:
- funkcje robią ``flush``, a ``commit`` należy do wywołującego (router);
- treść wydanego dokumentu jest niezmiennym snapshotem: ``body_html`` + ``content_json`` (bloki),
  ``content_hash`` = SHA-256 z ``body_html`` (UTF-8), więc odbiorca może go sam zweryfikować;
- w bazie trzymamy tylko hash tokenu dostępu; surowy token zwraca jedynie ``send``.
"""

import hashlib
import json
import os
import secrets
import uuid
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Mapping

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.document_templates import DocumentTemplate, IssuedDocument
from models.workforce import Organization, WorkforceAuditLog
from utils.object_storage import ObjectStorage

from . import rich_text
from .pdf import render_pdf


ACCESS_TOKEN_TTL_DAYS = 30
OPEN_STATUSES = ("sent", "viewed")
KINDS = ("b2b_service", "performer_engagement")
SCOPES = ("platform", "organization")
TRIAL_NOT_APPLICABLE = "nie dotyczy"


class MissingVariablesError(HTTPException):
    """Brakująca lub pusta wymagana zmienna – 422 z listą kluczy w ``detail.missing``."""

    def __init__(self, missing: list[str]):
        self.missing = missing
        super().__init__(status_code=422, detail={"message": "Uzupełnij brakujące zmienne dokumentu", "missing": missing})


@dataclass
class RenderedDocument:
    body_html: str
    blocks: list[dict]
    content_hash: str
    missing: list[str] = field(default_factory=list)
    values: dict[str, str] = field(default_factory=dict)


@dataclass
class ContractTerms:
    start_date: date
    monthly_fee: float | None = None
    currency: str = "PLN"
    payment_term_days: int = 14
    notice_period_days: int = 30

    def to_json(self) -> str:
        return json.dumps({**asdict(self), "start_date": self.start_date.isoformat()}, ensure_ascii=False)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: datetime | None) -> datetime | None:
    # SQLite zwraca daty bez strefy; zapisujemy zawsze UTC.
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


# ————— Render —————

def format_value(value: Any) -> str | None:
    """Wartość zmiennej jako tekst do dokumentu (daty DD.MM.RRRR, kwoty „1 234,50” ze spacją niełamliwą U+00A0)."""
    if value is None:
        return None
    if isinstance(value, bool):
        return "tak" if value else "nie"
    if isinstance(value, datetime):
        value = value.date()
    if isinstance(value, date):
        return value.strftime("%d.%m.%Y")
    if isinstance(value, int):
        return str(value)
    if isinstance(value, (float, Decimal)):
        return f"{value:,.2f}".replace(",", "\u00a0").replace(".", ",")
    return str(value)


def parse_schema(raw: str | Mapping | None) -> dict[str, dict]:
    if not raw:
        return {}
    data = json.loads(raw) if isinstance(raw, str) else dict(raw)
    return {str(key): dict(value or {}) for key, value in data.items()}


def render(body_markdown: str, variables: Mapping[str, Any], *, variables_schema: str | Mapping | None = None, strict: bool = True) -> RenderedDocument:
    """Renderuje Markdown z ``{{zmiennymi}}`` do bezpiecznego HTML.

    Zmienna jest brakująca, gdy nie ma jej w ``variables`` albo jest pusta – chyba że schemat
    oznacza ją ``"required": false`` (wtedy wstawiamy pusty tekst). ``strict=True`` rzuca
    ``MissingVariablesError``; ``strict=False`` (podgląd) oznacza braki ``<mark>``.
    """
    schema = parse_schema(variables_schema)
    values = {key: format_value(value) for key, value in variables.items()}
    missing: list[str] = []
    used: dict[str, str] = {}

    def value_for(key: str) -> str | None:
        value = values.get(key)
        if value is None or not value.strip():
            if key in schema and not schema[key].get("required", True):
                used[key] = ""
                return ""
            if key not in missing:
                missing.append(key)
            return None
        used[key] = value
        return value

    blocks = rich_text.resolve(rich_text.parse(body_markdown), value_for)
    if strict and missing:
        raise MissingVariablesError(missing)
    body_html = rich_text.to_html(blocks)
    return RenderedDocument(body_html=body_html, blocks=blocks, content_hash=sha256_hex(body_html), missing=missing, values=used)


def validate_template_body(body_markdown: str) -> None:
    invalid = rich_text.invalid_placeholders(body_markdown)
    if invalid:
        raise HTTPException(status_code=422, detail={"message": "Nieprawidłowe zmienne w treści szablonu", "invalid": invalid})


# ————— Zmienne umowy B2B —————

def platform_variables() -> dict[str, str | None]:
    return {
        "platform.legal_name": os.getenv("PLATFORM_LEGAL_NAME"),
        "platform.tax_id": os.getenv("PLATFORM_TAX_ID"),
        "platform.address": os.getenv("PLATFORM_ADDRESS"),
        "platform.email": os.getenv("PLATFORM_EMAIL"),
    }


def organization_variables(organization: Organization) -> dict[str, Any]:
    return {
        "organization.name": organization.name,
        "organization.legal_name": organization.legal_name,
        "organization.tax_id": organization.tax_id,
        "organization.address_line": organization.address_line,
        "organization.postal_code": organization.postal_code,
        "organization.city": organization.city,
        "organization.contact_name": organization.contact_name,
        "organization.contact_email": organization.contact_email,
    }


def b2b_variables(organization: Organization, terms: ContractTerms, overrides: Mapping[str, str] | None = None, *, today: date | None = None) -> dict[str, Any]:
    """Zmienne umowy B2B: dane organizacji i platformy, warunki umowy, ``today`` + nadpisania.

    Warunków (``contract.*``) i ``today`` nie da się nadpisać tekstem – idą z ``terms``, żeby
    harmonogram płatności i treść umowy nie mogły się rozjechać.
    """
    blocked = sorted(key for key in (overrides or {}) if key.startswith("contract.") or key == "today")
    if blocked:
        raise HTTPException(status_code=422, detail={"message": "Warunki umowy ustaw w polach umowy, nie w nadpisaniach", "invalid": blocked})
    monthly_fee = terms.monthly_fee if terms.monthly_fee is not None else organization.monthly_fee_pln
    values: dict[str, Any] = {
        **organization_variables(organization),
        **platform_variables(),
        "contract.start_date": terms.start_date,
        "contract.monthly_fee": float(monthly_fee) if monthly_fee is not None else None,
        "contract.currency": terms.currency,
        "contract.payment_term_days": terms.payment_term_days,
        "contract.notice_period_days": terms.notice_period_days,
        "contract.trial_ends_at": organization.trial_ends_at or TRIAL_NOT_APPLICABLE,
        "today": today or now_utc().date(),
    }
    values.update(overrides or {})
    return values


# ————— Szablony —————

def create_template(
    db: Session,
    *,
    kind: str,
    name: str,
    body_markdown: str,
    variables_schema: Mapping | None = None,
    scope: str = "platform",
    organization_id: int | None = None,
    is_active: bool = True,
    created_by_admin_id: int | None = None,
    created_by_user_id: int | None = None,
) -> DocumentTemplate:
    validate_template_body(body_markdown)
    if scope == "organization" and not organization_id:
        raise HTTPException(status_code=422, detail="Szablon organizacji wymaga organization_id")
    row = DocumentTemplate(
        family_id=str(uuid.uuid4()),
        version=1,
        is_current=True,
        scope=scope,
        organization_id=organization_id if scope == "organization" else None,
        kind=kind,
        name=name,
        body_markdown=body_markdown,
        variables_schema=json.dumps(dict(variables_schema or {}), ensure_ascii=False),
        is_active=is_active,
        created_by_admin_id=created_by_admin_id,
        created_by_user_id=created_by_user_id,
    )
    db.add(row)
    db.flush()
    return row


def sent_documents_count(db: Session, template: DocumentTemplate) -> int:
    return db.query(IssuedDocument).filter(IssuedDocument.template_id == template.id, IssuedDocument.sent_at.isnot(None)).count()


def update_template(
    db: Session,
    template: DocumentTemplate,
    changes: Mapping[str, Any],
    *,
    updated_by_admin_id: int | None = None,
    updated_by_user_id: int | None = None,
    force_new_version: bool = False,
) -> tuple[DocumentTemplate, bool]:
    """Zmienia szablon. Gdy treść, nazwa lub schemat zmienia się w wersji użytej już w wysłanym
    dokumencie, powstaje nowa wersja (stara zostaje bez zmian). Zwraca (szablon, czy_nowa_wersja).

    ``force_new_version=True`` wymusza nową wersję przy zmianie treści także wtedy, gdy szablon
    jest użyty poza IssuedDocument (np. w umowach wykonawców modułu workforce)."""
    if not template.is_current:
        raise HTTPException(status_code=409, detail="Edytować można tylko aktualną wersję szablonu")
    changes = dict(changes)
    if "body_markdown" in changes:
        validate_template_body(changes["body_markdown"])
    if "variables_schema" in changes:
        changes["variables_schema"] = json.dumps(dict(changes["variables_schema"] or {}), ensure_ascii=False)
    content_fields = {"name", "body_markdown", "variables_schema"}
    content_changed = any(key in content_fields and getattr(template, key) != value for key, value in changes.items())
    if content_changed and (force_new_version or sent_documents_count(db, template)):
        template.is_current = False
        new_version = DocumentTemplate(
            family_id=template.family_id,
            version=template.version + 1,
            is_current=True,
            scope=template.scope,
            organization_id=template.organization_id,
            kind=template.kind,
            name=template.name,
            body_markdown=template.body_markdown,
            variables_schema=template.variables_schema,
            is_active=template.is_active,
            created_by_admin_id=updated_by_admin_id,
            created_by_user_id=updated_by_user_id,
        )
        for key, value in changes.items():
            setattr(new_version, key, value)
        db.add(new_version)
        db.flush()
        return new_version, True
    for key, value in changes.items():
        setattr(template, key, value)
    db.flush()
    return template, False


# ————— Wydanie i wysyłka —————

def issue(
    db: Session,
    template: DocumentTemplate,
    variables: Mapping[str, Any],
    *,
    recipient_name: str,
    recipient_email: str,
    organization_id: int | None = None,
    recipient_user_id: int | None = None,
    contract_terms: ContractTerms | None = None,
    issuer_name: str | None = None,
    title: str | None = None,
    issued_by_admin_id: int | None = None,
    issued_by_user_id: int | None = None,
) -> IssuedDocument:
    """Tworzy dokument (status ``draft``) ze snapshotem treści. Braki zmiennych → 422."""
    if not template.is_current or not template.is_active:
        raise HTTPException(status_code=409, detail="Szablon jest nieaktywny albo nieaktualny")
    rendered = render(template.body_markdown, variables, variables_schema=template.variables_schema, strict=True)
    document = IssuedDocument(
        template_id=template.id,
        template_version=template.version,
        kind=template.kind,
        organization_id=organization_id,
        recipient_user_id=recipient_user_id,
        title=title or template.name,
        body_html=rendered.body_html,
        content_json=json.dumps(rendered.blocks, ensure_ascii=False),
        content_hash=rendered.content_hash,
        variables_json=json.dumps(rendered.values, ensure_ascii=False),
        contract_terms_json=contract_terms.to_json() if contract_terms else None,
        issuer_name=issuer_name or os.getenv("PLATFORM_LEGAL_NAME") or "Group Admin",
        recipient_name=recipient_name,
        recipient_email=recipient_email,
        status="draft",
        created_by_admin_id=issued_by_admin_id,
        created_by_user_id=issued_by_user_id,
    )
    db.add(document)
    db.flush()
    return document


def access_url(token: str) -> str:
    return f"{os.getenv('LANDING_BASE_URL', 'http://localhost:3200').rstrip('/')}/umowa/{token}"


def send(db: Session, document: IssuedDocument, *, ttl_days: int = ACCESS_TOKEN_TTL_DAYS) -> str:
    """Nadaje nowy token dostępu (poprzedni przestaje działać) i ustawia ``sent``. Zwraca surowy token."""
    if document.revoked_at or document.status in ("accepted", "rejected"):
        raise HTTPException(status_code=409, detail="Tego dokumentu nie można już wysłać")
    token = secrets.token_urlsafe(32)
    now = now_utc()
    document.access_token_hash = sha256_hex(token)
    document.sent_at = now
    document.expires_at = now + timedelta(days=ttl_days)
    if document.status != "viewed":
        document.status = "sent"
    db.flush()
    return token


def effective_status(document: IssuedDocument, now: datetime | None = None) -> str:
    expires_at = _aware(document.expires_at)
    if document.status in OPEN_STATUSES and expires_at and expires_at <= (now or now_utc()):
        return "expired"
    return document.status


def get_by_token(db: Session, token: str, *, for_update: bool = False) -> IssuedDocument:
    """404 dla nieznanego tokenu, 410 dla dokumentu unieważnionego lub wygasłego.

    ``for_update=True`` blokuje wiersz do końca transakcji (accept/reject), żeby dwie równoległe
    decyzje nie przeszły obie sprawdzenia statusu. Na SQLite to no-op."""
    query = db.query(IssuedDocument).filter(IssuedDocument.access_token_hash == sha256_hex(token or ""))
    document = (query.with_for_update() if for_update else query).first()
    if not document:
        raise HTTPException(status_code=404, detail="Nie znaleziono dokumentu")
    if document.revoked_at or effective_status(document) == "expired":
        raise HTTPException(status_code=410, detail="Link do dokumentu wygasł albo dokument został unieważniony")
    return document


def mark_viewed(db: Session, document: IssuedDocument) -> bool:
    if document.status != "sent":
        return False
    document.status = "viewed"
    document.viewed_at = now_utc()
    db.flush()
    return True


def _require_open(document: IssuedDocument) -> None:
    if document.revoked_at or effective_status(document) not in OPEN_STATUSES:
        raise HTTPException(status_code=409, detail="Dokument nie oczekuje już na decyzję")


def accept(db: Session, document: IssuedDocument, *, full_name: str, ip: str | None, user_agent: str | None, position: str | None = None, storage: ObjectStorage | None = None) -> IssuedDocument:
    """Akceptacja w formie dokumentowej: zapis osoby, czasu, IP, user-agenta i hasha + PDF w prywatnym storage."""
    _require_open(document)
    now = now_utc()
    document.status = "accepted"
    document.accepted_at = now
    document.accepted_by_name = full_name.strip()
    document.accepted_by_position = (position or "").strip() or None
    document.accepted_by_ip = ip
    document.accepted_by_user_agent = (user_agent or "")[:1000] or None
    document.acceptance_hash = sha256_hex(
        json.dumps(
            {
                "document_id": document.id,
                "content_hash": document.content_hash,
                "accepted_at": now.isoformat(),
                "accepted_by_name": document.accepted_by_name,
                "accepted_by_position": document.accepted_by_position,
                "accepted_by_ip": ip,
                "accepted_by_user_agent": document.accepted_by_user_agent,
            },
            ensure_ascii=False,
            sort_keys=True,
        )
    )
    store_pdf(document, build_pdf(document), storage)
    db.flush()
    return document


def reject(db: Session, document: IssuedDocument, *, reason: str | None = None) -> IssuedDocument:
    _require_open(document)
    document.status = "rejected"
    document.rejected_at = now_utc()
    document.rejection_reason = (reason or "").strip() or None
    db.flush()
    return document


def revoke(db: Session, document: IssuedDocument) -> IssuedDocument:
    """Unieważnienie: status ``expired`` + ``revoked_at``; link zwraca 410."""
    if document.revoked_at or document.status in ("accepted", "rejected"):
        raise HTTPException(status_code=409, detail="Tego dokumentu nie można unieważnić")
    document.status = "expired"
    document.revoked_at = now_utc()
    db.flush()
    return document


# ————— PDF —————

def build_pdf(document: IssuedDocument) -> bytes:
    return render_pdf(document, json.loads(document.content_json))


def store_pdf(document: IssuedDocument, content: bytes, storage: ObjectStorage | None = None) -> str:
    key = f"issued-documents/{document.organization_id or 'none'}/{document.id}-{secrets.token_hex(8)}.pdf"
    (storage or ObjectStorage()).put(key, content, "application/pdf")
    document.pdf_key = key
    return key


def load_pdf(document: IssuedDocument, storage: ObjectStorage | None = None) -> bytes:
    """PDF zaakceptowanego dokumentu z prywatnego storage; dla pozostałych generowany na bieżąco."""
    if document.pdf_key:
        return (storage or ObjectStorage()).get(document.pdf_key)
    return build_pdf(document)


def pdf_filename(document: IssuedDocument) -> str:
    """Np. ``umowa-filharmonia-krakowska-v2.pdf``; bez organizacji ``dokument-<id>.pdf``."""
    organization = document.organization
    if organization is None:
        return f"dokument-{document.id}.pdf"
    version = f"-v{document.template_version}" if document.template_version else ""
    return f"umowa-{organization.slug}{version}.pdf"


# ————— Odczyt —————

def public_out(document: IssuedDocument) -> dict:
    """Kształt ``PublicDocumentOut`` z kontraktu D (konsument: Landing ``/umowa/[token]``)."""
    status = "expired" if document.revoked_at else effective_status(document)
    return {
        "title": document.title,
        "body_html": document.body_html,
        "content_hash": document.content_hash,
        "status": status,
        "issuer": {"name": document.issuer_name},
        "recipient": {"name": document.recipient_name, "email": document.recipient_email},
        "issued_at": _aware(document.sent_at),
        "expires_at": _aware(document.expires_at),
        "accepted_at": _aware(document.accepted_at),
        "accepted_by_name": document.accepted_by_name,
        "pdf_available": status == "accepted",
    }


def audit(db: Session, action: str, *, document: IssuedDocument | None = None, organization_id: int | None = None, admin_id: int | None = None, user_id: int | None = None, details: Mapping | None = None) -> None:
    db.add(
        WorkforceAuditLog(
            admin_id=admin_id,
            user_id=user_id,
            organization_id=organization_id if organization_id is not None else (document.organization_id if document else None),
            action=action,
            entity_type="document",
            entity_id=str(document.id) if document else None,
            payload_json=json.dumps(dict(details), ensure_ascii=False, default=str) if details else None,
        )
    )
