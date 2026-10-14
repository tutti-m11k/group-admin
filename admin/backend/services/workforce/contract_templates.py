"""Szablony umów organizacji z wykonawcami (etap 2a, kind=performer_engagement).

Silnik renderowania należy do Backoffice (services/document_templates/engine.py); tu są
katalog zmiennych angażu, reguły dostępu organizacji i zamiana bloków na tekst dla
``Contract.content`` (PDF w utils/contract_pdf.py i aplikacja mobilna pokazują zwykły tekst).
"""

from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from database import get_db
from models.document_templates import DocumentTemplate
from models.workforce import (
    Contract,
    DayPlanItem,
    Engagement,
    EventPosition,
    Organization,
    PerformerBillingProfile,
    PerformerProfile,
)
from services.document_templates import engine, rich_text
from services.document_templates.default_templates import B2B_VARIABLES
from utils.field_encryption import decrypt_field
from utils.security import get_current_admin

from .router import _audit, _display_name, _require_org_access
from .schemas import (
    ContractPreviewOut,
    ContractTemplateCreate,
    ContractTemplateOut,
    ContractTemplatePreview,
    ContractTemplateUpdate,
    ContractVariableOut,
)


admin_router = APIRouter()

KIND = "performer_engagement"
EDIT_ROLES = {"owner", "manager", "finance"}
# Te same role co audytowany podgląd danych rozliczeniowych (GET /engagements/{id}/billing-profile).
BILLING_ROLES = {"owner", "manager", "finance"}
BILLING_PREFIX = "performer.billing."
DRAFT_MARKER = "(SZKIC"

SETTLEMENT_LABELS = {"individual": "osoba fizyczna", "business": "działalność gospodarcza"}

ORGANIZATION_KEYS = list(engine.organization_variables(Organization()).keys())

VARIABLES: dict[str, dict[str, Any]] = {
    **{key: {"label": B2B_VARIABLES.get(key, {}).get("label", key), "group": "Organizacja"} for key in ORGANIZATION_KEYS},
    "performer.full_name": {"label": "Imię i nazwisko wykonawcy (lub pseudonim)", "group": "Wykonawca"},
    "performer.email": {"label": "E-mail wykonawcy", "group": "Wykonawca"},
    "performer.city": {"label": "Miasto wykonawcy", "group": "Wykonawca"},
    "performer.billing.settlement_type": {"label": "Forma rozliczenia", "group": "Dane rozliczeniowe", "sensitive": True},
    "performer.billing.legal_name": {"label": "Nazwa / imię i nazwisko do rozliczeń", "group": "Dane rozliczeniowe", "sensitive": True},
    "performer.billing.tax_id": {"label": "NIP wykonawcy", "group": "Dane rozliczeniowe", "sensitive": True},
    "performer.billing.address": {"label": "Adres rozliczeniowy", "group": "Dane rozliczeniowe", "sensitive": True},
    "performer.billing.iban": {"label": "Numer rachunku (IBAN)", "group": "Dane rozliczeniowe", "sensitive": True},
    "event.title": {"label": "Nazwa wydarzenia", "group": "Wydarzenie"},
    "event.date": {"label": "Data wydarzenia", "group": "Wydarzenie"},
    "event.start_time": {"label": "Godzina rozpoczęcia", "group": "Wydarzenie"},
    "event.venue": {"label": "Miejsce wydarzenia", "group": "Wydarzenie"},
    "event.dayplan": {"label": "Plan dnia (skrót)", "group": "Wydarzenie"},
    "position.name": {"label": "Pozycja w obsadzie", "group": "Angaż"},
    "position.instrument": {"label": "Instrument / specjalizacja", "group": "Angaż"},
    "engagement.rate": {"label": "Wynagrodzenie", "group": "Angaż"},
    "engagement.currency": {"label": "Waluta", "group": "Angaż"},
    "engagement.response_deadline": {"label": "Termin odpowiedzi na propozycję", "group": "Angaż"},
    "today": {"label": "Data wystawienia", "group": "System"},
}

