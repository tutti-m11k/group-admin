import uuid

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin
from models.workforce import SupportMessage, WorkforceAuditLog
from utils.security import hash_admin_password


client = TestClient(app)
PASSWORD = "Qwerty12345"


def _unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def _login(email: str) -> dict:
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _admin(name: str | None = None) -> dict:
    email = f"{_unique('org')}@example.com"
    db = SessionLocal()
    db.add(Admin(email=email, name=name, hashed_password=hash_admin_password(PASSWORD), role="worker"))
    db.commit()
    db.close()
    return _login(email)


def _organization(headers: dict) -> dict:
    slug = _unique("chor")
    response = client.post("/admin/workforce/organizations", headers=headers, json={"name": f"Chór {slug}", "slug": slug, "status": "trial"})
    assert response.status_code == 201, response.text
    return response.json()


def _base(org_id: int) -> str:
    return f"/admin/workforce/organizations/{org_id}/support-tickets"


def test_support_ticket_roundtrip_with_backoffice():
    owner = _admin(name="Ala Dyrygentka")
    organization = _organization(owner)
    superadmin = _login("wilq.tester@gmail.com")

    created = client.post(
        _base(organization["id"]),
        headers=owner,
        json={"subject": "Okres próbny – przedłużenie / aktywacja", "message": "Chcemy przejść na plan płatny.", "category": "BILLING"},
    )
    assert created.status_code == 201, created.text
    ticket = created.json()
    assert ticket["status"] == "OPEN" and ticket["category"] == "BILLING" and ticket["priority"] == "MEDIUM"
    assert [(m["author"], m["sender_name"]) for m in ticket["messages"]] == [("organization", "Ala Dyrygentka")]

    backoffice = client.get("/api/backoffice/tickets", headers=superadmin)
    assert backoffice.status_code == 200, backoffice.text
    row = next(item for item in backoffice.json() if item["id"] == str(ticket["id"]))
    assert row["tenant_id"] == str(organization["id"]) and row["tenant_name"] == organization["name"]
    assert row["status"] == "OPEN" and row["message_count"] == 1
    messages = client.get(f"/api/backoffice/tickets/{ticket['id']}/messages", headers=superadmin).json()
    assert messages[0]["sender_type"] == "MERCHANT" and messages[0]["sender_name"] == "Ala Dyrygentka"

    reply = client.post(f"/api/backoffice/tickets/{ticket['id']}/reply", headers=superadmin, json={"message": "Przygotujemy umowę, odezwiemy się jutro."})
    assert reply.status_code == 201, reply.text
    db = SessionLocal()
    db.add(SupportMessage(ticket_id=ticket["id"], sender_type="INTERNAL", sender_name="Support", message="Notatka: klient z landingu, zaproponować plan roczny"))
    db.commit()
    db.close()

    thread = client.get(f"{_base(organization['id'])}/{ticket['id']}", headers=owner)
    assert thread.status_code == 200, thread.text
    body = thread.json()
    assert body["status"] == "IN_PROGRESS" and body["awaiting_organization"] is True
    assert [m["author"] for m in body["messages"]] == ["organization", "support"]
    assert "Notatka" not in thread.text
    assert body["message_count"] == 2

    answered = client.post(f"{_base(organization['id'])}/{ticket['id']}/messages", headers=owner, json={"message": "Dziękujemy!"})
    assert answered.status_code == 201, answered.text
    assert [m["author"] for m in answered.json()["messages"]] == ["organization", "support", "organization"]
    assert answered.json()["awaiting_organization"] is False

    client.patch(f"/api/backoffice/tickets/{ticket['id']}/status", headers=superadmin, json={"status": "RESOLVED"})
    reopened = client.post(f"{_base(organization['id'])}/{ticket['id']}/messages", headers=owner, json={"message": "Jednak jeszcze pytanie."})
    assert reopened.json()["status"] == "OPEN"
    client.patch(f"/api/backoffice/tickets/{ticket['id']}/status", headers=superadmin, json={"status": "CLOSED"})
    closed = client.post(f"{_base(organization['id'])}/{ticket['id']}/messages", headers=owner, json={"message": "Halo?"})
    assert closed.status_code == 409

    listed = client.get(_base(organization["id"]), headers=owner).json()
    assert [row["id"] for row in listed] == [ticket["id"]] and listed[0]["status"] == "CLOSED"
    assert client.get(f"{_base(organization['id'])}?status=OPEN", headers=owner).json() == []

    db = SessionLocal()
    actions = {row.action for row in db.query(WorkforceAuditLog).filter_by(entity_type="support_ticket", entity_id=str(ticket["id"]))}
    db.close()
    assert {"support_ticket.created", "support_ticket.replied"} <= actions


def test_support_tickets_are_isolated_between_organizations():
    owner_a = _admin()
    owner_b = _admin()
    organization_a = _organization(owner_a)
    organization_b = _organization(owner_b)
    ticket_a = client.post(_base(organization_a["id"]), headers=owner_a, json={"subject": "Problem A", "message": "Opis A"}).json()

    assert client.get(_base(organization_a["id"]), headers=owner_b).status_code == 403
    assert client.get(f"{_base(organization_a['id'])}/{ticket_a['id']}", headers=owner_b).status_code == 403
    assert client.post(_base(organization_a["id"]), headers=owner_b, json={"subject": "Podszywka", "message": "x"}).status_code == 403
    # Zgłoszenie A pod adresem organizacji B: brak.
    assert client.get(f"{_base(organization_b['id'])}/{ticket_a['id']}", headers=owner_b).status_code == 404
    assert client.post(f"{_base(organization_b['id'])}/{ticket_a['id']}/messages", headers=owner_b, json={"message": "x"}).status_code == 404
    assert client.get(_base(organization_b["id"]), headers=owner_b).json() == []

    assert client.post(_base(organization_a["id"]), headers=owner_a, json={"subject": "x", "message": "y"}).status_code == 422
    assert client.post(_base(organization_a["id"]), headers=owner_a, json={"subject": "Temat", "message": "y", "category": "AI"}).status_code == 422
    assert client.get("/admin/workforce/organizations/999999/support-tickets", headers=owner_a).status_code == 404
