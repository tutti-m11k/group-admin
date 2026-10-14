import json
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

import utils.rate_limit as rate_limit_utils
from database import SessionLocal
from main import app
from models import Admin, Organization, OrganizationMember, WorkforceAuditLog
from services.public_signup import logic, router as signup_router
from services.public_signup.logic import slugify


client = TestClient(app)
URL = "/public/organization-signup"


def _payload(**overrides):
    data = {
        "organization_name": "Orkiestra Kameralna Łódź",
        "contact_name": "Anna Nowak",
        "email": "anna.signup@example.com",
        "phone": "+48 600 100 200",
        "city": "Łódź",
        "password": "BezpieczneHaslo123",
        "accepted_terms_version": "2026-10-14-draft",
    }
    data.update(overrides)
    return data


@pytest.fixture
def mailer(monkeypatch):
    mock = AsyncMock()
    monkeypatch.setenv("SMTP_HOST", "smtp.test")
    monkeypatch.setenv("ADMIN_PANEL_URL", "https://panel.example/")
    monkeypatch.setattr(logic, "send_general_notification_email", mock)
    return mock


def test_signup_creates_trial_organization_owner_and_audit(mailer):
    response = client.post(URL, json=_payload(), headers={"User-Agent": "pytest-landing"})
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["status"] == "TRIAL"
    assert body["panel_url"] == "https://panel.example"
    assert body["login_email"] == "anna.signup@example.com"

    db = SessionLocal()
    try:
        org = db.query(Organization).filter_by(slug="orkiestra-kameralna-lodz").one()
        assert org.status == "trial"
        assert org.signup_source == "landing"
        assert org.contact_email == "anna.signup@example.com"
        assert org.city == "Łódź"
        trial_days = (org.trial_ends_at.replace(tzinfo=None) - org.created_at.replace(tzinfo=None)).days
        assert 13 <= trial_days <= 14

        admin = db.query(Admin).filter_by(email="anna.signup@example.com").one()
        assert admin.role == "worker"
        assert admin.hashed_password != "BezpieczneHaslo123"
        member = db.query(OrganizationMember).filter_by(organization_id=org.id, admin_id=admin.id).one()
        assert member.role == "owner"

        audit = db.query(WorkforceAuditLog).filter_by(action="organization.signup", organization_id=org.id).one()
        payload = json.loads(audit.payload_json)
        assert payload["accepted_terms_version"] == "2026-10-14-draft"
        assert payload["user_agent"] == "pytest-landing"
    finally:
        db.close()

    mailer.assert_awaited_once()
    recipient, subject, message = mailer.await_args.args
    assert recipient == "anna.signup@example.com"
    assert "https://panel.example" in message

    login = client.post("/admin/login", json={"email": "anna.signup@example.com", "password": "BezpieczneHaslo123"})
    assert login.status_code == 200, login.text


def test_signup_with_taken_email_returns_409(mailer):
    first = client.post(URL, json=_payload(email="zajety@example.com", organization_name="Teatr Pierwszy"))
    assert first.status_code == 201, first.text
    second = client.post(URL, json=_payload(email="ZAJETY@example.com", organization_name="Teatr Drugi"))
    assert second.status_code == 409
    db = SessionLocal()
    try:
        assert db.query(Organization).filter_by(name="Teatr Drugi").count() == 0
    finally:
        db.close()


def test_honeypot_pretends_success_without_creating_anything(mailer):
    response = client.post(
        URL,
        json=_payload(email="bot@example.com", organization_name="Spam Bot Orchestra", website="http://spam.example"),
    )
    assert response.status_code == 201
    db = SessionLocal()
    try:
        assert db.query(Admin).filter_by(email="bot@example.com").count() == 0
        assert db.query(Organization).filter_by(name="Spam Bot Orchestra").count() == 0
    finally:
        db.close()
    mailer.assert_not_awaited()


@pytest.mark.parametrize(
    "overrides",
    [
        {"email": "not-an-email"},
        {"organization_name": "   "},
        {"contact_name": "A"},
        {"password": "krotkie1"},
        {"password": "tylkolitery-bez-cyfr"},
        {"phone": "abc"},
        {"accepted_terms_version": ""},
    ],
)
def test_signup_validation_returns_422(mailer, overrides):
    response = client.post(URL, json=_payload(**{"email": "walidacja@example.com", **overrides}))
    assert response.status_code == 422, response.text


def test_signup_requires_accepted_terms(mailer):
    data = _payload(email="bez-regulaminu@example.com")
    del data["accepted_terms_version"]
    assert client.post(URL, json=data).status_code == 422


def test_slug_collision_gets_numeric_suffix(mailer):
    for index, email in enumerate(["kolizja1@example.com", "kolizja2@example.com", "kolizja3@example.com"]):
        response = client.post(URL, json=_payload(email=email, organization_name="Zespół Kolizja"))
        assert response.status_code == 201, response.text
    db = SessionLocal()
    try:
        slugs = sorted(row.slug for row in db.query(Organization).filter_by(name="Zespół Kolizja"))
    finally:
        db.close()
    assert slugs == ["zespol-kolizja", "zespol-kolizja-2", "zespol-kolizja-3"]


def test_slugify_transliterates_polish_characters():
    assert slugify("Filharmonia Świętokrzyska – Żółć!") == "filharmonia-swietokrzyska-zolc"
    assert slugify("***") == "organizacja"


def test_signup_rate_limit_uses_forwarded_client_ip(mailer, monkeypatch):
    monkeypatch.setattr(rate_limit_utils, "DISABLE_RATE_LIMIT", False)
    monkeypatch.setattr(signup_router, "RATE_LIMIT_SIGNUP_PER_HOUR", 2)
    rate_limit_utils._cache.pop((2, 3600), None)
    headers = {"X-Forwarded-For": "203.0.113.7"}
    statuses = [
        client.post(URL, json=_payload(email=f"limit{i}@example.com", website="x"), headers=headers).status_code
        for i in range(3)
    ]
    assert statuses == [201, 201, 429]
    other_client = client.post(
        URL, json=_payload(email="limit-other@example.com", website="x"), headers={"X-Forwarded-For": "203.0.113.8"}
    )
    assert other_client.status_code == 201
    rate_limit_utils._cache.pop((2, 3600), None)