SAMPLE_VALUES: dict[str, Any] = {
    "organization.name": "Filharmonia Przykładowa",
    "organization.legal_name": "Filharmonia Przykładowa sp. z o.o.",
    "organization.tax_id": "0000000000",
    "organization.address_line": "ul. Koncertowa 1",
    "organization.postal_code": "00-001",
    "organization.city": "Wrocław",
    "organization.contact_name": "Anna Kowalska",
    "organization.contact_email": "biuro@example.com",
    "performer.full_name": "Jan Nowak",
    "performer.email": "jan.nowak@example.com",
    "performer.city": "Kraków",
    "performer.billing.settlement_type": "osoba fizyczna",
    "performer.billing.legal_name": "Jan Nowak",
    "performer.billing.tax_id": "",
    "performer.billing.address": "ul. Muzyczna 2, 30-001 Kraków",
    "performer.billing.iban": "PL00 0000 0000 0000 0000 0000 0000",
    "event.title": "Koncert symfoniczny",
    "event.date": date(2026, 11, 20),
    "event.start_time": "19:00",
    "event.venue": "Sala koncertowa",
    "event.dayplan": "16:00 Próba orkiestry (Sala koncertowa)\n19:00 Koncert",
    "position.name": "Skrzypce I",
    "position.instrument": "Skrzypce",
    "engagement.rate": 1200.0,
    "engagement.currency": "PLN",
    "engagement.response_deadline": date(2026, 11, 1),
    "today": date(2026, 10, 14),
}


# ————— Szkice startowe —————

DRAFT_NOTICE = (
    "**SZKIC – DOKUMENT DO WERYFIKACJI PRAWNEJ. To nie jest porada prawna. Nie zawieraj umowy "
    "na podstawie tej wersji bez sprawdzenia jej przez prawnika lub księgowego.**"
)

DRAFT_PARTIES = """zawarta w dniu {{today}} w formie dokumentowej pomiędzy:

**{{organization.legal_name}}**, {{organization.address_line}}, {{organization.postal_code}} {{organization.city}}, NIP {{organization.tax_id}}, reprezentowaną przez {{organization.contact_name}}, zwaną dalej „Zamawiającym”,

a

**{{performer.billing.legal_name}}**, zwanym dalej „Wykonawcą”:

- forma rozliczenia: {{performer.billing.settlement_type}}
- adres: {{performer.billing.address}}
- NIP (jeśli dotyczy): {{performer.billing.tax_id}}
- e-mail: {{performer.email}}"""

DRAFT_SCHEMA = {
    "organization.legal_name": {"label": "Pełna nazwa prawna organizacji", "required": True},
    "performer.billing.tax_id": {"label": "NIP wykonawcy (jeśli dotyczy)", "required": False},
    "performer.billing.iban": {"label": "Numer rachunku (IBAN)", "required": False},
    "event.dayplan": {"label": "Plan dnia (skrót)", "required": False},
    "engagement.response_deadline": {"label": "Termin odpowiedzi", "required": False},
}

