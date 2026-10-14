from fastapi.testclient import TestClient

from main import app


client = TestClient(app)


def _login():
    response = client.post(
        "/api/auth/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["user"]["role"] == "superadmin"
    return payload, {"Authorization": f"Bearer {payload['access_token']}"}


def test_control_plane_organization_support_and_team_flow(tmp_path, monkeypatch):
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path / "private-storage"))
    auth, headers = _login()

    refreshed = client.post("/api/auth/refresh", json={"refresh_token": auth["refresh_token"]})
    assert refreshed.status_code == 200, refreshed.text
    assert refreshed.json()["access_token"]

    tenant_response = client.post(
        "/api/backoffice/tenants",
        headers=headers,
        json={
            "name": "Opera Testowa",
            "domain": "opera-testowa.example",
            "infra_name": "opera-testowa",
            "contact_name": "Jan Organizator",
            "contact_email": "biuro@opera-testowa.example",
        },
    )
    assert tenant_response.status_code == 201, tenant_response.text
    tenant = tenant_response.json()
    tenant_id = tenant["id"]
    assert tenant["status"] == "TRIAL"

    updated = client.patch(
        f"/api/backoffice/tenants/{tenant_id}",
        headers=headers,
        json={"status": "ACTIVE", "monthly_fee_pln": 499, "ai_credit_margin_pct": 6},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["status"] == "ACTIVE"

    contract_content = b"%PDF-1.4\nprivate organization contract\n%%EOF"
    contract_response = client.post(
        f"/api/backoffice/tenants/{tenant_id}/contract",
        headers=headers,
        files={"file": ("umowa-testowa.pdf", contract_content, "application/pdf")},
    )
    assert contract_response.status_code == 201, contract_response.text
    contract = contract_response.json()
    assert contract["file_key"].startswith(f"organization-contracts/{tenant_id}/")
    downloaded_contract = client.get(contract["file_url"], headers=headers)
    assert downloaded_contract.status_code == 200, downloaded_contract.text
    assert downloaded_contract.content == contract_content
    assert downloaded_contract.headers["cache-control"] == "private, no-store"

    payment = client.post(
        f"/api/backoffice/tenants/{tenant_id}/payment-schedule",
        headers=headers,
        json={"due_date": "2030-01-15", "amount": 499, "currency": "PLN"},
    )
    assert payment.status_code == 201, payment.text
    paid = client.patch(
        f"/api/backoffice/tenants/{tenant_id}/payment-schedule/{payment.json()['id']}",
        headers=headers,
        json={"status": "PAID"},
    )
    assert paid.status_code == 200, paid.text
    assert paid.json()["status"] == "PAID"

    announcement = client.post(
        "/api/backoffice/announcements",
        headers=headers,
        json={
            "title": "Przerwa techniczna",
            "content": "Środowisko demonstracyjne będzie aktualizowane.",
            "target_tenant_type": "ALL",
            "is_active": True,
            "banner_level": "INFO",
        },
    )
    assert announcement.status_code == 201, announcement.text

    ticket = client.post(
        "/api/backoffice/tickets",
        headers=headers,
        json={
            "tenant_id": int(tenant_id),
            "subject": "Pomoc z obsadą",
            "category": "EVENTS",
            "priority": "HIGH",
            "message": "Nie widzę odpowiedzi wykonawcy.",
        },
    )
    assert ticket.status_code == 201, ticket.text
    ticket_id = ticket.json()["id"]
    reply = client.post(
        f"/api/backoffice/tickets/{ticket_id}/reply",
        headers=headers,
        json={"message": "Sprawdzamy kolejkę powiadomień."},
    )
    assert reply.status_code == 201, reply.text
    assert len(client.get(f"/api/backoffice/tickets/{ticket_id}/messages", headers=headers).json()) == 2

    invite = client.post(
        "/api/backoffice/team",
        headers=headers,
        json={"email": "support-platform@example.com", "role": "SUPPORT_AGENT"},
    )
    assert invite.status_code == 201, invite.text
    assert invite.json()["temporary_password"]
    support_login = client.post(
        "/api/auth/login",
        json={
            "email": "support-platform@example.com",
            "password": invite.json()["temporary_password"],
        },
    )
    assert support_login.status_code == 200, support_login.text
    support_headers = {"Authorization": f"Bearer {support_login.json()['access_token']}"}
    assert client.get(contract["file_url"], headers=support_headers).status_code == 403

    stats = client.get("/api/backoffice/dashboard/stats", headers=headers)
    assert stats.status_code == 200, stats.text
    assert stats.json()["total_merchants"] >= 1

    audit = client.get("/api/backoffice/audit-log", headers=headers)
    assert audit.status_code == 200, audit.text
    assert audit.json()["total"] >= 6


def test_control_plane_rejects_missing_token():
    assert client.get("/api/backoffice/tenants").status_code == 401
