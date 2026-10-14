from datetime import date, time
from uuid import uuid4

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, Announcement, Event, Facility, FacilityInstallment, User
from models.workforce import (
    Engagement,
    EventPosition,
    Organization,
    OrganizationMember,
    PerformerBillingProfile,
    PerformerProfile,
)
from services.admin_materials import logic as materials_logic
from utils.security import create_admin_token, hash_admin_password, hash_password
from utils.field_encryption import encrypt_field


client = TestClient(app)


def _tenant_fixture():
    suffix = uuid4().hex[:8]
    db = SessionLocal()
    admin_a = Admin(
        email=f"legacy-a-{suffix}@example.com",
        hashed_password=hash_admin_password("TenantPass123"),
        role="worker",
    )
    admin_b = Admin(
        email=f"legacy-b-{suffix}@example.com",
        hashed_password=hash_admin_password("TenantPass123"),
        role="worker",
    )
    organization_a = Organization(name=f"Tenant A {suffix}", slug=f"legacy-a-{suffix}", status="active")
    organization_b = Organization(name=f"Tenant B {suffix}", slug=f"legacy-b-{suffix}", status="active")
    db.add_all([admin_a, admin_b, organization_a, organization_b])
    db.flush()
    db.add_all(
        [
            OrganizationMember(organization_id=organization_a.id, admin_id=admin_a.id, role="owner"),
            OrganizationMember(organization_id=organization_b.id, admin_id=admin_b.id, role="owner"),
        ]
    )
    facility_a = Facility(
        organization_id=organization_a.id,
        code=f"A-{suffix}".upper(),
        name="Placówka A",
        email=f"facility-a-{suffix}@example.com",
        total_price=1000,
    )
    facility_b = Facility(
        organization_id=organization_b.id,
        code=f"B-{suffix}".upper(),
        name="Placówka B",
        email=f"facility-b-{suffix}@example.com",
        total_price=2000,
    )
    db.add_all([facility_a, facility_b])
    db.flush()
    user_a = User(
        email=f"user-a-{suffix}@example.com",
        hashed_password=hash_password("TenantPass123"),
        facility_code=facility_a.code,
        role="rodzic",
    )
    user_b = User(
        email=f"user-b-{suffix}@example.com",
        hashed_password=hash_password("TenantPass123"),
        facility_code=facility_b.code,
        role="rodzic",
    )
    installment_b = FacilityInstallment(facility_id=facility_b.id, amount=500, due_date=date(2030, 1, 15))
    announcement_b = Announcement(
        organization_id=organization_b.id,
        title="Tylko B",
        message="Prywatny komunikat",
        facility_codes=facility_b.code,
    )
    db.add_all([user_a, user_b, installment_b, announcement_b])
    db.flush()
    performer_b = PerformerProfile(user_id=user_b.id, first_name="Prywatna", last_name="Osoba")
    event_b = Event(
        title=f"Prywatny event {suffix}",
        event_date=date(2030, 2, 1),
        start_time=time(19, 0),
        role="concert",
        organization_id=organization_b.id,
    )
    billing_b = PerformerBillingProfile(
        user_id=user_b.id,
        settlement_type="individual",
        legal_name_encrypted=encrypt_field("Prywatna Osoba"),
        billing_address_encrypted=encrypt_field("Tajny adres 1"),
        iban_encrypted=encrypt_field("PL61109010140000071219812874"),
    )
    db.add_all([performer_b, event_b, billing_b])
    db.flush()
    position_b = EventPosition(event_id=event_b.id, organization_id=organization_b.id, title="Skrzypce")
    db.add(position_b)
    db.flush()
    engagement_b = Engagement(event_position_id=position_b.id, performer_id=performer_b.id, status="accepted")
    db.add(engagement_b)
    db.commit()
    result = {
        "org_a": organization_a.id,
        "org_b": organization_b.id,
        "facility_a": facility_a.id,
        "facility_b": facility_b.id,
        "user_a": user_a.id,
        "user_b": user_b.id,
        "announcement_b": announcement_b.id,
        "engagement_b": engagement_b.id,
        "headers_a": {"Authorization": f"Bearer {create_admin_token(admin_a.email)}"},
        "headers_b": {"Authorization": f"Bearer {create_admin_token(admin_b.email)}"},
    }
    db.close()
    return result


