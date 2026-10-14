from datetime import date, timedelta

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin
from models.workforce import Organization, OrganizationMember
from utils.security import create_admin_token, hash_admin_password


client = TestClient(app)


def _create_member(email: str, slug: str):
    db = SessionLocal()
    admin = Admin(email=email, hashed_password=hash_admin_password("TenantPass123"), role="worker")
    organization = Organization(name=f"Organizacja {slug}", slug=slug, status="active")
    db.add_all([admin, organization])
    db.flush()
    db.add(OrganizationMember(organization_id=organization.id, admin_id=admin.id, role="owner"))
    db.commit()
    result = admin.id, organization.id, create_admin_token(admin.email)
    db.close()
    return result


def test_events_are_isolated_between_organizations():
    _, org_a, token_a = _create_member("tenant-a@example.com", "tenant-a")
    _, org_b, token_b = _create_member("tenant-b@example.com", "tenant-b")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    created = client.post(
        "/admin/add-event",
        headers=headers_a,
        json={
            "title": "Prywatny koncert organizacji A",
            "event_date": (date.today() + timedelta(days=90)).isoformat(),
            "start_time": "19:00",
            "role": "concert",
            "organization_id": org_a,
        },
    )
    assert created.status_code == 200, created.text
    event_id = created.json()["id"]
    assert created.json()["organization_id"] == org_a

    assert any(row["id"] == event_id for row in client.get("/admin/events", headers=headers_a).json())
    assert all(row["id"] != event_id for row in client.get("/admin/events", headers=headers_b).json())
    assert client.get(f"/admin/events/{event_id}", headers=headers_b).status_code == 404
    assert client.put(f"/admin/events/{event_id}", headers=headers_b, json={"title": "Przejęty"}).status_code == 404
    assert client.delete(f"/admin/events/{event_id}", headers=headers_b).status_code == 404

    wrong_org = client.post(
        "/admin/add-event",
        headers=headers_a,
        json={
            "title": "Niedozwolony koncert",
            "event_date": (date.today() + timedelta(days=91)).isoformat(),
            "start_time": "19:00",
            "role": "concert",
            "organization_id": org_b,
        },
    )
    assert wrong_org.status_code == 403