DRAFT_TEMPLATES = [
    (
        "Umowa o dzieło – wykonanie partii (SZKIC – do weryfikacji prawnej)",
        f"""# Umowa o dzieło

{DRAFT_NOTICE}

{DRAFT_PARTIES}

## § 1. Przedmiot umowy

1. Wykonawca zobowiązuje się wykonać dzieło: artystyczne wykonanie partii „{{{{position.name}}}}” ({{{{position.instrument}}}}) podczas wydarzenia „{{{{event.title}}}}” w dniu {{{{event.date}}}} o godz. {{{{event.start_time}}}}, miejsce: {{{{event.venue}}}}.
2. Wykonawca wykona dzieło osobiście, z należytą starannością i zgodnie z planem dnia przekazanym przez Zamawiającego.

## § 2. Wynagrodzenie

1. Za wykonanie dzieła Wykonawcy przysługuje wynagrodzenie w kwocie {{{{engagement.rate}}}} {{{{engagement.currency}}}}.
2. Wynagrodzenie zostanie wypłacone na rachunek {{{{performer.billing.iban}}}} w terminie 14 dni od wykonania dzieła.

## § 3. Plan dnia

{{{{event.dayplan}}}}

## § 4. Postanowienia końcowe

1. W sprawach nieuregulowanych stosuje się przepisy Kodeksu cywilnego.
2. Akceptacja umowy w aplikacji Group Admin utrwala jej treść, czas akceptacji i sumę kontrolną dokumentu.
""",
    ),
    (
        "Umowa zlecenia – udział w próbach i koncercie (SZKIC – do weryfikacji prawnej)",
        f"""# Umowa zlecenia

{DRAFT_NOTICE}

{DRAFT_PARTIES}

## § 1. Przedmiot zlecenia

1. Zamawiający zleca, a Wykonawca przyjmuje do wykonania udział w próbach i wydarzeniu „{{{{event.title}}}}” na pozycji „{{{{position.name}}}}” ({{{{position.instrument}}}}).
2. Wydarzenie odbędzie się w dniu {{{{event.date}}}} o godz. {{{{event.start_time}}}}, miejsce: {{{{event.venue}}}}.
3. Harmonogram prób i wydarzenia:

{{{{event.dayplan}}}}

## § 2. Wynagrodzenie

1. Za wykonanie zlecenia Wykonawcy przysługuje wynagrodzenie w kwocie {{{{engagement.rate}}}} {{{{engagement.currency}}}}.
2. Wynagrodzenie zostanie wypłacone na rachunek {{{{performer.billing.iban}}}} w terminie 14 dni od wykonania zlecenia.
3. Rozliczenie składek i podatków wymaga weryfikacji przez księgowość Zamawiającego.

## § 3. Postanowienia końcowe

1. W sprawach nieuregulowanych stosuje się przepisy Kodeksu cywilnego.
2. Akceptacja umowy w aplikacji Group Admin utrwala jej treść, czas akceptacji i sumę kontrolną dokumentu.
""",
    ),
]


# ————— Pomocnicze —————

def _can(db: Session, admin, organization_id: int, roles: set[str]) -> bool:
    try:
        _require_org_access(db, admin, organization_id, roles)
    except HTTPException:
        return False
    return True


def _organization_or_404(db: Session, organization_id: int) -> Organization:
    organization = db.query(Organization).filter(Organization.id == organization_id).first()
    if not organization:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    return organization


def _organization_templates(db: Session, organization_id: int):
    return db.query(DocumentTemplate).filter(
        DocumentTemplate.scope == "organization",
        DocumentTemplate.organization_id == organization_id,
        DocumentTemplate.kind == KIND,
    )


