import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

import utils.rate_limit as rate_limit_utils
from database import SessionLocal
from main import app
from models import Admin
from models.invitations import OrganizationInvitation
from models.workforce import Organization
from services.workforce import invitations as invitations_module
from utils.security import hash_admin_password


client = TestClient(app)
PASSWORD = "Qwerty12345"


@pytest.fixture
def sent_invitations(monkeypatch):
    sent = []

    async def fake_send(recipient, organization_name, token, message):
        sent.append({"recipient": recipient, "token": token})

    monkeypatch.setattr("services.workforce.invitations.send_invitation_email", fake_send)
    return sent


def _unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def _admin(role: str = "worker") -> dict:
    email = f"{_unique('admin')}@example.com"
    db = SessionLocal()
    db.add(Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role=role))
    db.commit()
    db.close()
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _organization(headers: dict, **fields) -> dict:
    slug = _unique("zespol")
    response = client.post(
        "/admin/workforce/organizations",
        headers=headers,
        json={"name": f"Zespół {slug}", "slug": slug, "status": "trial", **fields},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_public_invitation_preview_hides_invitee_and_marks_expired(sent_invitations):
    owner = _admin()
    organization = _organization(owner, city="Kraków")
    email = f"{_unique('ukryty')}@example.com"
    invitation = client.post(
        f"/admin/workforce/organizations/{organization['id']}/invitations",
        headers=owner,
        json={"email": email, "message": "Zapraszamy na sezon"},
    ).json()
    token = sent_invitations[-1]["token"]

    preview = client.get(f"/public/invitations/{token}")
    assert preview.status_code == 200, preview.text
    body = preview.json()
    assert set(body) == {"organization", "role", "status", "message", "expires_at"}
    assert body["organization"] == {"name": organization["name"], "city": "Kraków"}
    assert body["status"] == "pending" and body["message"] == "Zapraszamy na sezon"
    assert email not in preview.text
    assert preview.headers["cache-control"] == "no-store"

    assert client.get("/public/invitations/" + "x" * 43).status_code == 404
    assert client.get("/public/invitations/krotki").status_code == 404

    db = SessionLocal()
    row = db.get(OrganizationInvitation, invitation["id"])
    row.expires_at = datetime.now(timezone.utc) - timedelta(hours=1)
    db.commit()
    db.close()
    expired = client.get(f"/public/invitations/{token}")
    assert expired.status_code == 200 and expired.json()["status"] == "expired"
    db = SessionLocal()
    assert db.get(OrganizationInvitation, invitation["id"]).status == "expired"
    db.close()


def test_public_invitation_preview_is_rate_limited_per_ip(sent_invitations, monkeypatch):
    owner = _admin()
    organization = _organization(owner)
    client.post(
        f"/admin/workforce/organizations/{organization['id']}/invitations",
        headers=owner,
        json={"email": f"{_unique('limit')}@example.com"},
    )
    token = sent_invitations[-1]["token"]
    monkeypatch.setattr(rate_limit_utils, "DISABLE_RATE_LIMIT", False)
    monkeypatch.setattr(invitations_module, "RATE_LIMIT_PUBLIC_INVITATION_PER_MIN", 2)
    rate_limit_utils._cache.pop((2, 60), None)
    try:
        first_ip = {"X-Forwarded-For": "203.0.113.10"}
        assert client.get(f"/public/invitations/{token}", headers=first_ip).status_code == 200
        assert client.get("/public/invitations/" + "y" * 43, headers=first_ip).status_code == 404
        assert client.get(f"/public/invitations/{token}", headers=first_ip).status_code == 429
        assert client.get(f"/public/invitations/{token}", headers={"X-Forwarded-For": "203.0.113.11"}).status_code == 200
    finally:
        rate_limit_utils._cache.pop((2, 60), None)


def test_organization_exposes_trial_and_status_is_platform_only():
    owner = _admin()
    organization = _organization(owner, city="Gdańsk")
    trial_end = datetime.now(timezone.utc) + timedelta(days=3)
    db = SessionLocal()
    row = db.get(Organization, organization["id"])
    row.trial_ends_at = trial_end
    row.signup_source = "landing"
    db.commit()
    db.close()

    listed = {row["id"]: row for row in client.get("/admin/workforce/organizations", headers=owner).json()}
    out = listed[organization["id"]]
    assert out["signup_source"] == "landing"
    parsed = datetime.fromisoformat(out["trial_ends_at"].replace("Z", "+00:00"))
    assert parsed.tzinfo is not None and abs((parsed - trial_end).total_seconds()) < 2

    update = {"name": organization["name"], "slug": organization["slug"], "status": "active", "city": "Gdańsk", "contact_email": "biuro@example.com", "contact_phone": "+48 600 000 000"}
    response = client.put(f"/admin/workforce/organizations/{organization['id']}", headers=owner, json=update)
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "trial"
    assert response.json()["contact_phone"] == "+48 600 000 000"

    superadmin = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": PASSWORD}).json()
    response = client.put(
        f"/admin/workforce/organizations/{organization['id']}",
        headers={"Authorization": f"Bearer {superadmin['access_token']}"},
        json=update,
    )
    assert response.json()["status"] == "active"


def test_onboarding_steps_follow_organization_data(sent_invitations):
    owner = _admin()
    organization = _organization(owner)
    org_id = organization["id"]

    def steps():
        response = client.get(f"/admin/workforce/organizations/{org_id}/onboarding", headers=owner)
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["total"] == 4 and body["completed"] == sum(step["done"] for step in body["steps"])
        return {step["key"]: step["done"] for step in body["steps"]}

    assert steps() == {"organization_details": False, "first_concert": False, "positions": False, "invite_musicians": False}

    client.put(
        f"/admin/workforce/organizations/{org_id}",
        headers=owner,
        json={"name": organization["name"], "slug": organization["slug"], "status": "trial", "city": "Poznań", "contact_email": "biuro@example.com", "contact_phone": "600100200"},
    )
    assert steps()["organization_details"] is True

    event = client.post(
        "/admin/add-event",
        headers=owner,
        json={"title": "Pierwszy koncert", "event_date": (date.today() + timedelta(days=20)).isoformat(), "start_time": "18:00", "role": "concert"},
    )
    assert event.status_code == 200, event.text
    assert event.json()["organization_id"] == org_id
    assert steps()["first_concert"] is True

    position = client.post(
        f"/admin/workforce/events/{event.json()['id']}/positions",
        headers=owner,
        json={"organization_id": org_id, "title": "Altówki", "instrument": "Altówka", "quantity": 2},
    )
    assert position.status_code == 201, position.text
    assert steps()["positions"] is True

    client.post(f"/admin/workforce/organizations/{org_id}/invitations", headers=owner, json={"email": f"{_unique('alt')}@example.com"})
    assert all(steps().values())

    assert client.get(f"/admin/workforce/organizations/{org_id}/onboarding", headers=_admin()).status_code == 403
    assert client.get("/admin/workforce/organizations/999999/onboarding", headers=owner).status_code == 404
