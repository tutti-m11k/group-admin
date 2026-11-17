"""Instytucja (K1), zaślepki K2/K4 i seed demo filharmonii (K5)."""

import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, User
from models.institution import InstitutionSection, StaffMember
from models.workforce import Notification, NotificationDelivery, Organization, OrganizationMember
from scripts.seed_demo_filharmonia import (
    ADMIN_PASSWORD,
    EMAIL_DOMAIN,
    ORG_SLUG,
    USER_PASSWORD,
    seed_demo_filharmonia,
)
from services.absences.api import absent_staff_ids
from services.institution.api import list_sections, section_members, user_ids_for_staff, user_roles
from services.notify.api import notify
from utils.security import hash_admin_password, hash_password

client = TestClient(app)
PASSWORD = "Qwerty12345"


def _email(login: str) -> str:
    return f"{login}@{EMAIL_DOMAIN}"


def _admin_headers(login: str) -> dict:
    response = client.post("/admin/login", json={"email": _email(login), "password": ADMIN_PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _user_headers(email: str, password: str = USER_PASSWORD) -> dict:
    response = client.post("/users/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _seeded_org_id() -> int:
    seed_demo_filharmonia()
    db = SessionLocal()
    try:
        return db.query(Organization.id).filter(Organization.slug == ORG_SLUG).scalar()
    finally:
        db.close()


def _section_id(org_id: int, name: str) -> int:
    db = SessionLocal()
    try:
        return (
            db.query(InstitutionSection.id)
            .filter(InstitutionSection.organization_id == org_id, InstitutionSection.name == name)
            .scalar()
        )
    finally:
        db.close()


def _other_org_admin() -> tuple[int, dict]:
    """Admin z własną, inną organizacją (owner) do testów izolacji."""
    suffix = uuid.uuid4().hex[:8]
    email = f"inna-{suffix}@example.com"
    db = SessionLocal()
    admin = Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role="worker")
    org = Organization(name=f"Inna orkiestra {suffix}", slug=f"inna-{suffix}", status="active")
    db.add_all([admin, org])
    db.flush()
    db.add(OrganizationMember(organization_id=org.id, admin_id=admin.id, role="owner"))
    db.commit()
    org_id = org.id
    db.close()
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return org_id, {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_seed_is_idempotent_and_builds_full_orchestra():
    first = seed_demo_filharmonia()
    second = seed_demo_filharmonia()
    assert first["sections"] == second["sections"] == 19
    assert first["staff"] == second["staff"] == 66
    assert first["institution_code"] == "FILH-001"

    db = SessionLocal()
    try:
        org_id = first["organization_id"]
        sections = {row["name"]: row for row in list_sections(db, org_id)}
        assert sections["Skrzypce I"]["staff_count"] == 10
        assert sections["Wiolonczele"]["staff_count"] == 6
        assert sections["Kadry"]["kind"] == "office"
        # Każda sekcja orkiestry ma kierownika, działy biura nie.
        for name, row in sections.items():
            assert bool(row["leader_staff_ids"]) == (row["kind"] == "orchestra"), name

        cellos = section_members(db, org_id, sections["Wiolonczele"]["id"])
        assert len(cellos) == 6
        assert {row["position_in_section"] for row in cellos} == {"principal", "tutti"}
        flutes = section_members(db, org_id, sections["Flety"]["id"])
        assert any(row["extra_instruments"] == ["Piccolo"] for row in flutes)

        musician = db.query(User).filter(User.email == _email("muzyk")).one()
        assert user_roles(db, org_id, musician.id) == {"musician"}
    finally:
        db.close()


def test_role_permissions_in_panel():
    org_id = _seeded_org_id()
    hr = _admin_headers("kadry")
    inspector = _admin_headers("inspektor")
    director = _admin_headers("dyrektor")
    librarian = _admin_headers("biblioteka")

    # Sekcjami zarządzają kadry, inspektor i dyrektor; bibliotekarz tylko je widzi.
    section = client.post(
        f"/admin/institution/organizations/{org_id}/sections", headers=inspector,
        json={"name": f"Saksofony {uuid.uuid4().hex[:4]}", "sort_order": 999},
    )
    assert section.status_code == 201, section.text
    section_id = section.json()["id"]
    assert client.get(f"/admin/institution/organizations/{org_id}/sections", headers=librarian).status_code == 200
    assert client.post(f"/admin/institution/organizations/{org_id}/sections", headers=librarian, json={"name": "Nie wolno"}).status_code == 403

    me = client.get(f"/admin/institution/organizations/{org_id}/me", headers=inspector)
    assert me.status_code == 200, me.text
    assert me.json()["roles"] == ["inspector"]
    assert me.json()["is_org_admin"] is False
    assert client.get(f"/admin/institution/organizations/{org_id}/me", headers=director).json()["is_org_admin"] is True

    email = f"nowy-{uuid.uuid4().hex[:6]}@example.com"
    created = client.post(
        f"/admin/institution/organizations/{org_id}/staff",
        headers=hr,
        json={"first_name": "Nowa", "last_name": "Osoba", "email": email, "section_id": section_id, "main_instrument": "Saksofon"},
    )
    assert created.status_code == 201, created.text
    staff = created.json()
    assert staff["roles"] == ["musician"]
    assert staff["section_name"] == section.json()["name"]

    duplicate = client.post(
        f"/admin/institution/organizations/{org_id}/staff", headers=hr,
        json={"first_name": "Druga", "last_name": "Osoba", "email": email.upper()},
    )
    assert duplicate.status_code == 409

    # Inspektor widzi kartotekę, ale jej nie edytuje; bibliotekarz jej nie widzi.
    assert client.get(f"/admin/institution/organizations/{org_id}/staff", headers=inspector).status_code == 200
    assert client.post(
        f"/admin/institution/organizations/{org_id}/staff", headers=inspector,
        json={"first_name": "X", "last_name": "Y"},
    ).status_code == 403
    assert client.get(f"/admin/institution/organizations/{org_id}/staff", headers=librarian).status_code == 403

    # Role nadają kadry i dyrektor (w seedzie także właściciel organizacji); dane kartoteki zmieniają tylko kadry.
    url = f"/admin/institution/organizations/{org_id}/staff/{staff['staff_id']}"
    promoted = client.patch(url, headers=director, json={"roles": ["musician", "section_leader"]})
    assert promoted.status_code == 200, promoted.text
    assert promoted.json()["roles"] == ["musician", "section_leader"]
    assert client.patch(url, headers=inspector, json={"roles": ["inspector"]}).status_code == 403
    artistic = _admin_headers("dyrektor.artystyczny")
    assert client.patch(url, headers=artistic, json={"phone": "+48 500 000 000"}).status_code == 403
    assert client.patch(url, headers=hr, json={"phone": "+48 500 000 000"}).json()["phone"] == "+48 500 000 000"

    # Usunięcie sekcji odpina jej pracowników zamiast ich kasować.
    deleted = client.delete(f"/admin/institution/organizations/{org_id}/sections/{section_id}", headers=inspector)
    assert deleted.status_code == 204
    assert client.get(url, headers=hr).json()["section_id"] is None


def test_other_institution_is_isolated():
    org_id = _seeded_org_id()
    other_org_id, other_admin = _other_org_admin()
    assert client.get(f"/admin/institution/organizations/{org_id}/staff", headers=other_admin).status_code == 403
    assert client.get(f"/admin/institution/organizations/{org_id}/sections", headers=other_admin).status_code == 403
    # Kadry filharmonii nie widzą innej organizacji.
    assert client.get(f"/admin/institution/organizations/{other_org_id}/sections", headers=_admin_headers("kadry")).status_code == 403


def test_institution_code_update_and_conflict():
    org_id = _seeded_org_id()
    other_org_id, other_admin = _other_org_admin()
    conflict = client.patch(f"/admin/institution/organizations/{other_org_id}", headers=other_admin, json={"institution_code": "filh-001"})
    assert conflict.status_code == 409
    updated = client.patch(
        f"/admin/institution/organizations/{other_org_id}", headers=other_admin,
        json={"institution_code": f"inna-{uuid.uuid4().hex[:4]}"},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["institution_code"].startswith("INNA-")
    assert client.patch(
        f"/admin/institution/organizations/{org_id}", headers=_admin_headers("inspektor"), json={"institution_code": "ABC-1"}
    ).status_code == 403


def test_linking_accounts_is_reserved_for_org_admin():
    org_id = _seeded_org_id()
    db = SessionLocal()
    user = User(email=f"konto-{uuid.uuid4().hex[:6]}@example.com", hashed_password=hash_password(PASSWORD), role="wykonawca")
    db.add(user)
    db.commit()
    user_id = user.id
    staff_id = (
        db.query(StaffMember.id)
        .filter(StaffMember.organization_id == org_id, StaffMember.user_id.is_(None), StaffMember.job_type == "musician")
        .order_by(StaffMember.id)
        .first()[0]
    )
    db.close()
    url = f"/admin/institution/organizations/{org_id}/staff/{staff_id}/accounts"
    assert client.put(url, headers=_admin_headers("kadry"), json={"user_id": user_id}).status_code == 403
    linked = client.put(url, headers=_admin_headers("dyrektor"), json={"user_id": user_id})
    assert linked.status_code == 200, linked.text
    assert linked.json()["user_id"] == user_id
    db = SessionLocal()
    try:
        assert db.query(OrganizationMember).filter_by(organization_id=org_id, user_id=user_id).count() == 1
    finally:
        db.close()


def test_mobile_me_and_contacts_hide_hr_data():
    org_id = _seeded_org_id()
    headers = _user_headers(_email("muzyk"))
    me = client.get("/users/institution/me", headers=headers)
    assert me.status_code == 200, me.text
    body = me.json()
    assert body["institution"]["institution_code"] == "FILH-001"
    assert body["staff"]["section_name"] == "Wiolonczele"
    assert body["roles"] == ["musician"]

    sections = client.get("/users/institution/sections", headers=headers).json()
    assert len(sections) == 19
    contacts = client.get("/users/institution/members", headers=headers, params={"section_id": _section_id(org_id, "Wiolonczele")})
    assert contacts.status_code == 200
    assert len(contacts.json()) == 6
    first = contacts.json()[0]
    assert "phone" in first and "employment_type" not in first and "roles" not in first

    stranger_email = f"obcy-{uuid.uuid4().hex[:6]}@example.com"
    db = SessionLocal()
    db.add(User(email=stranger_email, hashed_password=hash_password(PASSWORD), role="wykonawca"))
    db.commit()
    db.close()
    assert client.get("/users/institution/me", headers=_user_headers(stranger_email, PASSWORD)).status_code == 404


def test_notify_audiences_and_absence_stub():
    org_id = _seeded_org_id()
    cello_id = _section_id(org_id, "Wiolonczele")
    db = SessionLocal()
    try:
        # W sekcji wiolonczel konta mają dwie osoby: kierownik i muzyk.
        created = notify(db, org_id, {"section_id": cello_id}, "test", "Próba", "Zmiana sali")
        assert len(created) == 2
        assert db.query(NotificationDelivery).filter(NotificationDelivery.notification_id.in_([n.id for n in created])).count() == 2

        with_accounts = (
            db.query(StaffMember)
            .filter(StaffMember.organization_id == org_id, StaffMember.user_id.isnot(None), StaffMember.status != "inactive")
            .count()
        )
        everyone = notify(db, org_id, {"all": True}, "test", "Komunikat", "Dla wszystkich")
        assert len(everyone) == with_accounts >= 8  # konta demo; pozostali pracownicy nie mają jeszcze kont

        staff_ids = [row["staff_id"] for row in section_members(db, org_id, cello_id)]
        assert len(user_ids_for_staff(db, org_id, staff_ids)) == 2
        assert len(notify(db, org_id, {"staff_ids": staff_ids}, "test", "T", "B")) == 2
        assert notify(db, org_id, {"event_id": 1}, "test", "T", "B") == []

        outsider = db.query(User).filter(User.email == "wilq.tester@gmail.com").one()
        assert notify(db, org_id, {"user_ids": [outsider.id]}, "test", "T", "B") == []
        db.rollback()

        try:
            notify(db, org_id, {"section_id": cello_id, "all": True}, "test", "T", "B")
            raise AssertionError("dwa klucze audience powinny być błędem")
        except ValueError:
            pass

        now = datetime.now(timezone.utc)
        assert absent_staff_ids(db, org_id, now, now + timedelta(hours=3)) == set()
        assert db.query(Notification).filter(Notification.kind == "test").count() == 0
    finally:
        db.close()