def organization_template_or_404(db: Session, organization_id: int, template_id: int) -> DocumentTemplate:
    row = _organization_templates(db, organization_id).filter(DocumentTemplate.id == template_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono szablonu umowy")
    return row


def _validate_variables(body_markdown: str, schema: dict) -> None:
    engine.validate_template_body(body_markdown)
    unknown = sorted({key for key in rich_text.extract_variables(body_markdown) if key not in VARIABLES} | {key for key in schema if key not in VARIABLES})
    if unknown:
        raise HTTPException(status_code=422, detail={"message": "Nieznane zmienne w szablonie umowy", "invalid": unknown})


def _schema_dict(raw) -> dict:
    return {key: {"label": spec.label, "required": spec.required} for key, spec in (raw or {}).items()}


def _template_out(db: Session, row: DocumentTemplate) -> dict:
    return {
        "id": row.id,
        "family_id": row.family_id,
        "version": row.version,
        "is_current": row.is_current,
        "name": row.name,
        "body_markdown": row.body_markdown,
        "variables_schema": engine.parse_schema(row.variables_schema),
        "variables_used": rich_text.extract_variables(row.body_markdown),
        "is_active": row.is_active,
        "is_draft_seed": DRAFT_MARKER in row.name,
        "contracts_count": db.query(func.count(Contract.id)).filter(Contract.template_id == row.id).scalar() or 0,
        "created_at": engine._aware(row.created_at),
        "updated_at": engine._aware(row.updated_at),
    }


def ensure_seed_templates(db: Session, organization_id: int, admin_id: Optional[int]) -> bool:
    """Przy pierwszym wejściu organizacji w szablony tworzy dwa oznaczone szkice."""
    if _organization_templates(db, organization_id).first():
        return False
    for name, body in DRAFT_TEMPLATES:
        engine.create_template(
            db,
            kind=KIND,
            name=name,
            body_markdown=body,
            variables_schema=DRAFT_SCHEMA,
            scope="organization",
            organization_id=organization_id,
            created_by_admin_id=admin_id,
        )
    _audit(db, "contract_template.seeded", "organization", organization_id, organization_id, admin_id)
    return True


def _dayplan_summary(db: Session, event_id: int) -> str:
    items = (
        db.query(DayPlanItem)
        .filter(DayPlanItem.event_id == event_id)
        .order_by(DayPlanItem.starts_at, DayPlanItem.sort_order)
        .all()
    )
    lines = []
    for item in items:
        line = f"{item.starts_at.strftime('%H:%M')} {item.title}"
        lines.append(f"{line} ({item.location})" if item.location else line)
    return "\n".join(lines)


def engagement_variables(db: Session, engagement: Engagement, admin, used_keys: list[str]) -> tuple[dict[str, Any], list[str]]:
    """Wartości zmiennych dla angażu. Dane rozliczeniowe tylko po akceptacji i dla ról z prawem
    podglądu – w przeciwnym razie zostają puste (render strict zgłosi brak). Zwraca też listę
    użytych kluczy rozliczeniowych (do audytu)."""
    position = engagement.position
    event = position.event
    performer = engagement.performer
    values: dict[str, Any] = {
        **engine.organization_variables(position.organization),
        "performer.full_name": _display_name(performer),
        "performer.email": performer.user.email if performer.user else None,
        "performer.city": performer.city,
        "event.title": event.title,
        "event.date": event.event_date,
        "event.start_time": event.start_time.strftime("%H:%M") if event.start_time else None,
        "event.venue": event.location,
        "position.name": position.title,
        "position.instrument": position.instrument,
        "engagement.rate": float(engagement.fee if engagement.fee is not None else position.fee) if (engagement.fee is not None or position.fee is not None) else None,
        "engagement.currency": engagement.currency or position.currency,
        "engagement.response_deadline": engagement.response_deadline,
        "today": engine.now_utc().date(),
    }
    if "event.dayplan" in used_keys:
        values["event.dayplan"] = _dayplan_summary(db, event.id)

    billing_keys = [key for key in used_keys if key.startswith(BILLING_PREFIX)]
    if (
        billing_keys
        and engagement.status == "accepted"
        and _can(db, admin, position.organization_id, BILLING_ROLES)
    ):
        billing = db.query(PerformerBillingProfile).filter(PerformerBillingProfile.user_id == performer.user_id).first()
        if billing:
            values.update(
                {
                    "performer.billing.settlement_type": SETTLEMENT_LABELS.get(billing.settlement_type, billing.settlement_type),
                    "performer.billing.legal_name": decrypt_field(billing.legal_name_encrypted),
                    "performer.billing.tax_id": decrypt_field(billing.tax_id_encrypted),
                    "performer.billing.address": decrypt_field(billing.billing_address_encrypted),
                    "performer.billing.iban": decrypt_field(billing.iban_encrypted),
                }
            )
            return values, billing_keys
    return values, []


def _audit_billing_use(db: Session, engagement: Engagement, admin, keys: list[str], purpose: str) -> None:
    _audit(
        db,
        "billing_profile.used_in_contract",
        "engagement",
        engagement.id,
        engagement.position.organization_id,
        admin.id,
        payload={"keys": keys, "purpose": purpose},
    )


def blocks_to_text(blocks: list[dict]) -> str:
    """Bloki silnika → zwykły tekst (nagłówki, akapity, listy „- ” i numerowane)."""

    def inline(segments: list[dict]) -> str:
        return "".join("\n" if segment.get("br") else segment.get("t", "") for segment in segments).strip()

    parts = []
    for block in blocks:
        kind = block["type"]
        if kind == "h":
            text = inline(block["inlines"])
            parts.append(text.upper() if block.get("level") == 1 else text)
        elif kind == "p":
            parts.append(inline(block["inlines"]))
        elif kind == "hr":
            parts.append("—" * 24)
        elif kind == "ul":
            parts.append("\n".join(f"- {inline(item)}" for item in block["items"]))
        elif kind == "ol":
            start = int(block.get("start", 1))
            parts.append("\n".join(f"{start + index}. {inline(item)}" for index, item in enumerate(block["items"])))
    return "\n\n".join(part for part in parts if part)


def _engagement_or_404(db: Session, engagement_id: int) -> Engagement:
    row = (
        db.query(Engagement)
        .options(
            joinedload(Engagement.position).joinedload(EventPosition.event),
            joinedload(Engagement.position).joinedload(EventPosition.organization),
            joinedload(Engagement.performer).joinedload(PerformerProfile.user),
        )
        .filter(Engagement.id == engagement_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
    return row


def render_for_engagement(db: Session, template: DocumentTemplate, engagement: Engagement, admin) -> engine.RenderedDocument:
    """Render treści umowy (strict). Szablon musi należeć do organizacji angażu – inaczej 404."""
    if template.scope != "organization" or template.kind != KIND or template.organization_id != engagement.position.organization_id:
        raise HTTPException(status_code=404, detail="Nie znaleziono szablonu umowy")
    if not template.is_current or not template.is_active:
        raise HTTPException(status_code=409, detail="Szablon jest nieaktywny albo nieaktualny")
    used = rich_text.extract_variables(template.body_markdown)
    values, billing_keys = engagement_variables(db, engagement, admin, used)
    rendered = engine.render(template.body_markdown, values, variables_schema=template.variables_schema, strict=True)
    if billing_keys:
        _audit_billing_use(db, engagement, admin, billing_keys, "contract")
    return rendered


# ————— Endpointy —————

@admin_router.get("/contract-templates/variables", response_model=list[ContractVariableOut])
def contract_template_variables(admin=Depends(get_current_admin)):
    return [
        {
            "key": key,
            "label": spec["label"],
            "group": spec["group"],
            "sensitive": spec.get("sensitive", False),
            "example": engine.format_value(SAMPLE_VALUES.get(key)),
        }
        for key, spec in VARIABLES.items()
    ]


@admin_router.get("/organizations/{organization_id}/contract-templates", response_model=list[ContractTemplateOut])
def list_contract_templates(
    organization_id: int,
    include_inactive: bool = True,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id)
    if ensure_seed_templates(db, organization_id, admin.id):
        db.commit()
    query = _organization_templates(db, organization_id).filter(DocumentTemplate.is_current.is_(True))
    if not include_inactive:
        query = query.filter(DocumentTemplate.is_active.is_(True))
    return [_template_out(db, row) for row in query.order_by(DocumentTemplate.name.asc(), DocumentTemplate.id.asc()).all()]


@admin_router.post("/organizations/{organization_id}/contract-templates", response_model=ContractTemplateOut, status_code=201)
def create_contract_template(
    organization_id: int,
    data: ContractTemplateCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id, EDIT_ROLES)
    schema = _schema_dict(data.variables_schema)
    _validate_variables(data.body_markdown, schema)
    row = engine.create_template(
        db,
        kind=KIND,
        name=data.name.strip(),
        body_markdown=data.body_markdown,
        variables_schema=schema,
        scope="organization",
        organization_id=organization_id,
        is_active=data.is_active,
        created_by_admin_id=admin.id,
    )
    _audit(db, "contract_template.created", "document_template", row.id, organization_id, admin.id, payload={"name": row.name})
    db.commit()
    db.refresh(row)
    return _template_out(db, row)


@admin_router.post("/organizations/{organization_id}/contract-templates/preview", response_model=ContractPreviewOut)
def preview_contract_template(
    organization_id: int,
    data: ContractTemplatePreview,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id)
    schema = _schema_dict(data.variables_schema)
    _validate_variables(data.body_markdown, schema)
    billing_keys: list[str] = []
    if data.engagement_id is not None:
        engagement = _engagement_or_404(db, data.engagement_id)
        if engagement.position.organization_id != organization_id:
            raise HTTPException(status_code=404, detail="Nie znaleziono angażu")
        values, billing_keys = engagement_variables(db, engagement, admin, rich_text.extract_variables(data.body_markdown))
    else:
        values = dict(SAMPLE_VALUES)
    rendered = engine.render(data.body_markdown, values, variables_schema=schema, strict=False)
    if billing_keys:
        _audit_billing_use(db, engagement, admin, billing_keys, "preview")
        db.commit()
    return {
        "body_html": rendered.body_html,
        "text": blocks_to_text(rendered.blocks),
        "missing": rendered.missing,
        "billing_data_used": bool(billing_keys),
    }


@admin_router.get("/organizations/{organization_id}/contract-templates/{template_id}", response_model=ContractTemplateOut)
def get_contract_template(organization_id: int, template_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id)
    return _template_out(db, organization_template_or_404(db, organization_id, template_id))


@admin_router.get("/organizations/{organization_id}/contract-templates/{template_id}/versions", response_model=list[ContractTemplateOut])
def contract_template_versions(organization_id: int, template_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id)
    row = organization_template_or_404(db, organization_id, template_id)
    versions = _organization_templates(db, organization_id).filter(DocumentTemplate.family_id == row.family_id)
    return [_template_out(db, item) for item in versions.order_by(DocumentTemplate.version.desc()).all()]


@admin_router.put("/organizations/{organization_id}/contract-templates/{template_id}", response_model=ContractTemplateOut)
def update_contract_template(
    organization_id: int,
    template_id: int,
    data: ContractTemplateUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    _organization_or_404(db, organization_id)
    _require_org_access(db, admin, organization_id, EDIT_ROLES)
    row = organization_template_or_404(db, organization_id, template_id)
    if not row.is_current:
        raise HTTPException(status_code=409, detail="Edytować można tylko aktualną wersję szablonu")
    changes = data.model_dump(exclude_unset=True)
    if "variables_schema" in changes:
        changes["variables_schema"] = _schema_dict(data.variables_schema)
    if "name" in changes:
        changes["name"] = changes["name"].strip()
    _validate_variables(
        changes.get("body_markdown", row.body_markdown),
        changes.get("variables_schema", engine.parse_schema(row.variables_schema)),
    )
    # Umowy z wykonawcami żyją w Contract, więc silnik sam ich nie widzi: wymuszamy nową wersję.
    used_in_contracts = db.query(Contract.id).filter(Contract.template_id == row.id).first() is not None
    row, created_new_version = engine.update_template(
        db, row, changes, updated_by_admin_id=admin.id, force_new_version=used_in_contracts
    )
    _audit(
        db,
        "contract_template.updated",
        "document_template",
        row.id,
        organization_id,
        admin.id,
        payload={"version": row.version, "new_version": created_new_version, "fields": sorted(changes)},
    )
    db.commit()
    db.refresh(row)
    return _template_out(db, row)
