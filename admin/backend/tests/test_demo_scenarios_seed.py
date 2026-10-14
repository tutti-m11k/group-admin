from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models.workforce import Engagement, EventPosition, PerformerProfile
from models import Event, User
from scripts.seed_demo_scenarios import MANAGER_PASSWORD, PERFORMER_PASSWORD, seed_demo_scenarios


client = TestClient(app)


def _admin_headers(email="wilq.tester@gmail.com", password="Qwerty12345"):
    response = client.post("/admin/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _user_headers(email, password, facility_code):
    response = client.post("/users/login", json={"email": email, "password": password, "facility_code": facility_code})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _engagement_id(event_title, position_title, user_email):
    db = SessionLocal()
    try:
        return (
            db.query(Engagement.id)
            .join(EventPosition, Engagement.event_position_id == EventPosition.id)
            .join(Event, EventPosition.event_id == Event.id)
            .join(PerformerProfile, Engagement.performer_id == PerformerProfile.id)
            .join(User, PerformerProfile.user_id == User.id)
            .filter(Event.title == event_title, EventPosition.title == position_title, User.email == user_email)
            .scalar()
        )
    finally:
        db.close()


def test_demo_scenarios_cover_happy_and_error_paths(monkeypatch):
    monkeypatch.setenv("SUPER_ADMIN_LOGIN", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_USER_EMAIL", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_FACILITY_CODE", "FC-001")

    first = seed_demo_scenarios()
    second = seed_demo_scenarios()
    assert first == second
    assert first["organizations"] >= 4
    assert first["failed_push"] >= 2

    db = SessionLocal()
    try:
        assert {row.performer_type for row in db.query(PerformerProfile).all()} >= {"musician", "vocalist", "conductor", "technician", "actor"}
        assert db.query(Engagement).filter_by(status="cancelled").count() >= 2
        assert db.query(Event).filter(Event.title.like("Trasa Dvořák%")).count() == 3
    finally:
        db.close()

    anna = _user_headers("wilq.tester@gmail.com", "Qwerty12345", "FC-001")

    conflict = _engagement_id("Gościnny recital — Opera Kameralna", "Skrzypce — recital", "wilq.tester@gmail.com")
    response = client.patch(f"/users/workforce/engagements/{conflict}", headers=anna, json={"status": "accepted"})
    assert response.status_code == 409 and "terminie" in response.json()["detail"]

    full = _engagement_id("Kwartety Beethovena — koncert kameralny", "Skrzypce I", "wilq.tester@gmail.com")
    response = client.patch(f"/users/workforce/engagements/{full}", headers=anna, json={"status": "accepted"})
    assert response.status_code == 409 and "zamknięta" in response.json()["detail"]

    gala = _engagement_id("Gala Noworoczna", "Skrzypce I", "wilq.tester@gmail.com")
    response = client.patch(f"/users/workforce/engagements/{gala}", headers=anna, json={"status": "accepted"})
    assert response.status_code == 200, response.text

    ewa = _user_headers("ewa.altowka@demo.groupadmin.pl", PERFORMER_PASSWORD, "FC-001")
    expired = _engagement_id("Koncert symfoniczny — demo", "Altówka", "ewa.altowka@demo.groupadmin.pl")
    response = client.patch(f"/users/workforce/engagements/{expired}", headers=ewa, json={"status": "accepted"})
    assert response.status_code == 409 and "minął" in response.json()["detail"]

    admin = _admin_headers()
    names = {row["stage_name"] for row in client.get("/admin/workforce/performers", headers=admin, params={"instrument": "Skrzypce"}).json()}
    assert "Tomasz Lis" in names and "Adam Ukryty" not in names
    cheap = {row["stage_name"] for row in client.get("/admin/workforce/performers", headers=admin, params={"max_rate": 1200}).json()}
    assert "Magdalena Krawczyk" not in cheap and "Piotr Nowak" in cheap

    no_billing = _engagement_id("Koncert symfoniczny — demo", "Obój I", "krzysztof.oboj@demo.groupadmin.pl")
    assert client.get(f"/admin/workforce/engagements/{no_billing}/billing-profile", headers=admin).status_code == 404
    with_billing = _engagement_id("Koncert symfoniczny — demo", "Wiolonczela", "piotr.wiolonczela@demo.groupadmin.pl")
    assert client.get(f"/admin/workforce/engagements/{with_billing}/billing-profile", headers=admin).status_code == 200
    section_leader = _admin_headers("filharmonia.koncertmistrz@groupadmin.pl", MANAGER_PASSWORD)
    assert client.get(f"/admin/workforce/engagements/{with_billing}/billing-profile", headers=section_leader).status_code == 403

    opera = _admin_headers("opera.manager@groupadmin.pl", MANAGER_PASSWORD)
    visible = {row["slug"] for row in client.get("/admin/workforce/organizations", headers=opera).json()}
    assert visible == {"opera-kameralna-poznan"}


def test_performer_engagements_expose_event_details_and_sent_contracts(monkeypatch):
    monkeypatch.setenv("SUPER_ADMIN_LOGIN", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_USER_EMAIL", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_FACILITY_CODE", "FC-001")
    seed_demo_scenarios()

    ewa = _user_headers("ewa.altowka@demo.groupadmin.pl", PERFORMER_PASSWORD, "FC-001")
    rows = client.get("/users/workforce/engagements", headers=ewa).json()
    quartet = next(row for row in rows if row["event_title"] == "Kwartety Beethovena — koncert kameralny")
    assert quartet["event_start_time"] == "20:00"
    assert quartet["organization_name"] == "Demo Filharmonia"
    assert quartet["contract_status"] == "sent" and quartet["contract_id"]

    krzysztof = _user_headers("krzysztof.oboj@demo.groupadmin.pl", PERFORMER_PASSWORD, "FC-001")
    draft = next(row for row in client.get("/users/workforce/engagements", headers=krzysztof).json() if row["position_title"] == "Obój I")
    assert draft["contract_id"] is None
