import uuid
from datetime import date, timedelta

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, User
from models.workforce import WorkforceAuditLog
from utils.security import hash_admin_password, hash_password


client = TestClient(app)
PASSWORD = "Qwerty12345"


def _unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def _admin() -> tuple[int, dict]:
    email = f"{_unique('admin')}@example.com"
    db = SessionLocal()
    admin = Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role="worker")
    db.add(admin)
    db.commit()
    admin_id = admin.id
    db.close()
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return admin_id, {"Authorization": f"Bearer {response.json()['access_token']}"}


def _member(owner: dict, org_id: int, role: str) -> dict:
    admin_id, headers = _admin()
    added = client.post(f"/admin/workforce/organizations/{org_id}/members", headers=owner, json={"admin_id": admin_id, "role": role})
    assert added.status_code == 201, added.text
    return headers


def _performer(stage_name: str | None = None, billing: bool = True) -> tuple[dict, int]:
    email = f"{_unique('muzyk')}@example.com"
    db = SessionLocal()
    db.add(User(email=email, hashed_password=hash_password(PASSWORD), role="wykonawca"))
    db.commit()
    db.close()
    login = client.post("/users/login", json={"email": email, "password": PASSWORD})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    profile = client.put(
        "/users/workforce/profile",
        headers=headers,
        json={"first_name": "Ewa", "last_name": "Altowiolistka", "stage_name": stage_name, "city": "Opole", "performer_type": "musician", "visibility": "public", "instruments": [{"name": "Altówka", "proficiency": "professional", "is_primary": True}]},
    )
    assert profile.status_code == 200, profile.text
    if billing:
        response = client.put(
            "/users/workforce/billing-profile",
            headers=headers,
            json={"settlement_type": "individual", "legal_name": "Ewa Altowiolistka", "billing_address": "ul. Smyczkowa 3, 45-001 Opole", "iban": "PL61 1090 1014 0000 0712 1981 2874"},
        )
        assert response.status_code == 200, response.text
    return headers, profile.json()["id"]


def _organization_with_engagement(location: str | None = "Sala koncertowa", accept: bool = True, stage_name: str | None = None):
    owner_id, owner = _admin()
    slug = _unique("kameralna")
    organization = client.post(
        "/admin/workforce/organizations",
        headers=owner,
        json={"name": f"Orkiestra {slug}", "slug": slug, "status": "active", "city": "Opole"},
    ).json()
    legal = client.put(
        f"/admin/workforce/organizations/{organization['id']}",
        headers=owner,
        json={"name": organization["name"], "slug": slug, "legal_name": f"Orkiestra {slug} sp. z o.o.", "tax_id": "PL 526-000-12-46", "address_line": "ul. Filharmoniczna 5", "postal_code": "45-001", "contact_name": "Marta Dyrektor"},
    )
    assert legal.status_code == 200, legal.text
    assert legal.json()["tax_id"] == "5260001246" and legal.json()["city"] == "Opole"
    event = client.post(
        "/admin/add-event",
        headers=owner,
        json={"title": "Koncert jesienny", "event_date": (date.today() + timedelta(days=30)).isoformat(), "start_time": "19:30", "location": location, "role": "concert"},
    )
    assert event.status_code == 200, event.text
    position = client.post(
        f"/admin/workforce/events/{event.json()['id']}/positions",
        headers=owner,
        json={"organization_id": organization["id"], "title": "Altówki tutti", "instrument": "Altówka", "quantity": 2, "fee": 950},
    ).json()
    performer, profile_id = _performer(stage_name=stage_name)
    engagement = client.post(f"/admin/workforce/positions/{position['id']}/engagements", headers=owner, json={"performer_id": profile_id}).json()
    if accept:
        accepted = client.patch(f"/users/workforce/engagements/{engagement['id']}", headers=performer, json={"status": "accepted"})
        assert accepted.status_code == 200, accepted.text
    return {"owner": owner, "organization": organization, "engagement": engagement, "performer": performer, "event": event.json()}


def _templates_url(org_id: int) -> str:
    return f"/admin/workforce/organizations/{org_id}/contract-templates"


def _create_template(org_id: int, headers: dict, body: str, schema: dict | None = None, name: str = "Umowa testowa"):
    return client.post(_templates_url(org_id), headers=headers, json={"name": name, "body_markdown": body, "variables_schema": schema or {}})


def _billing_audit_count(engagement_id: int) -> int:
    db = SessionLocal()
    count = db.query(WorkforceAuditLog).filter_by(action="billing_profile.used_in_contract", entity_id=str(engagement_id)).count()
    db.close()
    return count


