import hashlib
import re
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, WorkforceAuditLog
from models.document_templates import DocumentTemplate, IssuedDocument
from services.document_templates import engine, notifications, rich_text
from services.document_templates.default_templates import DEFAULT_B2B_TEMPLATE_NAME
import utils.rate_limit as rate_limit_utils
from services.document_templates import router as documents_router
from utils.security import hash_admin_password


client = TestClient(app)
VALID_NIP = "1234563218"


def _login(email="wilq.tester@gmail.com", password="Qwerty12345"):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _admin_headers(role):
    email = f"{role}-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    try:
        db.add(Admin(email=email, name=role, role=role, hashed_password=hash_admin_password("Qwerty12345")))
        db.commit()
    finally:
        db.close()
    return _login(email)


@pytest.fixture(autouse=True)
def platform_env(monkeypatch, tmp_path):
    monkeypatch.setenv("PLATFORM_LEGAL_NAME", "Group Admin sp. z o.o.")
    monkeypatch.setenv("PLATFORM_TAX_ID", "5260250274")
    monkeypatch.setenv("PLATFORM_ADDRESS", "ul. Testowa 1, 00-001 Warszawa")
    monkeypatch.setenv("PLATFORM_EMAIL", "umowy@groupadmin.example")
    monkeypatch.setenv("LANDING_BASE_URL", "https://landing.example")
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path / "private"))


@pytest.fixture
def sent_mail(monkeypatch):
    mails = []

    async def fake_send_email(**kwargs):
        mails.append(kwargs)

    monkeypatch.setattr(notifications, "send_email", fake_send_email)
    return mails


@pytest.fixture
def headers():
    return _login()


def _create_tenant(headers, **legal):
    suffix = uuid.uuid4().hex[:8]
    created = client.post(
        "/api/backoffice/tenants",
        headers=headers,
        json={"name": f"Filharmonia {suffix}", "domain": f"filharmonia-{suffix}.example", "infra_name": f"filharmonia-{suffix}", "contact_name": "Anna Dyrektor", "contact_email": f"biuro-{suffix}@example.com"},
    )
    assert created.status_code == 201, created.text
    tenant_id = created.json()["id"]
    if legal:
        updated = client.patch(f"/api/backoffice/tenants/{tenant_id}", headers=headers, json=legal)
        assert updated.status_code == 200, updated.text
    return tenant_id


@pytest.fixture
def tenant_id(headers):
    return _create_tenant(
        headers,
        monthly_fee_pln=499,
        legal_name="Filharmonia Testowa Instytucja Kultury",
        tax_id="123-456-32-18",
        address_line="ul. Muzyczna 5",
        postal_code="30-001",
        city="Kraków",
    )


