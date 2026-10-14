import hashlib
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, User, UserResetCode
from models.invitations import OrganizationInvitation
from models.workforce import OrganizationMember, WorkforceAuditLog
from utils.security import hash_admin_password, hash_password


client = TestClient(app)
PASSWORD = "Qwerty12345"


@pytest.fixture
def sent_invitations(monkeypatch):
    sent = []

    async def fake_send(recipient, organization_name, token, message):
        sent.append({"recipient": recipient, "organization": organization_name, "token": token, "message": message})

    monkeypatch.setattr("services.workforce.invitations.send_invitation_email", fake_send)
    return sent


def _unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def _login_admin(email: str) -> dict:
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _create_admin(role: str = "worker") -> tuple[int, dict]:
    email = f"{_unique('org-admin')}@example.com"
    db = SessionLocal()
    admin = Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role=role)
    db.add(admin)
    db.commit()
    admin_id = admin.id
    db.close()
    return admin_id, _login_admin(email)


def _create_organization(headers: dict, city: str = "Wrocław") -> dict:
    slug = _unique("orkiestra")
    response = client.post(
        "/admin/workforce/organizations",
        headers=headers,
        json={"name": f"Orkiestra {slug}", "slug": slug, "status": "active", "city": city},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _create_user(email: str | None = None) -> tuple[User, dict]:
    email = email or f"{_unique('muzyk')}@example.com"
    db = SessionLocal()
    user = User(email=email, hashed_password=hash_password(PASSWORD), role="wykonawca")
    db.add(user)
    db.commit()
    db.refresh(user)
    db.close()
    return user, _login_user(email)


def _login_user(email: str) -> dict:
    response = client.post("/users/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _register_user(email: str, monkeypatch) -> dict:
    async def no_mail(*args, **kwargs):
        return None

    monkeypatch.setattr("services.user_auth.logic.send_registration_email_code", no_mail)
    requested = client.post("/users/registration-code", json={"email": email})
    assert requested.status_code == 200, requested.text
    db = SessionLocal()
    code = db.query(UserResetCode).filter_by(email=email).one().code
    db.close()
    registered = client.post(
        "/users/register",
        json={"email": email, "password": PASSWORD, "verify_code": code, "role": "wykonawca"},
    )
    assert registered.status_code == 200, registered.text
    return _login_user(email)


def _invite(org_id: int, headers: dict, **body) -> dict:
    response = client.post(f"/admin/workforce/organizations/{org_id}/invitations", headers=headers, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_email_invitation_register_accept_creates_membership(sent_invitations, monkeypatch):
    owner_id, owner = _create_admin()
    organization = _create_organization(owner)
    email = f"{_unique('Nowy.Muzyk')}@Example.com"

    invitation = _invite(organization["id"], owner, email=email, message="Zapraszamy do sekcji smyczkowej")
    assert invitation["status"] == "pending"
    assert invitation["email"] == email.lower()
    assert invitation["organization"] == {"id": organization["id"], "name": organization["name"], "city": "Wrocław"}
    assert "token" not in invitation

    assert len(sent_invitations) == 1
    mail = sent_invitations[0]
    assert mail["recipient"] == email.lower()
    db = SessionLocal()
    row = db.get(OrganizationInvitation, invitation["id"])
    assert row.token_hash == hashlib.sha256(mail["token"].encode()).hexdigest()
    assert mail["token"] not in (row.token_hash, row.email, row.message)
    created_at = row.created_at if row.created_at.tzinfo else row.created_at.replace(tzinfo=timezone.utc)
    expires_at = row.expires_at if row.expires_at.tzinfo else row.expires_at.replace(tzinfo=timezone.utc)
    assert timedelta(days=13, hours=23) < expires_at - created_at <= timedelta(days=14, minutes=1)
    db.close()

    user_headers = _register_user(email.lower(), monkeypatch)
    mine = client.get("/users/workforce/invitations", headers=user_headers)
    assert mine.status_code == 200, mine.text
    assert [row["id"] for row in mine.json()] == [invitation["id"]]
    assert set(mine.json()[0]) == {"id", "organization", "role", "status", "message", "expires_at", "created_at"}

    accepted = client.post(f"/users/workforce/invitations/{invitation['id']}/accept", headers=user_headers)
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted"
    again = client.post(f"/users/workforce/invitations/{invitation['id']}/accept", headers=user_headers)
    assert again.status_code == 200, again.text

    db = SessionLocal()
    user = db.query(User).filter_by(email=email.lower()).one()
    members = db.query(OrganizationMember).filter_by(organization_id=organization["id"], user_id=user.id).all()
    assert len(members) == 1 and members[0].role == "member" and members[0].is_active
    actions = {row.action for row in db.query(WorkforceAuditLog).filter_by(entity_type="organization_invitation", entity_id=str(invitation["id"]))}
    assert {"invitation.created", "invitation.accepted"} <= actions
    db.close()

    assert client.get("/users/workforce/invitations", headers=user_headers).json() == []
    listed = client.get(f"/admin/workforce/organizations/{organization['id']}/invitations?status=accepted", headers=owner)
    assert [row["id"] for row in listed.json()] == [invitation["id"]]
    assert listed.json()[0]["user_id"] == user.id

    duplicate_member = client.post(
        f"/admin/workforce/organizations/{organization['id']}/invitations", headers=owner, json={"email": email}
    )
    assert duplicate_member.status_code == 409


def test_invite_existing_performer_by_user_id_and_membership_idempotency(sent_invitations):
    _, owner = _create_admin()
    organization = _create_organization(owner)
    user, user_headers = _create_user()

    invitation = _invite(organization["id"], owner, performer_user_id=user.id, role="section_leader")
    assert invitation["user_id"] == user.id and invitation["email"] is None
    assert sent_invitations[-1]["recipient"] == user.email
    notifications = client.get("/users/workforce/notifications", headers=user_headers).json()
    assert any(row["kind"] == "organization_invitation" for row in notifications)

    duplicate = client.post(
        f"/admin/workforce/organizations/{organization['id']}/invitations",
        headers=owner,
        json={"performer_user_id": user.id},
    )
    assert duplicate.status_code == 409

    # Członkostwo dodane w międzyczasie ręcznie nie blokuje akceptacji.
    added = client.post(
        f"/admin/workforce/organizations/{organization['id']}/members", headers=owner, json={"user_id": user.id}
    )
    assert added.status_code == 201, added.text
    accepted = client.post(f"/users/workforce/invitations/{invitation['id']}/accept", headers=user_headers)
    assert accepted.status_code == 200, accepted.text
    db = SessionLocal()
    assert db.query(OrganizationMember).filter_by(organization_id=organization["id"], user_id=user.id).count() == 1
    db.close()

    missing = client.post(
        f"/admin/workforce/organizations/{organization['id']}/invitations",
        headers=owner,
        json={"performer_user_id": 999999},
    )
    assert missing.status_code == 404


def test_revoked_expired_and_declined_invitations(sent_invitations):
    _, owner = _create_admin()
    organization = _create_organization(owner)
    user, user_headers = _create_user()
    org_id = organization["id"]

    revoked = _invite(org_id, owner, email=user.email)
    response = client.post(f"/admin/workforce/organizations/{org_id}/invitations/{revoked['id']}/revoke", headers=owner)
    assert response.status_code == 200 and response.json()["status"] == "revoked"
    assert client.post(f"/admin/workforce/organizations/{org_id}/invitations/{revoked['id']}/revoke", headers=owner).status_code == 409
    assert client.get("/users/workforce/invitations", headers=user_headers).json() == []
    assert client.post(f"/users/workforce/invitations/{revoked['id']}/accept", headers=user_headers).status_code == 409

    expired = _invite(org_id, owner, email=user.email)
    db = SessionLocal()
    row = db.get(OrganizationInvitation, expired["id"])
    row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    db.close()
    assert client.get("/users/workforce/invitations", headers=user_headers).json() == []
    assert client.post(f"/users/workforce/invitations/{expired['id']}/accept", headers=user_headers).status_code == 410
    statuses = {row["id"]: row["status"] for row in client.get(f"/admin/workforce/organizations/{org_id}/invitations", headers=owner).json()}
    assert statuses[expired["id"]] == "expired" and statuses[revoked["id"]] == "revoked"
    expired_only = client.get(f"/admin/workforce/organizations/{org_id}/invitations?status=expired", headers=owner).json()
    assert [row["id"] for row in expired_only] == [expired["id"]]

    declined = _invite(org_id, owner, email=user.email)
    response = client.post(f"/users/workforce/invitations/{declined['id']}/decline", headers=user_headers)
    assert response.status_code == 200 and response.json()["status"] == "declined"
    assert client.post(f"/users/workforce/invitations/{declined['id']}/accept", headers=user_headers).status_code == 409
    db = SessionLocal()
    assert db.query(OrganizationMember).filter_by(organization_id=org_id, user_id=user.id).count() == 0
    db.close()


def test_redeem_token_pins_invitation_to_account(sent_invitations):
    _, owner = _create_admin()
    organization = _create_organization(owner)
    invitation = _invite(organization["id"], owner, email=f"{_unique('inny-adres')}@example.com")
    token = sent_invitations[-1]["token"]
    user, user_headers = _create_user()
    other, other_headers = _create_user()

    assert client.get("/users/workforce/invitations", headers=user_headers).json() == []
    assert client.post("/users/workforce/invitations/redeem", headers=user_headers, json={"token": "x" * 40}).status_code == 404
    redeemed = client.post("/users/workforce/invitations/redeem", headers=user_headers, json={"token": token})
    assert redeemed.status_code == 200, redeemed.text
    assert redeemed.json()["id"] == invitation["id"] and redeemed.json()["status"] == "pending"
    assert [row["id"] for row in client.get("/users/workforce/invitations", headers=user_headers).json()] == [invitation["id"]]

    stolen = client.post("/users/workforce/invitations/redeem", headers=other_headers, json={"token": token})
    assert stolen.status_code == 409
    assert client.post(f"/users/workforce/invitations/{invitation['id']}/accept", headers=other_headers).status_code == 404

    accepted = client.post(f"/users/workforce/invitations/{invitation['id']}/accept", headers=user_headers)
    assert accepted.status_code == 200, accepted.text
    db = SessionLocal()
    assert db.query(OrganizationMember).filter_by(organization_id=organization["id"], user_id=user.id).count() == 1
    assert db.query(OrganizationMember).filter_by(organization_id=organization["id"], user_id=other.id).count() == 0
    db.close()


def test_invitations_are_isolated_between_organizations_and_require_manager(sent_invitations):
    _, owner_a = _create_admin()
    _, owner_b = _create_admin()
    organization_a = _create_organization(owner_a)
    organization_b = _create_organization(owner_b)
    invitation_a = _invite(organization_a["id"], owner_a, email=f"{_unique('a')}@example.com")
    invitation_b = _invite(organization_b["id"], owner_b, email=f"{_unique('b')}@example.com")

    assert client.get(f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=owner_b).status_code == 403
    listed_b = client.get(f"/admin/workforce/organizations/{organization_b['id']}/invitations", headers=owner_b).json()
    assert [row["id"] for row in listed_b] == [invitation_b["id"]]
    assert client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=owner_b, json={"email": "x@example.com"}
    ).status_code == 403
    # Zaproszenie A pod adresem organizacji B: brak.
    assert client.post(
        f"/admin/workforce/organizations/{organization_b['id']}/invitations/{invitation_a['id']}/revoke", headers=owner_b
    ).status_code == 404

    member_admin_id, member_admin = _create_admin()
    added = client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/members",
        headers=owner_a,
        json={"admin_id": member_admin_id, "role": "member"},
    )
    assert added.status_code == 201, added.text
    assert client.get(f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=member_admin).status_code == 403
    assert client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=member_admin, json={"email": "y@example.com"}
    ).status_code == 403

    manager_id, manager = _create_admin()
    client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/members",
        headers=owner_a,
        json={"admin_id": manager_id, "role": "manager"},
    )
    assert client.get(f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=manager).status_code == 200

    assert client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=owner_a, json={}
    ).status_code == 422
    assert client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=owner_a, json={"email": "zly-adres"}
    ).status_code == 422
    assert client.post(
        f"/admin/workforce/organizations/{organization_a['id']}/invitations", headers=owner_a, json={"email": "a@b.pl", "role": "owner"}
    ).status_code == 422