def test_legacy_admin_modules_are_isolated_by_organization(tmp_path, monkeypatch):
    tenant = _tenant_fixture()
    headers_a = tenant["headers_a"]
    headers_b = tenant["headers_b"]

    facilities_a = client.get("/admin/facilities", headers=headers_a)
    assert facilities_a.status_code == 200
    assert {row["id"] for row in facilities_a.json()} == {tenant["facility_a"]}
    assert client.get(f"/admin/facilities/{tenant['facility_b']}", headers=headers_a).status_code == 404
    assert client.put(
        f"/admin/facilities/{tenant['facility_b']}",
        headers=headers_a,
        json={"name": "Przejęta placówka"},
    ).status_code == 404
    assert client.delete(f"/admin/facilities/{tenant['facility_b']}", headers=headers_a).status_code == 404

    users_a = client.get("/admin/users", headers=headers_a)
    assert users_a.status_code == 200
    assert {row["id"] for row in users_a.json()} == {tenant["user_a"]}
    assert client.get(f"/admin/users/{tenant['user_b']}", headers=headers_a).status_code == 404
    assert client.put(
        f"/admin/users/{tenant['user_b']}",
        headers=headers_a,
        json={"role": "nauczyciel"},
    ).status_code == 404

    billing_a = client.get("/admin/billing/facilities", headers=headers_a)
    assert billing_a.status_code == 200
    assert {row["id"] for row in billing_a.json()} == {tenant["facility_a"]}
    assert client.get(
        f"/admin/billing/facilities/{tenant['facility_b']}/installments",
        headers=headers_a,
    ).status_code == 404
    assert client.get(
        f"/admin/workforce/engagements/{tenant['engagement_b']}/billing-profile",
        headers=headers_a,
    ).status_code == 403

    announcements_a = client.get("/admin/announcements", headers=headers_a)
    assert announcements_a.status_code == 200
    assert tenant["announcement_b"] not in {row["id"] for row in announcements_a.json()}
    assert client.get(
        f"/admin/announcements/{tenant['announcement_b']}",
        headers=headers_a,
    ).status_code == 404
    created_announcement = client.post(
        "/admin/add-announcement",
        headers=headers_a,
        json={"title": "Tylko A", "message": "Komunikat A"},
    )
    assert created_announcement.status_code == 200, created_announcement.text
    assert created_announcement.json()["organization_id"] == tenant["org_a"]

    monkeypatch.setattr("services.mailing.logic.send_general_notification_email", lambda *args, **kwargs: None)
    forbidden_mail = client.post(
        f"/admin/mailing/users/{tenant['user_b']}",
        headers=headers_a,
        data={"subject": "Test", "message": "Treść"},
    )
    assert forbidden_mail.status_code == 404

    monkeypatch.setattr(materials_logic, "MATERIALS_DIR", tmp_path / "global")
    monkeypatch.setenv("ORGANIZATION_MATERIALS_DIR", str(tmp_path / "tenants"))
    uploaded_a = client.post(
        "/admin/materials/upload",
        headers=headers_a,
        files={"file": ("a.pdf", b"tenant-a", "application/pdf")},
    )
    uploaded_b = client.post(
        "/admin/materials/upload",
        headers=headers_b,
        files={"file": ("b.pdf", b"tenant-b", "application/pdf")},
    )
    assert uploaded_a.status_code == 200, uploaded_a.text
    assert uploaded_b.status_code == 200, uploaded_b.text
    listed_a = client.get("/admin/materials", headers=headers_a)
    assert listed_a.status_code == 200
    assert {row["name"] for row in listed_a.json()["items"]} == {"a.pdf"}
    assert client.get("/admin/materials/b.pdf", headers=headers_a).status_code == 404
    assert client.get(
        "/admin/materials",
        headers=headers_a,
        params={"organization_id": tenant["org_b"]},
    ).status_code == 403