def _create_template(headers, body, name="Umowa testowa", schema=None):
    response = client.post(
        "/api/backoffice/document-templates",
        headers=headers,
        json={"kind": "b2b_service", "name": name, "body_markdown": body, "variables_schema": schema or {}},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _issue(headers, tenant_id, template_id, **extra):
    body = {"template_id": int(template_id), "contract": {"start_date": "2026-11-01", "monthly_fee": 599, "payment_term_days": 14, "notice_period_days": 30}, **extra}
    return client.post(f"/api/backoffice/tenants/{tenant_id}/documents", headers=headers, json=body)


def _token(access_url):
    return access_url.rsplit("/umowa/", 1)[1]


def _default_template_id(headers):
    templates = client.get("/api/backoffice/document-templates", headers=headers).json()
    return next(t["id"] for t in templates if t["name"] == DEFAULT_B2B_TEMPLATE_NAME)


def test_seeded_draft_template_is_marked_as_draft(headers):
    templates = client.get("/api/backoffice/document-templates", headers=headers)
    assert templates.status_code == 200, templates.text
    seeded = [t for t in templates.json() if t["name"] == DEFAULT_B2B_TEMPLATE_NAME]
    assert len(seeded) == 1
    assert "SZKIC" in seeded[0]["name"] and "SZKIC" in seeded[0]["body_markdown"]
    assert seeded[0]["kind"] == "b2b_service" and seeded[0]["version"] == 1
    assert "contract.monthly_fee" in seeded[0]["variables"]


def test_renderer_escapes_values_and_template_markup():
    rendered = engine.render(
        "# Umowa z {{organization.name}}\n\n<b>surowy HTML</b> i **pogrubienie** oraz *kursywa*\n\n- punkt {{x}}\n1. pierwszy",
        {"organization.name": '<script>alert("x")</script>', "x": "**nie pogrubiaj** <img src=x onerror=alert(1)>"},
    )
    html = rendered.body_html
    assert "<script>" not in html and "<img" not in html and "<b>" not in html
    assert "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;" in html
    assert "&lt;b&gt;surowy HTML&lt;/b&gt;" in html
    assert "<strong>pogrubienie</strong>" in html and "<em>kursywa</em>" in html
    assert "**nie pogrubiaj**" in html
    assert "<h1>" in html and "<ul><li>" in html and "<ol><li>pierwszy</li></ol>" in html
    assert rendered.content_hash == hashlib.sha256(html.encode()).hexdigest()


def test_render_reports_missing_and_respects_optional_schema():
    with pytest.raises(engine.MissingVariablesError) as error:
        engine.render("{{a}} {{b}} {{c}}", {"a": "ok", "b": "  "})
    assert error.value.missing == ["b", "c"]
    rendered = engine.render("{{a}}|{{c}}", {"a": "ok"}, variables_schema={"c": {"required": False}})
    assert rendered.body_html == "<p>ok|</p>"
    preview = engine.render("{{c}}", {}, strict=False)
    assert 'class="missing-variable"' in preview.body_html and preview.missing == ["c"]
    assert rich_text.invalid_placeholders("{{ ok.var }} {{nie poprawna}}") == ["{{nie poprawna}}"]


def test_script_in_organization_name_is_escaped_in_issued_document(headers, sent_mail):
    tenant = _create_tenant(headers, legal_name="<script>alert(1)</script> Sp. z o.o.", tax_id=VALID_NIP, address_line="ul. A 1", postal_code="00-001", city="Warszawa", monthly_fee_pln=100)
    template = _create_template(headers, "Strona: **{{organization.legal_name}}**")
    response = _issue(headers, tenant, template["id"], send=False)
    assert response.status_code == 201, response.text
    body_html = response.json()["document"]["body_html"]
    assert "<script>" not in body_html
    assert "<strong>&lt;script&gt;alert(1)&lt;/script&gt; Sp. z o.o.</strong>" in body_html


def test_template_with_invalid_placeholder_is_rejected(headers):
    response = client.post(
        "/api/backoffice/document-templates",
        headers=headers,
        json={"kind": "b2b_service", "name": "Zła", "body_markdown": "Hej {{ nie poprawna }}"},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["invalid"] == ["{{ nie poprawna }}"]


def test_missing_variables_block_issue_with_list(headers, sent_mail):
    tenant = _create_tenant(headers, monthly_fee_pln=499)
    response = _issue(headers, tenant, _default_template_id(headers))
    assert response.status_code == 422, response.text
    missing = response.json()["detail"]["missing"]
    assert {"organization.legal_name", "organization.tax_id", "organization.address_line", "organization.postal_code", "organization.city"} <= set(missing)
    assert sent_mail == []

    preview = client.post(
        f"/api/backoffice/tenants/{tenant}/documents/preview",
        headers=headers,
        json={"template_id": int(_default_template_id(headers)), "contract": {"start_date": "2026-11-01"}},
    )
    assert preview.status_code == 200, preview.text
    assert "organization.tax_id" in preview.json()["missing"]


def test_custom_variable_needs_override_and_contract_overrides_are_blocked(headers, tenant_id, sent_mail):
    template = _create_template(headers, "Zamówienie {{custom.po_number}} od {{contract.start_date}} za {{contract.monthly_fee}} {{contract.currency}}")
    missing = _issue(headers, tenant_id, template["id"], send=False)
    assert missing.status_code == 422
    assert missing.json()["detail"]["missing"] == ["custom.po_number"]

    blocked = _issue(headers, tenant_id, template["id"], send=False, overrides={"custom.po_number": "PO-1", "contract.monthly_fee": "1"})
    assert blocked.status_code == 422
    assert blocked.json()["detail"]["invalid"] == ["contract.monthly_fee"]

    ok = _issue(headers, tenant_id, template["id"], send=False, overrides={"custom.po_number": "PO-1"})
    assert ok.status_code == 201, ok.text
    assert "Zamówienie PO-1 od 01.11.2026 za 599,00 PLN" in ok.json()["document"]["body_html"]
    assert ok.json()["document"]["status"] == "draft"
    assert ok.json()["access_url"] is None


def test_editing_template_used_in_sent_document_creates_new_version(headers, tenant_id, sent_mail):
    template = _create_template(headers, "Wersja pierwsza dla {{organization.name}}")
    edited = client.put(f"/api/backoffice/document-templates/{template['id']}", headers=headers, json={"body_markdown": "Wersja 1b dla {{organization.name}}"})
    assert edited.status_code == 200, edited.text
    assert edited.json()["created_new_version"] is False and edited.json()["version"] == 1

    draft = _issue(headers, tenant_id, template["id"], send=False)
    assert draft.status_code == 201
    still_in_place = client.put(f"/api/backoffice/document-templates/{template['id']}", headers=headers, json={"body_markdown": "Wersja 1c dla {{organization.name}}"})
    assert still_in_place.json()["created_new_version"] is False

    sent = _issue(headers, tenant_id, template["id"])
    assert sent.status_code == 201, sent.text
    snapshot = sent.json()["document"]["body_html"]

    toggled = client.put(f"/api/backoffice/document-templates/{template['id']}", headers=headers, json={"is_active": True})
    assert toggled.json()["created_new_version"] is False

    versioned = client.put(f"/api/backoffice/document-templates/{template['id']}", headers=headers, json={"body_markdown": "Wersja druga dla {{organization.name}}"})
    assert versioned.status_code == 200, versioned.text
    new = versioned.json()
    assert new["created_new_version"] is True and new["version"] == 2 and new["id"] != template["id"]
    assert new["family_id"] == template["family_id"]

    versions = client.get(f"/api/backoffice/document-templates/{new['id']}/versions", headers=headers).json()
    assert [(v["version"], v["is_current"]) for v in versions] == [(2, True), (1, False)]
    assert versions[1]["body_markdown"] == "Wersja 1c dla {{organization.name}}"
    assert client.put(f"/api/backoffice/document-templates/{template['id']}", headers=headers, json={"name": "Stara"}).status_code == 409
    assert _issue(headers, tenant_id, template["id"], send=False).status_code == 409

    document = client.get(f"/api/backoffice/documents/{sent.json()['document']['id']}", headers=headers).json()
    assert document["body_html"] == snapshot and document["template_version"] == 1
    listed = [t["id"] for t in client.get("/api/backoffice/document-templates", headers=headers).json()]
    assert new["id"] in listed and template["id"] not in listed


def test_full_flow_issue_view_accept_pdf(headers, tenant_id, sent_mail):
    template_id = _default_template_id(headers)
    prefill = client.get(f"/api/backoffice/tenants/{tenant_id}/documents/prefill", headers=headers, params={"template_id": template_id})
    assert prefill.status_code == 200, prefill.text
    values = {item["key"]: item for item in prefill.json()["variables"]}
    assert values["organization.tax_id"]["value"] == VALID_NIP
    assert values["contract.monthly_fee"]["value"] == "499,00" and values["contract.monthly_fee"]["editable"] is False
    assert values["contract.trial_ends_at"]["value"] == "nie dotyczy"

    issued = _issue(headers, tenant_id, template_id, overrides={"organization.contact_name": "Jan Prezes"})
    assert issued.status_code == 201, issued.text
    document = issued.json()["document"]
    access_url = issued.json()["access_url"]
    assert access_url.startswith("https://landing.example/umowa/")
    assert document["status"] == "sent" and "Jan Prezes" in document["body_html"] and "599,00 PLN" in document["body_html"]
    assert len(sent_mail) == 1 and access_url in sent_mail[0]["text_body"] and sent_mail[0]["recipient"].startswith("biuro-")
    token = _token(access_url)

    public = client.get(f"/public/documents/{token}")
    assert public.status_code == 200, public.text
    assert public.headers["cache-control"] == "private, no-store"
    payload = public.json()
    assert set(payload) == {"title", "body_html", "content_hash", "status", "issuer", "recipient", "issued_at", "expires_at", "accepted_at", "accepted_by_name", "pdf_available"}
    assert payload["status"] == "viewed" and payload["pdf_available"] is False
    assert payload["issuer"] == {"name": "Group Admin sp. z o.o."}
    assert payload["recipient"]["name"] == "Filharmonia Testowa Instytucja Kultury"
    assert payload["content_hash"] == hashlib.sha256(payload["body_html"].encode()).hexdigest()
    assert client.get(f"/public/documents/{token}/pdf").status_code == 409

    not_confirmed = client.post(f"/public/documents/{token}/accept", json={"full_name": "Jan Prezes", "confirm": False})
    assert not_confirmed.status_code == 422
    accepted = client.post(
        f"/public/documents/{token}/accept",
        json={"full_name": "Jan Prezes", "position": "Dyrektor", "confirm": True},
        headers={"User-Agent": "pytest-browser/1.0", "X-Forwarded-For": "203.0.113.7"},
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted" and accepted.json()["accepted_by_name"] == "Jan Prezes" and accepted.json()["pdf_available"] is True

    pdf = client.get(f"/public/documents/{token}/pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    assert pdf.headers["content-length"] == str(len(pdf.content))
    assert re.search(r'filename="umowa-filharmonia-[0-9a-f]{8}-v1\.pdf"', pdf.headers["content-disposition"])
    acceptance_mails = [mail for mail in sent_mail if mail["subject"].startswith("Zaakceptowano")]
    assert {mail["recipient"] for mail in acceptance_mails} == {document["recipient_email"], "umowy@groupadmin.example"}
    assert all(mail["attachments"][0]["content"].startswith(b"%PDF") for mail in acceptance_mails)

    listed = client.get(f"/api/backoffice/tenants/{tenant_id}/documents", headers=headers).json()
    row = next(item for item in listed if item["id"] == document["id"])
    assert row["status"] == "accepted" and row["accepted_by_ip"] == "203.0.113.7" and row["accepted_by_position"] == "Dyrektor"
    assert row["contract_terms"]["monthly_fee"] == 599 and row["contract_terms"]["start_date"] == "2026-11-01"
    backoffice_pdf = client.get(f"/api/backoffice/documents/{document['id']}/pdf", headers=headers)
    assert backoffice_pdf.status_code == 200 and backoffice_pdf.content == pdf.content

    db = SessionLocal()
    try:
        stored = db.query(IssuedDocument).filter_by(id=int(document["id"])).one()
        assert stored.access_token_hash == hashlib.sha256(token.encode()).hexdigest()
        assert stored.accepted_by_user_agent == "pytest-browser/1.0" and len(stored.acceptance_hash) == 64 and stored.pdf_key
        actions = {row.action for row in db.query(WorkforceAuditLog).filter_by(entity_type="document", entity_id=document["id"]).all()}
    finally:
        db.close()
    assert {"document.issued", "document.sent", "document.viewed", "document.accepted"} <= actions

    again = client.post(f"/public/documents/{token}/accept", json={"full_name": "Ktoś Inny", "confirm": True})
    assert again.status_code == 409
    assert client.post(f"/public/documents/{token}/reject", json={"reason": "za późno"}).status_code == 409
    assert client.post(f"/api/backoffice/documents/{document['id']}/revoke", headers=headers).status_code == 409


def test_reject_flow(headers, tenant_id, sent_mail):
    issued = _issue(headers, tenant_id, _default_template_id(headers))
    token = _token(issued.json()["access_url"])
    rejected = client.post(f"/public/documents/{token}/reject", json={"reason": "Prosimy o zmianę § 5"})
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["status"] == "rejected"
    assert client.post(f"/public/documents/{token}/accept", json={"full_name": "Jan Prezes", "confirm": True}).status_code == 409
    row = client.get(f"/api/backoffice/documents/{issued.json()['document']['id']}", headers=headers).json()
    assert row["rejection_reason"] == "Prosimy o zmianę § 5"


def test_expired_revoked_and_unknown_tokens(headers, tenant_id, sent_mail):
    template_id = _default_template_id(headers)
    expired = _issue(headers, tenant_id, template_id)
    expired_token = _token(expired.json()["access_url"])
    db = SessionLocal()
    try:
        row = db.query(IssuedDocument).filter_by(id=int(expired.json()["document"]["id"])).one()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    finally:
        db.close()
    assert client.get(f"/public/documents/{expired_token}").status_code == 410
    assert client.post(f"/public/documents/{expired_token}/accept", json={"full_name": "Jan Prezes", "confirm": True}).status_code == 410
    listed = client.get(f"/api/backoffice/tenants/{tenant_id}/documents", headers=headers).json()
    assert next(item for item in listed if item["id"] == expired.json()["document"]["id"])["status"] == "expired"

    revoked = _issue(headers, tenant_id, template_id)
    revoked_token = _token(revoked.json()["access_url"])
    assert client.get(f"/public/documents/{revoked_token}").status_code == 200
    revoke = client.post(f"/api/backoffice/documents/{revoked.json()['document']['id']}/revoke", headers=headers)
    assert revoke.status_code == 200 and revoke.json()["status"] == "expired" and revoke.json()["revoked_at"]
    assert client.get(f"/public/documents/{revoked_token}").status_code == 410
    assert client.post(f"/public/documents/{revoked_token}/accept", json={"full_name": "Jan Prezes", "confirm": True}).status_code == 410
    assert client.post(f"/api/backoffice/documents/{revoked.json()['document']['id']}/send", headers=headers).status_code == 409

    assert client.get(f"/public/documents/{uuid.uuid4().hex}").status_code == 404


def test_resend_rotates_token(headers, tenant_id, sent_mail):
    issued = _issue(headers, tenant_id, _default_template_id(headers))
    old_token = _token(issued.json()["access_url"])
    resent = client.post(f"/api/backoffice/documents/{issued.json()['document']['id']}/send", headers=headers)
    assert resent.status_code == 200, resent.text
    new_token = _token(resent.json()["access_url"])
    assert new_token != old_token
    assert client.get(f"/public/documents/{old_token}").status_code == 404
    assert client.get(f"/public/documents/{new_token}").status_code == 200
    assert len(sent_mail) == 2


def test_token_gives_access_only_to_its_own_document(headers, tenant_id, sent_mail):
    other_tenant = _create_tenant(headers, monthly_fee_pln=10, legal_name="Inna Orkiestra", tax_id=VALID_NIP, address_line="ul. B 2", postal_code="00-002", city="Gdańsk")
    template_id = _default_template_id(headers)
    first = _issue(headers, tenant_id, template_id).json()
    second = _issue(headers, other_tenant, template_id).json()
    first_token, second_token = _token(first["access_url"]), _token(second["access_url"])

    assert client.get(f"/public/documents/{first_token}").json()["recipient"]["name"] == "Filharmonia Testowa Instytucja Kultury"
    assert client.get(f"/public/documents/{second_token}").json()["recipient"]["name"] == "Inna Orkiestra"
    assert client.post(f"/public/documents/{first_token}/accept", json={"full_name": "Jan Prezes", "confirm": True}).status_code == 200
    assert client.get(f"/public/documents/{second_token}").json()["status"] == "viewed"
    assert client.get(f"/public/documents/{second_token}/pdf").status_code == 409
    assert client.get(f"/public/documents/{first_token[:-1]}x").status_code in (404,)

    other_list = client.get(f"/api/backoffice/tenants/{other_tenant}/documents", headers=headers).json()
    assert [item["id"] for item in other_list] == [second["document"]["id"]]


def test_roles(headers, tenant_id, sent_mail):
    support = _admin_headers("support_agent")
    finance = _admin_headers("finance")
    template_id = _default_template_id(headers)

    assert client.get("/api/backoffice/document-templates", headers=support).status_code == 200
    assert client.get(f"/api/backoffice/tenants/{tenant_id}/documents", headers=support).status_code == 200
    assert client.post("/api/backoffice/document-templates", headers=support, json={"name": "Nowy szablon", "body_markdown": "x"}).status_code == 403
    assert client.post("/api/backoffice/document-templates", headers=finance, json={"name": "Nowy szablon", "body_markdown": "x"}).status_code == 403
    assert client.put(f"/api/backoffice/document-templates/{template_id}", headers=finance, json={"name": "Zmiana"}).status_code == 403
    assert _issue(support, tenant_id, template_id).status_code == 403
    assert client.get(f"/api/backoffice/tenants/{tenant_id}/documents/prefill", headers=support, params={"template_id": template_id}).status_code == 403

    issued = _issue(finance, tenant_id, template_id)
    assert issued.status_code == 201, issued.text
    document_id = issued.json()["document"]["id"]
    assert client.get(f"/api/backoffice/documents/{document_id}/pdf", headers=support).status_code == 403
    assert client.post(f"/api/backoffice/documents/{document_id}/revoke", headers=support).status_code == 403
    assert client.post(f"/api/backoffice/documents/{document_id}/send", headers=support).status_code == 403
    assert client.get(f"/api/backoffice/documents/{document_id}/pdf", headers=finance).status_code == 200
    assert client.post(f"/api/backoffice/documents/{document_id}/revoke", headers=finance).status_code == 200
    assert client.get("/api/backoffice/document-templates").status_code == 401


def test_tenant_legal_details_validation(headers):
    tenant = _create_tenant(headers)
    assert client.patch(f"/api/backoffice/tenants/{tenant}", headers=headers, json={"tax_id": "1234567890"}).status_code == 422
    assert client.patch(f"/api/backoffice/tenants/{tenant}", headers=headers, json={"postal_code": "30001"}).status_code == 422
    saved = client.patch(f"/api/backoffice/tenants/{tenant}", headers=headers, json={"tax_id": "PL 123-456-32-18", "postal_code": "30-001", "legal_name": "Fundacja", "address_line": "ul. C 3", "city": "Kraków"})
    assert saved.status_code == 200, saved.text
    assert saved.json()["tax_id"] == VALID_NIP and saved.json()["postal_code"] == "30-001" and saved.json()["city"] == "Kraków"


def test_public_endpoints_are_rate_limited_per_client_ip(headers, tenant_id, sent_mail, monkeypatch):
    monkeypatch.setattr(rate_limit_utils, "DISABLE_RATE_LIMIT", False)
    monkeypatch.setattr(documents_router, "RATE_LIMIT_PUBLIC_DOCUMENT_READ_PER_MIN", 3)
    monkeypatch.setattr(documents_router, "RATE_LIMIT_PUBLIC_DOCUMENT_DECISION_PER_MIN", 2)
    for limit in (2, 3):
        rate_limit_utils._cache.pop((limit, 60), None)
    token = _token(_issue(headers, tenant_id, _default_template_id(headers)).json()["access_url"])
    ip_a, ip_b = {"X-Forwarded-For": "198.51.100.1"}, {"X-Forwarded-For": "198.51.100.2"}

    for _ in range(3):
        assert client.get(f"/public/documents/{token}", headers=ip_a).status_code == 200
    limited = client.get(f"/public/documents/{token}", headers=ip_a)
    assert limited.status_code == 429 and limited.headers["retry-after"]
    assert client.get(f"/public/documents/{uuid.uuid4().hex}", headers=ip_a).status_code == 429
    assert client.get(f"/public/documents/{token}", headers=ip_b).status_code == 200

    assert client.post(f"/public/documents/{uuid.uuid4().hex}/accept", headers=ip_a, json={"full_name": "Jan Prezes", "confirm": True}).status_code == 404
    assert client.post(f"/public/documents/{uuid.uuid4().hex}/reject", headers=ip_a, json={}).status_code == 404
    assert client.post(f"/public/documents/{token}/accept", headers=ip_a, json={"full_name": "Jan Prezes", "confirm": True}).status_code == 429
    assert client.post(f"/public/documents/{token}/accept", headers=ip_b, json={"full_name": "Jan Prezes", "confirm": True}).status_code == 200
    for limit in (2, 3):
        rate_limit_utils._cache.pop((limit, 60), None)


def test_force_new_version_for_templates_used_outside_issued_documents():
    db = SessionLocal()
    try:
        template = engine.create_template(db, kind="performer_engagement", name="Umowa wykonawcy", body_markdown="Wersja 1 {{x}}", scope="platform")
        same, created = engine.update_template(db, template, {"body_markdown": "Wersja 1 {{x}}"}, force_new_version=True)
        assert created is False and same.id == template.id

        in_place, created = engine.update_template(db, template, {"body_markdown": "Wersja 1b {{x}}"})
        assert created is False and in_place.version == 1

        forced, created = engine.update_template(db, template, {"body_markdown": "Wersja 2 {{x}}"}, force_new_version=True)
        assert created is True and forced.version == 2 and forced.family_id == template.family_id
        assert template.is_current is False and template.body_markdown == "Wersja 1b {{x}}"
        db.rollback()
    finally:
        db.close()


def test_amounts_use_non_breaking_thousands_separator_in_html_and_pdf():
    assert engine.format_value(1200) == "1200"
    assert engine.format_value(1200.0) == "1 200,00"
    assert engine.format_value(1234567.891) == "1 234 567,89"
    assert engine.format_value(999.5) == "999,50"

    rendered = engine.render("Opłata {{fee}} PLN", {"fee": 1200.0})
    assert rendered.body_html == "<p>Opłata 1 200,00 PLN</p>"

    from types import SimpleNamespace
    from services.document_templates.pdf import render_pdf

    now = datetime.now(timezone.utc)
    document = SimpleNamespace(
        id=1, title="Test", template_version=1, issuer_name="Group Admin", status="draft", content_hash=rendered.content_hash,
        recipient_name="Odbiorca", recipient_email="o@example.com", created_at=now, sent_at=None, viewed_at=None, accepted_at=None,
    )
    assert render_pdf(document, rendered.blocks).startswith(b"%PDF")
