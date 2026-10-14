from datetime import date, timedelta

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models.workforce import DeviceToken, PerformerBillingProfile


client = TestClient(app)


def _admin_headers():
    response = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _user_headers():
    response = client.post(
        "/users/login",
        json={
            "email": "wilq.tester@gmail.com",
            "password": "Qwerty12345",
            "facility_code": "FC-001",
        },
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_complete_concert_staffing_flow():
    admin_headers = _admin_headers()
    user_headers = _user_headers()
    event_date = date.today() + timedelta(days=30)

    profile_response = client.put(
        "/users/workforce/profile",
        headers=user_headers,
        json={
            "first_name": "Anna",
            "last_name": "Skrzypaczka",
            "performer_type": "musician",
            "city": "Wrocław",
            "min_rate": 800,
            "currency": "PLN",
            "visibility": "public",
            "instruments": [
                {"name": "Skrzypce", "proficiency": "professional", "is_primary": True}
            ],
        },
    )
    assert profile_response.status_code == 200, profile_response.text
    profile = profile_response.json()

    billing_response = client.put(
        "/users/workforce/billing-profile",
        headers=user_headers,
        json={
            "settlement_type": "business",
            "legal_name": "Anna Skrzypaczka Music",
            "tax_id": "897-000-00-01",
            "billing_address": "ul. Muzyczna 1, 50-001 Wrocław",
            "iban": "PL61 1090 1014 0000 0712 1981 2874",
        },
    )
    assert billing_response.status_code == 200, billing_response.text
    assert billing_response.json()["tax_id"] == "8970000001"
    assert billing_response.json()["iban"] == "PL61109010140000071219812874"

    consents_response = client.put(
        "/users/workforce/consents",
        headers=user_headers,
        json={
            "terms_accepted": True,
            "terms_version": "mvp-1",
            "privacy_accepted": True,
            "privacy_version": "mvp-1",
            "marketing_consent": False,
        },
    )
    assert consents_response.status_code == 200, consents_response.text
    assert consents_response.json()["terms_accepted_at"] is not None

    db = SessionLocal()
    encrypted_billing = db.query(PerformerBillingProfile).filter_by(user_id=profile["user_id"]).one()
    assert encrypted_billing.legal_name_encrypted != "Anna Skrzypaczka Music"
    assert encrypted_billing.iban_encrypted != "PL61109010140000071219812874"
    db.close()

    available_from = f"{event_date.isoformat()}T08:00:00+00:00"
    available_to = f"{event_date.isoformat()}T23:00:00+00:00"
    availability = client.post(
        "/users/workforce/availability",
        headers=user_headers,
        json={"starts_at": available_from, "ends_at": available_to, "status": "available"},
    )
    assert availability.status_code == 201, availability.text

    organization_response = client.post(
        "/admin/workforce/organizations",
        headers=admin_headers,
        json={"name": "Filharmonia Testowa", "slug": "filharmonia-testowa", "status": "trial", "city": "Wrocław"},
    )
    assert organization_response.status_code == 201, organization_response.text
    organization = organization_response.json()

    event_response = client.post(
        "/admin/add-event",
        headers=admin_headers,
        json={
            "title": "Koncert symfoniczny testowy",
            "event_date": event_date.isoformat(),
            "start_time": "19:00",
            "location": "Sala koncertowa",
            "role": "concert",
        },
    )
    assert event_response.status_code == 200, event_response.text
    event = event_response.json()

    position_response = client.post(
        f"/admin/workforce/events/{event['id']}/positions",
        headers=admin_headers,
        json={
            "organization_id": organization["id"],
            "title": "Skrzypce tutti",
            "instrument": "Skrzypce",
            "quantity": 1,
            "fee": 1000,
            "currency": "PLN",
        },
    )
    assert position_response.status_code == 201, position_response.text
    position = position_response.json()

    search_response = client.get(
        "/admin/workforce/performers",
        headers=admin_headers,
        params={
            "instrument": "Skrzypce",
            "city": "Wrocław",
            "max_rate": 1200,
            "available_from": available_from,
            "available_to": available_to,
        },
    )
    assert search_response.status_code == 200, search_response.text
    assert any(row["id"] == profile["id"] for row in search_response.json())

    engagement_response = client.post(
        f"/admin/workforce/positions/{position['id']}/engagements",
        headers=admin_headers,
        json={"performer_id": profile["id"], "fee": 1000, "currency": "PLN", "message": "Zapraszamy do składu."},
    )
    assert engagement_response.status_code == 201, engagement_response.text
    engagement = engagement_response.json()

    duplicate = client.post(
        f"/admin/workforce/positions/{position['id']}/engagements",
        headers=admin_headers,
        json={"performer_id": profile["id"]},
    )
    assert duplicate.status_code == 409

    notifications = client.get("/users/workforce/notifications", headers=user_headers)
    assert notifications.status_code == 200
    assert any(row["kind"] == "engagement" for row in notifications.json())

    accepted = client.patch(
        f"/users/workforce/engagements/{engagement['id']}",
        headers=user_headers,
        json={"status": "accepted"},
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted"

    organizer_billing = client.get(
        f"/admin/workforce/engagements/{engagement['id']}/billing-profile",
        headers=admin_headers,
    )
    assert organizer_billing.status_code == 200, organizer_billing.text
    assert organizer_billing.json()["legal_name"] == "Anna Skrzypaczka Music"

    plan_response = client.post(
        f"/admin/workforce/events/{event['id']}/day-plan",
        headers=admin_headers,
        json={
            "organization_id": organization["id"],
            "title": "Próba orkiestry",
            "starts_at": f"{event_date.isoformat()}T16:00:00+00:00",
            "ends_at": f"{event_date.isoformat()}T18:00:00+00:00",
            "location": "Sala koncertowa",
        },
    )
    assert plan_response.status_code == 201, plan_response.text

    mobile_plan = client.get(
        f"/users/workforce/events/{event['id']}/day-plan",
        headers=user_headers,
    )
    assert mobile_plan.status_code == 200
    assert mobile_plan.json()[0]["title"] == "Próba orkiestry"

    contract_response = client.post(
        f"/admin/workforce/engagements/{engagement['id']}/contract",
        headers=admin_headers,
        json={},
    )
    assert contract_response.status_code == 200, contract_response.text
    contract = contract_response.json()
    assert len(contract["terms_hash"]) == 64

    sent = client.post(
        f"/admin/workforce/contracts/{contract['id']}/send",
        headers=admin_headers,
    )
    assert sent.status_code == 200
    assert sent.json()["status"] == "sent"

    accepted_contract = client.post(
        f"/users/workforce/contracts/{contract['id']}/accept",
        headers=user_headers,
        json={"accepted_by_name": "Anna Skrzypaczka", "confirmed": True},
    )
    assert accepted_contract.status_code == 200, accepted_contract.text
    assert accepted_contract.json()["status"] == "accepted"
    assert accepted_contract.json()["accepted_at"] is not None

    pdf = client.get(
        f"/users/workforce/contracts/{contract['id']}/download",
        headers=user_headers,
    )
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content.startswith(b"%PDF")

    calendar = client.get("/users/workforce/calendar.ics", headers=user_headers)
    assert calendar.status_code == 200
    assert calendar.headers["content-type"].startswith("text/calendar")
    assert "Koncert symfoniczny testowy" in calendar.text

    data_export = client.get("/users/workforce/data-export", headers=user_headers)
    assert data_export.status_code == 200, data_export.text
    assert data_export.headers["content-disposition"] == 'attachment; filename="group-admin-dane.json"'
    exported = data_export.json()
    assert exported["account"]["email"] == "wilq.tester@gmail.com"
    assert exported["profile"]["id"] == profile["id"]
    assert any(row["id"] == engagement["id"] for row in exported["engagements"])
    assert any(row["id"] == contract["id"] for row in exported["contracts"])
    assert exported["billing_profile"]["legal_name"] == "Anna Skrzypaczka Music"
    assert exported["consents"]["privacy_version"] == "mvp-1"
    assert "hashed_password" not in data_export.text
    assert '"token"' not in data_export.text

    audit = client.get(
        "/admin/workforce/audit",
        headers=admin_headers,
        params={"organization_id": organization["id"]},
    )
    assert audit.status_code == 200
    actions = {row["action"] for row in audit.json()}
    assert {"engagement.sent", "engagement.accepted", "contract.accepted"}.issubset(actions)

    all_audit = client.get("/admin/workforce/audit", headers=admin_headers)
    assert all_audit.status_code == 200
    assert "personal_data.exported" in {row["action"] for row in all_audit.json()}


def test_workforce_requires_authentication_and_valid_ranges():
    assert client.get("/admin/workforce/organizations").status_code in (401, 403)
    assert client.get("/users/workforce/notifications").status_code in (401, 403)

    user_headers = _user_headers()
    invalid = client.post(
        "/users/workforce/availability",
        headers=user_headers,
        json={
            "starts_at": "2030-01-01T12:00:00+00:00",
            "ends_at": "2030-01-01T10:00:00+00:00",
            "status": "available",
        },
    )
    assert invalid.status_code == 422

    consent_without_version = client.put(
        "/users/workforce/consents",
        headers=user_headers,
        json={"privacy_accepted": True},
    )
    assert consent_without_version.status_code == 422


def test_device_token_can_be_registered_and_deactivated():
    user_headers = _user_headers()
    token = "fcm-device-token-workforce-test"

    registered = client.put(
        "/users/workforce/device-token",
        headers=user_headers,
        json={"token": token, "platform": "android"},
    )
    assert registered.status_code == 200, registered.text
    assert registered.json() == {"registered": True}

    db = SessionLocal()
    row = db.query(DeviceToken).filter_by(token=token).one()
    assert row.active is True
    db.close()

    deactivated = client.delete(
        "/users/workforce/device-token",
        headers=user_headers,
        params={"token": token},
    )
    assert deactivated.status_code == 200, deactivated.text
    assert deactivated.json() == {"registered": False}

    db = SessionLocal()
    row = db.query(DeviceToken).filter_by(token=token).one()
    assert row.active is False
    db.close()
