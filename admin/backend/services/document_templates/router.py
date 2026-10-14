import ipaddress
import json
import os
from datetime import date

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response
from sqlalchemy.orm import Session

from database import get_db
from models import Admin, Organization
from models.document_templates import DocumentTemplate, IssuedDocument
import utils.rate_limit as rate_limit_utils
from utils.object_storage import private_download_response
from utils.security import get_current_admin
from services.platform.auth import require_platform_admin

from . import engine, notifications, rich_text
from .default_templates import B2B_VARIABLES
from .schemas import DocumentDraft, DocumentIssue, PublicAccept, PublicReject, TemplateCreate, TemplatePreview, TemplateUpdate


router = APIRouter(prefix="/api/backoffice", tags=["Document Templates"], dependencies=[Depends(require_platform_admin)])
public_router = APIRouter(prefix="/public/documents", tags=["Public Documents"])

TEMPLATE_WRITE_ROLES = ("superadmin",)
RATE_LIMIT_PUBLIC_DOCUMENT_READ_PER_MIN = int(os.environ.get("RATE_LIMIT_PUBLIC_DOCUMENT_READ_PER_MIN", 30))
RATE_LIMIT_PUBLIC_DOCUMENT_DECISION_PER_MIN = int(os.environ.get("RATE_LIMIT_PUBLIC_DOCUMENT_DECISION_PER_MIN", 10))
DOCUMENT_WRITE_ROLES = ("superadmin", "finance")


def _require_roles(admin: Admin, roles: tuple[str, ...]):
    if admin.role not in roles:
        raise HTTPException(status_code=403, detail="Brak uprawnień do tej operacji")


def _client_ip(request: Request) -> str:
    """Jak public_signup: X-Forwarded-For tylko od proxy z sieci prywatnej (serwer Next.js landingu)."""
    peer = request.client.host if request.client else "unknown"
    forwarded = request.headers.get("x-forwarded-for")
    if not forwarded:
        return peer
    try:
        trusted_peer = ipaddress.ip_address(peer).is_private
    except ValueError:
        trusted_peer = peer in {"testclient", "localhost"}
    return (forwarded.split(",")[0].strip() or peer) if trusted_peer else peer


# ————— Szablony —————