def test_seed_drafts_contract_text_pdf_and_mobile_acceptance():
    ctx = _organization_with_engagement()
    org_id, owner = ctx["organization"]["id"], ctx["owner"]

    listed = client.get(_templates_url(org_id), headers=owner)
    assert listed.status_code == 200, listed.text
    drafts = listed.json()
    assert len(drafts) == 2 and all("SZKIC" in row["name"] and row["is_draft_seed"] for row in drafts)
    assert all("SZKIC – DOKUMENT DO WERYFIKACJI PRAWNEJ" in row["body_markdown"] for row in drafts)
    assert len(client.get(_templates_url(org_id), headers=owner).json()) == 2

    catalog = {row["key"]: row for row in client.get("/admin/workforce/contract-templates/variables", headers=owner).json()}
    assert {"organization.name", "performer.full_name", "event.venue", "engagement.rate", "event.dayplan", "today"} <= set(catalog)
    assert catalog["performer.billing.iban"]["sensitive"] is True

    template = next(row for row in drafts if row["name"].startswith("Umowa o dzieło"))
    generated = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": template["id"]})
    assert generated.status_code == 200, generated.text
    contract = generated.json()
    assert contract["template_id"] == template["id"] and contract["template_version"] == 1
    content = contract["content"]
    assert content.startswith("UMOWA O DZIEŁO")
    assert "<" not in content and "**" not in content
    assert "Ewa Altowiolistka" in content and "950,00 PLN" in content and "Sala koncertowa" in content
    assert "\n1. Wykonawca zobowiązuje się" in content and "- adres: ul. Smyczkowa 3" in content
    assert _billing_audit_count(ctx["engagement"]["id"]) == 1

    sent = client.post(f"/admin/workforce/contracts/{contract['id']}/send", headers=owner)
    assert sent.status_code == 200, sent.text
    pdf = client.get(f"/users/workforce/contracts/{contract['id']}/download", headers=ctx["performer"])
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    accepted = client.post(
        f"/users/workforce/contracts/{contract['id']}/accept",
        headers=ctx["performer"],
        json={"accepted_by_name": "Ewa Altowiolistka", "confirmed": True},
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted"

    legacy = _organization_with_engagement()
    plain = client.post(f"/admin/workforce/engagements/{legacy['engagement']['id']}/contract", headers=legacy["owner"], json={})
    assert plain.status_code == 200 and plain.json()["template_id"] is None
    assert plain.json()["content"].startswith("UMOWA O WYKONANIE USŁUGI ARTYSTYCZNEJ")


def test_templates_are_isolated_between_organizations_and_roles():
    a = _organization_with_engagement()
    b = _organization_with_engagement()
    org_a, org_b = a["organization"]["id"], b["organization"]["id"]
    template_a = _create_template(org_a, a["owner"], "Umowa dla {{performer.full_name}}").json()
    template_b = _create_template(org_b, b["owner"], "Umowa B dla {{performer.full_name}}").json()

    assert client.get(_templates_url(org_a), headers=b["owner"]).status_code == 403
    assert client.get(f"{_templates_url(org_b)}/{template_a['id']}", headers=b["owner"]).status_code == 404
    assert client.put(f"{_templates_url(org_b)}/{template_a['id']}", headers=b["owner"], json={"name": "Przejęta"}).status_code == 404
    assert client.put(f"{_templates_url(org_a)}/{template_a['id']}", headers=b["owner"], json={"name": "Przejęta"}).status_code == 403
    assert all(row["id"] != template_a["id"] for row in client.get(_templates_url(org_b), headers=b["owner"]).json())

    # Szablon B nie posłuży do angażu A (ani przez admina A, ani przez admina B).
    assert client.post(f"/admin/workforce/engagements/{a['engagement']['id']}/contract", headers=a["owner"], json={"template_id": template_b["id"]}).status_code == 404
    assert client.post(f"/admin/workforce/engagements/{a['engagement']['id']}/contract", headers=b["owner"], json={"template_id": template_b["id"]}).status_code == 403
    assert client.post(
        f"{_templates_url(org_b)}/preview", headers=b["owner"], json={"body_markdown": "x {{performer.full_name}}", "engagement_id": a["engagement"]["id"]}
    ).status_code == 404

    member = _member(a["owner"], org_a, "member")
    assert client.get(_templates_url(org_a), headers=member).status_code == 200
    assert _create_template(org_a, member, "Nowa {{today}}").status_code == 403
    assert client.put(f"{_templates_url(org_a)}/{template_a['id']}", headers=member, json={"name": "Zmiana"}).status_code == 403
    finance = _member(a["owner"], org_a, "finance")
    assert client.put(f"{_templates_url(org_a)}/{template_a['id']}", headers=finance, json={"name": "Umowa po zmianie"}).status_code == 200


def test_escaping_unknown_and_missing_variables():
    ctx = _organization_with_engagement(location=None, stage_name="<script>alert(1)</script>")
    org_id, owner = ctx["organization"]["id"], ctx["owner"]

    assert _create_template(org_id, owner, "Kwota {{engagement.salary}}").status_code == 422
    assert _create_template(org_id, owner, "Zła {{ 1abc }} zmienna").status_code == 422
    assert _create_template(org_id, owner, "x", schema={"nie.istnieje": {"required": False}}).status_code == 422

    preview = client.post(
        f"{_templates_url(org_id)}/preview",
        headers=owner,
        json={"body_markdown": "<b>Umowa</b> dla **{{performer.full_name}}** w {{event.venue}}", "engagement_id": ctx["engagement"]["id"]},
    )
    assert preview.status_code == 200, preview.text
    body = preview.json()
    assert "<script>" not in body["body_html"] and "&lt;script&gt;" in body["body_html"]
    assert "&lt;b&gt;Umowa&lt;/b&gt;" in body["body_html"]
    assert body["missing"] == ["event.venue"]
    assert "<script>alert(1)</script>" in body["text"]

    sample = client.post(f"{_templates_url(org_id)}/preview", headers=owner, json={"body_markdown": "{{performer.full_name}} · {{engagement.rate}}"})
    assert sample.json()["missing"] == [] and "Jan Nowak" in sample.json()["text"]

    template = _create_template(org_id, owner, "Koncert w {{event.venue}} dla {{performer.full_name}}").json()
    generated = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": template["id"]})
    assert generated.status_code == 422
    assert generated.json()["detail"]["missing"] == ["event.venue"]
    both = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": template["id"], "content": "Treść"})
    assert both.status_code == 422


def test_billing_variables_only_after_acceptance_for_billing_roles():
    ctx = _organization_with_engagement(accept=False)
    org_id, owner = ctx["organization"]["id"], ctx["owner"]
    engagement_id = ctx["engagement"]["id"]
    template = _create_template(org_id, owner, "Wykonawca: {{performer.billing.legal_name}}, rachunek {{performer.billing.iban}}").json()

    before = client.post(f"/admin/workforce/engagements/{engagement_id}/contract", headers=owner, json={"template_id": template["id"]})
    assert before.status_code == 422
    assert set(before.json()["detail"]["missing"]) == {"performer.billing.legal_name", "performer.billing.iban"}
    preview = client.post(f"{_templates_url(org_id)}/preview", headers=owner, json={"body_markdown": template["body_markdown"], "engagement_id": engagement_id})
    assert preview.json()["billing_data_used"] is False and "Ewa Altowiolistka" not in preview.text
    assert _billing_audit_count(engagement_id) == 0

    accepted = client.patch(f"/users/workforce/engagements/{engagement_id}", headers=ctx["performer"], json={"status": "accepted"})
    assert accepted.status_code == 200, accepted.text

    member = _member(owner, org_id, "member")
    denied = client.post(f"/admin/workforce/engagements/{engagement_id}/contract", headers=member, json={"template_id": template["id"]})
    assert denied.status_code == 422 and "performer.billing.legal_name" in denied.json()["detail"]["missing"]
    assert _billing_audit_count(engagement_id) == 0

    preview = client.post(f"{_templates_url(org_id)}/preview", headers=owner, json={"body_markdown": template["body_markdown"], "engagement_id": engagement_id})
    assert preview.json()["billing_data_used"] is True and "Ewa Altowiolistka" in preview.json()["text"]
    manager = _member(owner, org_id, "manager")
    generated = client.post(f"/admin/workforce/engagements/{engagement_id}/contract", headers=manager, json={"template_id": template["id"]})
    assert generated.status_code == 200, generated.text
    assert "PL61109010140000071219812874" in generated.json()["content"]
    assert _billing_audit_count(engagement_id) == 2


def test_template_versions_after_use_in_contract():
    ctx = _organization_with_engagement()
    org_id, owner = ctx["organization"]["id"], ctx["owner"]
    template = _create_template(org_id, owner, "Wersja pierwsza dla {{performer.full_name}}").json()

    unused_edit = client.put(f"{_templates_url(org_id)}/{template['id']}", headers=owner, json={"body_markdown": "Wersja poprawiona dla {{performer.full_name}}"})
    assert unused_edit.status_code == 200 and unused_edit.json()["id"] == template["id"] and unused_edit.json()["version"] == 1

    contract = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": template["id"]}).json()
    assert contract["template_version"] == 1

    edited = client.put(f"{_templates_url(org_id)}/{template['id']}", headers=owner, json={"body_markdown": "Wersja druga dla {{performer.full_name}}"})
    assert edited.status_code == 200, edited.text
    assert edited.json()["id"] != template["id"] and edited.json()["version"] == 2
    versions = client.get(f"{_templates_url(org_id)}/{edited.json()['id']}/versions", headers=owner).json()
    assert [(row["version"], row["is_current"]) for row in versions] == [(2, True), (1, False)]
    assert versions[1]["contracts_count"] == 1
    assert client.put(f"{_templates_url(org_id)}/{template['id']}", headers=owner, json={"name": "Stara"}).status_code == 409
    old = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": template["id"]})
    assert old.status_code == 409

    regenerated = client.post(f"/admin/workforce/engagements/{ctx['engagement']['id']}/contract", headers=owner, json={"template_id": edited.json()["id"]})
    assert regenerated.json()["template_version"] == 2 and regenerated.json()["content"].startswith("Wersja druga")


def test_redeem_with_short_token_returns_404():
    headers, _ = _performer(billing=False)
    for token in ("abc", "", "x" * 300):
        response = client.post("/users/workforce/invitations/redeem", headers=headers, json={"token": token})
        assert response.status_code == 404, (token, response.text)