def _template_out(db: Session, row: DocumentTemplate) -> dict:
    return {
        "id": str(row.id),
        "family_id": row.family_id,
        "version": row.version,
        "is_current": row.is_current,
        "scope": row.scope,
        "organization_id": str(row.organization_id) if row.organization_id else None,
        "kind": row.kind,
        "name": row.name,
        "body_markdown": row.body_markdown,
        "variables_schema": engine.parse_schema(row.variables_schema),
        "variables": rich_text.extract_variables(row.body_markdown),
        "is_active": row.is_active,
        "sent_count": engine.sent_documents_count(db, row),
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _template(db: Session, template_id: int) -> DocumentTemplate:
    row = db.query(DocumentTemplate).filter(DocumentTemplate.id == template_id, DocumentTemplate.scope == "platform").first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono szablonu")
    return row


def _variable_catalog(kind: str) -> list[dict]:
    if kind != "b2b_service":
        return []
    return [{"key": key, **spec} for key, spec in B2B_VARIABLES.items()]


@router.get("/document-templates")
def list_templates(kind: str | None = None, include_inactive: bool = True, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    query = db.query(DocumentTemplate).filter(DocumentTemplate.scope == "platform", DocumentTemplate.is_current.is_(True))
    if kind:
        query = query.filter(DocumentTemplate.kind == kind)
    if not include_inactive:
        query = query.filter(DocumentTemplate.is_active.is_(True))
    return [_template_out(db, row) for row in query.order_by(DocumentTemplate.name).all()]


@router.get("/document-templates/variables")
def template_variables(kind: str = "b2b_service", admin: Admin = Depends(get_current_admin)):
    return _variable_catalog(kind)


@router.post("/document-templates/preview")
def preview_template(data: TemplatePreview, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    if data.tenant_id:
        values = engine.b2b_variables(_tenant(db, data.tenant_id), engine.ContractTerms(start_date=date.today()))
    else:
        values = {key: f"[{spec['label']}]" for key, spec in B2B_VARIABLES.items()}
        values.update({key: value for key, value in engine.platform_variables().items() if value})
        values["today"] = date.today()
    schema = {key: spec.model_dump() for key, spec in data.variables_schema.items()}
    rendered = engine.render(data.body_markdown, values, variables_schema=schema, strict=False)
    return {
        "body_html": rendered.body_html,
        "missing": rendered.missing,
        "variables": rich_text.extract_variables(data.body_markdown),
        "invalid": rich_text.invalid_placeholders(data.body_markdown),
    }


@router.get("/document-templates/{template_id}")
def get_template(template_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return _template_out(db, _template(db, template_id))


@router.get("/document-templates/{template_id}/versions")
def template_versions(template_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    row = _template(db, template_id)
    versions = db.query(DocumentTemplate).filter(DocumentTemplate.family_id == row.family_id).order_by(DocumentTemplate.version.desc()).all()
    return [_template_out(db, item) for item in versions]


@router.post("/document-templates", status_code=201)
def create_template(data: TemplateCreate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, TEMPLATE_WRITE_ROLES)
    row = engine.create_template(
        db,
        kind=data.kind,
        name=data.name,
        body_markdown=data.body_markdown,
        variables_schema={key: spec.model_dump() for key, spec in data.variables_schema.items()},
        is_active=data.is_active,
        created_by_admin_id=admin.id,
    )
    engine.audit(db, "document_template.created", admin_id=admin.id, details={"template_id": row.id, "name": row.name, "kind": row.kind})
    db.commit()
    return _template_out(db, row)


@router.put("/document-templates/{template_id}")
def update_template(template_id: int, data: TemplateUpdate, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, TEMPLATE_WRITE_ROLES)
    changes = data.model_dump(exclude_unset=True)
    if changes.get("variables_schema") is not None:
        changes["variables_schema"] = {key: dict(spec) for key, spec in changes["variables_schema"].items()}
    row, new_version = engine.update_template(db, _template(db, template_id), changes, updated_by_admin_id=admin.id)
    engine.audit(
        db,
        "document_template.versioned" if new_version else "document_template.updated",
        admin_id=admin.id,
        details={"template_id": row.id, "previous_template_id": template_id, "version": row.version, "fields": sorted(changes)},
    )
    db.commit()
    return {**_template_out(db, row), "created_new_version": new_version}


# ————— Dokumenty organizacji —————

def _tenant(db: Session, tenant_id: int) -> Organization:
    row = db.query(Organization).filter(Organization.id == tenant_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono organizacji")
    return row


def _b2b_template(db: Session, template_id: int) -> DocumentTemplate:
    row = _template(db, template_id)
    if row.kind != "b2b_service":
        raise HTTPException(status_code=422, detail="Ten szablon nie jest umową B2B")
    return row


def _document_out(row: IssuedDocument, include_body: bool = False) -> dict:
    status = "expired" if row.revoked_at else engine.effective_status(row)
    result = {
        "id": str(row.id),
        "tenant_id": str(row.organization_id) if row.organization_id else None,
        "template_id": str(row.template_id) if row.template_id else None,
        "template_version": row.template_version,
        "kind": row.kind,
        "title": row.title,
        "status": status,
        "revoked_at": row.revoked_at,
        "recipient_name": row.recipient_name,
        "recipient_email": row.recipient_email,
        "content_hash": row.content_hash,
        "contract_terms": json.loads(row.contract_terms_json) if row.contract_terms_json else None,
        "created_at": row.created_at,
        "sent_at": row.sent_at,
        "viewed_at": row.viewed_at,
        "expires_at": row.expires_at,
        "accepted_at": row.accepted_at,
        "accepted_by_name": row.accepted_by_name,
        "accepted_by_position": row.accepted_by_position,
        "accepted_by_ip": row.accepted_by_ip,
        "rejected_at": row.rejected_at,
        "rejection_reason": row.rejection_reason,
        "pdf_available": status == "accepted",
    }
    if include_body:
        result["body_html"] = row.body_html
    return result


def _document(db: Session, document_id: int) -> IssuedDocument:
    row = db.query(IssuedDocument).filter(IssuedDocument.id == document_id, IssuedDocument.kind == "b2b_service").first()
    if not row:
        raise HTTPException(status_code=404, detail="Nie znaleziono dokumentu")
    return row


def _terms(data: DocumentDraft) -> engine.ContractTerms:
    return engine.ContractTerms(**{**data.contract.model_dump(), "currency": data.contract.currency.upper()})


def _schedule_link_email(background: BackgroundTasks, row: IssuedDocument, token: str) -> str:
    url = engine.access_url(token)
    background.add_task(
        notifications.send_document_link,
        recipient_email=row.recipient_email,
        recipient_name=row.recipient_name,
        title=row.title,
        url=url,
        expires_at=row.expires_at,
    )
    return url


@router.get("/tenants/{tenant_id}/documents")
def list_documents(tenant_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _tenant(db, tenant_id)
    rows = db.query(IssuedDocument).filter_by(organization_id=tenant_id, kind="b2b_service").order_by(IssuedDocument.created_at.desc()).all()
    return [_document_out(row) for row in rows]


@router.get("/tenants/{tenant_id}/documents/prefill")
def prefill_document(tenant_id: int, template_id: int = Query(...), db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    organization = _tenant(db, tenant_id)
    template = _b2b_template(db, template_id)
    terms = engine.ContractTerms(start_date=date.today(), monthly_fee=organization.monthly_fee_pln)
    values = engine.b2b_variables(organization, terms)
    schema = engine.parse_schema(template.variables_schema)
    variables = []
    for key in rich_text.extract_variables(template.body_markdown):
        catalog = B2B_VARIABLES.get(key, {})
        variables.append(
            {
                "key": key,
                "label": schema.get(key, {}).get("label") or catalog.get("label") or key,
                "source": catalog.get("source", "custom"),
                "value": engine.format_value(values.get(key)) or "",
                "required": schema.get(key, {}).get("required", True),
                "editable": not (key.startswith("contract.") or key == "today"),
            }
        )
    return {
        "template": _template_out(db, template),
        "contract": {**json.loads(terms.to_json())},
        "recipient": {"name": organization.legal_name or organization.name, "email": organization.contact_email},
        "variables": variables,
    }


@router.post("/tenants/{tenant_id}/documents/preview")
def preview_document(tenant_id: int, data: DocumentDraft, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    template = _b2b_template(db, data.template_id)
    values = engine.b2b_variables(_tenant(db, tenant_id), _terms(data), data.overrides)
    rendered = engine.render(template.body_markdown, values, variables_schema=template.variables_schema, strict=False)
    return {"title": template.name, "body_html": rendered.body_html, "content_hash": rendered.content_hash, "missing": rendered.missing}


@router.post("/tenants/{tenant_id}/documents", status_code=201)
def issue_document(tenant_id: int, data: DocumentIssue, background: BackgroundTasks, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    organization = _tenant(db, tenant_id)
    template = _b2b_template(db, data.template_id)
    recipient_email = data.recipient_email or organization.contact_email
    if not recipient_email:
        raise HTTPException(status_code=422, detail="Organizacja nie ma e-maila kontaktowego – podaj adres odbiorcy")
    terms = _terms(data)
    row = engine.issue(
        db,
        template,
        engine.b2b_variables(organization, terms, data.overrides),
        recipient_name=data.recipient_name or organization.legal_name or organization.name,
        recipient_email=recipient_email,
        organization_id=organization.id,
        contract_terms=terms,
        issued_by_admin_id=admin.id,
    )
    engine.audit(db, "document.issued", document=row, admin_id=admin.id, details={"template_id": template.id, "version": template.version, "content_hash": row.content_hash})
    url = None
    if data.send:
        token = engine.send(db, row)
        engine.audit(db, "document.sent", document=row, admin_id=admin.id, details={"recipient_email": row.recipient_email, "expires_at": row.expires_at})
        url = _schedule_link_email(background, row, token)
    db.commit()
    return {"document": _document_out(row, include_body=True), "access_url": url}


@router.get("/documents/{document_id}")
def get_document(document_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    return _document_out(_document(db, document_id), include_body=True)


@router.post("/documents/{document_id}/send")
def send_document(document_id: int, background: BackgroundTasks, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    row = _document(db, document_id)
    token = engine.send(db, row)
    engine.audit(db, "document.sent", document=row, admin_id=admin.id, details={"recipient_email": row.recipient_email, "expires_at": row.expires_at})
    url = _schedule_link_email(background, row, token)
    db.commit()
    return {"document": _document_out(row), "access_url": url}


@router.post("/documents/{document_id}/revoke")
def revoke_document(document_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    row = engine.revoke(db, _document(db, document_id))
    engine.audit(db, "document.revoked", document=row, admin_id=admin.id)
    db.commit()
    return _document_out(row)


@router.get("/documents/{document_id}/pdf")
def document_pdf(document_id: int, db: Session = Depends(get_db), admin: Admin = Depends(get_current_admin)):
    _require_roles(admin, DOCUMENT_WRITE_ROLES)
    row = _document(db, document_id)
    return private_download_response(engine.load_pdf(row), engine.pdf_filename(row), "application/pdf")


# ————— Publiczne API (kontrakt D, konsument: Landing /umowa/[token]) —————

def _public_rate_limit(scope: str, setting: str):
    """Limit per IP klienta końcowego (jak public_signup); wyłączany globalnie przez ENABLE_RATE_LIMIT=0."""

    def dependency(request: Request, response: Response):
        if rate_limit_utils.DISABLE_RATE_LIMIT:
            return
        limit = globals()[setting]
        remaining, reset_epoch = rate_limit_utils._get_limiter(limit, 60).hit(f"public_documents:{scope}:{_client_ip(request)}")
        response.headers.setdefault("X-RateLimit-Limit", str(limit))
        response.headers.setdefault("X-RateLimit-Remaining", str(max(0, remaining)))
        response.headers.setdefault("X-RateLimit-Reset", str(reset_epoch))

    return dependency


_read_limit = Depends(_public_rate_limit("read", "RATE_LIMIT_PUBLIC_DOCUMENT_READ_PER_MIN"))
_decision_limit = Depends(_public_rate_limit("decision", "RATE_LIMIT_PUBLIC_DOCUMENT_DECISION_PER_MIN"))


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["Referrer-Policy"] = "no-referrer"


@public_router.get("/{token}", dependencies=[_read_limit])
def public_document(token: str, response: Response, request: Request, db: Session = Depends(get_db)):
    _no_store(response)
    row = engine.get_by_token(db, token)
    if engine.mark_viewed(db, row):
        engine.audit(db, "document.viewed", document=row, details={"ip": _client_ip(request)})
        db.commit()
    return engine.public_out(row)


@public_router.post("/{token}/accept", dependencies=[_decision_limit])
def public_accept(token: str, data: PublicAccept, request: Request, response: Response, background: BackgroundTasks, db: Session = Depends(get_db)):
    _no_store(response)
    row = engine.get_by_token(db, token, for_update=True)
    ip = _client_ip(request)
    engine.accept(db, row, full_name=data.full_name, position=data.position, ip=ip, user_agent=request.headers.get("user-agent"))
    engine.audit(db, "document.accepted", document=row, details={"accepted_by_name": row.accepted_by_name, "ip": ip, "content_hash": row.content_hash, "acceptance_hash": row.acceptance_hash})
    db.commit()
    background.add_task(
        notifications.send_acceptance_confirmation,
        recipient_email=row.recipient_email,
        title=row.title,
        accepted_by_name=row.accepted_by_name,
        content_hash=row.content_hash,
        pdf=engine.load_pdf(row),
        filename=engine.pdf_filename(row),
    )
    return engine.public_out(row)


@public_router.post("/{token}/reject", dependencies=[_decision_limit])
def public_reject(token: str, data: PublicReject, request: Request, response: Response, db: Session = Depends(get_db)):
    _no_store(response)
    row = engine.get_by_token(db, token, for_update=True)
    engine.reject(db, row, reason=data.reason)
    engine.audit(db, "document.rejected", document=row, details={"reason": row.rejection_reason, "ip": _client_ip(request)})
    db.commit()
    return engine.public_out(row)


@public_router.get("/{token}/pdf", dependencies=[_read_limit])
def public_pdf(token: str, db: Session = Depends(get_db)):
    row = engine.get_by_token(db, token)
    if row.status != "accepted":
        raise HTTPException(status_code=409, detail="PDF jest dostępny po akceptacji dokumentu")
    return private_download_response(engine.load_pdf(row), engine.pdf_filename(row), "application/pdf")
