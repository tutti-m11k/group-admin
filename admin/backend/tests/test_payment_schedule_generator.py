import uuid

import pytest
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, WorkforceAuditLog
from models.workforce import OrganizationPaymentSchedule
from utils.security import hash_admin_password


client = TestClient(app)


def _headers(email="wilq.tester@gmail.com", password="Qwerty12345"):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def headers():
    return _headers()


@pytest.fixture
def tenant_id(headers):
    suffix = uuid.uuid4().hex[:8]
    created = client.post(
        "/api/backoffice/tenants",
        headers=headers,
        json={"name": f"Orkiestra {suffix}", "domain": f"orkiestra-{suffix}.example", "infra_name": f"orkiestra-{suffix}"},
    )
    assert created.status_code == 201, created.text
    tenant = created.json()["id"]
    updated = client.patch(f"/api/backoffice/tenants/{tenant}", headers=headers, json={"monthly_fee_pln": 499})
    assert updated.status_code == 200, updated.text
    return tenant


def _generate(tenant_id, headers, **body):
    return client.post(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/generate", headers=headers, json=body)


def _schedule(tenant_id, headers):
    response = client.get(f"/api/backoffice/tenants/{tenant_id}/payment-schedule", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_monthly_schedule_uses_monthly_fee_and_saves_series(tenant_id, headers):
    response = _generate(tenant_id, headers, start_date="2030-01-15", frequency="monthly", count=3)
    assert response.status_code == 201, response.text
    result = response.json()
    assert result["series_id"]
    assert result["count"] == 3
    assert result["total"] == 1497
    assert [item["due_date"] for item in result["items"]] == ["2030-01-15", "2030-02-15", "2030-03-15"]
    assert [item["note"] for item in result["items"]] == ["Abonament 01/2030", "Abonament 02/2030", "Abonament 03/2030"]

    rows = _schedule(tenant_id, headers)
    assert len(rows) == 3
    assert {row["series_id"] for row in rows} == {result["series_id"]}
    assert {row["status"] for row in rows} == {"PENDING"}
    assert {row["amount"] for row in rows} == {499}


def test_quarterly_schedule_with_end_date_and_period_labels(tenant_id, headers):
    response = _generate(tenant_id, headers, start_date="2030-11-30", frequency="quarterly", end_date="2031-06-30", dry_run=True)
    assert response.status_code == 200, response.text
    result = response.json()
    assert [item["due_date"] for item in result["items"]] == ["2030-11-30", "2031-02-28", "2031-05-30"]
    assert [item["period"] for item in result["items"]] == ["Q4 2030", "Q1 2031", "Q2 2031"]
    assert {item["amount"] for item in result["items"]} == {1497}
    assert result["total"] == 4491


def test_period_labels_for_semiannual_and_yearly(tenant_id, headers):
    semiannual = _generate(tenant_id, headers, start_date="2030-03-10", frequency="semiannual", count=2, amount=3000, dry_run=True).json()
    assert [item["period"] for item in semiannual["items"]] == ["H1 2030", "H2 2030"]
    yearly = _generate(tenant_id, headers, start_date="2030-03-10", frequency="yearly", count=2, note_template="Licencja {period}", dry_run=True).json()
    assert [item["note"] for item in yearly["items"]] == ["Licencja 2030", "Licencja 2031"]
    assert {item["amount"] for item in yearly["items"]} == {5988}


def test_day_31_is_clamped_to_month_end_without_drift(tenant_id, headers):
    result = _generate(tenant_id, headers, start_date="2030-01-31", frequency="monthly", count=4, dry_run=True).json()
    assert [item["due_date"] for item in result["items"]] == ["2030-01-31", "2030-02-28", "2030-03-31", "2030-04-30"]
    leap = _generate(tenant_id, headers, start_date="2032-01-31", frequency="monthly", count=2, dry_run=True).json()
    assert leap["items"][1]["due_date"] == "2032-02-29"
    last = _generate(tenant_id, headers, start_date="2030-02-01", frequency="monthly", count=2, day_of_month="last", dry_run=True).json()
    assert [item["due_date"] for item in last["items"]] == ["2030-02-28", "2030-03-31"]


def test_explicit_day_never_puts_first_installment_before_start_date(tenant_id, headers):
    later_day = _generate(tenant_id, headers, start_date="2030-02-05", frequency="monthly", count=2, day_of_month=10, dry_run=True).json()
    assert [item["due_date"] for item in later_day["items"]] == ["2030-02-10", "2030-03-10"]
    earlier_day = _generate(tenant_id, headers, start_date="2030-02-20", frequency="monthly", count=2, day_of_month=10, dry_run=True).json()
    assert [item["due_date"] for item in earlier_day["items"]] == ["2030-03-10", "2030-04-10"]
    same_day = _generate(tenant_id, headers, start_date="2030-02-10", frequency="quarterly", count=2, day_of_month=10, dry_run=True).json()
    assert [item["due_date"] for item in same_day["items"]] == ["2030-02-10", "2030-05-10"]
    with_end = _generate(tenant_id, headers, start_date="2030-02-20", frequency="monthly", end_date="2030-03-09", day_of_month=10, dry_run=True)
    assert with_end.status_code == 422


def test_dry_run_does_not_persist_and_flags_past_entries(tenant_id, headers):
    response = _generate(tenant_id, headers, start_date="2020-01-10", frequency="monthly", count=2, dry_run=True)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["dry_run"] is True
    assert result["series_id"] is None
    assert result["past_count"] == 2
    assert all(item["in_past"] for item in result["items"])
    assert _schedule(tenant_id, headers) == []


def test_replace_future_pending_keeps_paid_overdue_and_past_entries(tenant_id, headers):
    base = f"/api/backoffice/tenants/{tenant_id}/payment-schedule"
    ids = {}
    for key, due_date in (("future_pending", "2031-01-10"), ("future_paid", "2031-02-10"), ("future_overdue", "2031-03-10"), ("past_pending", "2020-01-10")):
        created = client.post(base, headers=headers, json={"due_date": due_date, "amount": 100})
        assert created.status_code == 201, created.text
        ids[key] = created.json()["id"]
    assert client.patch(f"{base}/{ids['future_paid']}", headers=headers, json={"status": "PAID"}).status_code == 200
    assert client.patch(f"{base}/{ids['future_overdue']}", headers=headers, json={"status": "OVERDUE"}).status_code == 200

    preview = _generate(tenant_id, headers, start_date="2031-01-01", frequency="monthly", count=2, replace_future_pending=True, dry_run=True).json()
    assert preview["replaced_count"] == 1
    assert len(_schedule(tenant_id, headers)) == 4

    response = _generate(tenant_id, headers, start_date="2031-01-01", frequency="monthly", count=2, replace_future_pending=True)
    assert response.status_code == 201, response.text
    assert response.json()["replaced_count"] == 1
    remaining = {row["id"] for row in _schedule(tenant_id, headers) if not row["series_id"]}
    assert remaining == {ids["future_paid"], ids["future_overdue"], ids["past_pending"]}


def test_without_replace_existing_pending_stay(tenant_id, headers):
    client.post(f"/api/backoffice/tenants/{tenant_id}/payment-schedule", headers=headers, json={"due_date": "2031-01-10", "amount": 100})
    response = _generate(tenant_id, headers, start_date="2031-01-01", frequency="monthly", count=2)
    assert response.status_code == 201, response.text
    assert response.json()["replaced_count"] == 0
    assert len(_schedule(tenant_id, headers)) == 3


def test_limits_and_validation(tenant_id, headers):
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", count=120, dry_run=True).status_code == 200
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", count=121, dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", end_date="2045-01-01", dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", count=2, end_date="2030-06-01", dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-06-01", frequency="monthly", end_date="2030-01-01", dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-31", frequency="monthly", end_date="2030-01-20", dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="monthly", count=2, day_of_month=29, dry_run=True).status_code == 422
    assert _generate(tenant_id, headers, start_date="2030-01-01", frequency="weekly", count=2, dry_run=True).status_code == 422


def test_missing_monthly_fee_requires_explicit_amount(headers):
    suffix = uuid.uuid4().hex[:8]
    tenant = client.post(
        "/api/backoffice/tenants",
        headers=headers,
        json={"name": f"Chór {suffix}", "domain": f"chor-{suffix}.example", "infra_name": f"chor-{suffix}"},
    ).json()["id"]
    assert _generate(tenant, headers, start_date="2030-01-01", frequency="monthly", count=2, dry_run=True).status_code == 422
    explicit = _generate(tenant, headers, start_date="2030-01-01", frequency="monthly", count=2, amount=250.5, dry_run=True)
    assert explicit.status_code == 200, explicit.text
    assert explicit.json()["total"] == 501


def test_delete_series_removes_only_pending_and_is_audited(tenant_id, headers):
    result = _generate(tenant_id, headers, start_date="2030-01-15", frequency="monthly", count=3).json()
    series_id = result["series_id"]
    paid_id = result["items"][0]["id"]
    assert client.patch(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/{paid_id}", headers=headers, json={"status": "PAID"}).status_code == 200

    deleted = client.delete(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/series/{series_id}", headers=headers)
    assert deleted.status_code == 200, deleted.text
    assert deleted.json() == {"series_id": series_id, "deleted": 2, "kept": 1}
    assert [row["id"] for row in _schedule(tenant_id, headers)] == [paid_id]
    assert client.delete(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/series/{uuid.uuid4()}", headers=headers).status_code == 404

    db = SessionLocal()
    try:
        actions = {row.action for row in db.query(WorkforceAuditLog).filter_by(organization_id=int(tenant_id)).all()}
    finally:
        db.close()
    assert {"organization.payment_schedule_generated", "organization.payment_series_deleted"} <= actions


def test_series_from_other_tenant_is_not_deleted(tenant_id, headers):
    series_id = _generate(tenant_id, headers, start_date="2030-01-15", frequency="monthly", count=2).json()["series_id"]
    suffix = uuid.uuid4().hex[:8]
    other = client.post(
        "/api/backoffice/tenants",
        headers=headers,
        json={"name": f"Inna {suffix}", "domain": f"inna-{suffix}.example", "infra_name": f"inna-{suffix}"},
    ).json()["id"]
    assert client.delete(f"/api/backoffice/tenants/{other}/payment-schedule/series/{series_id}", headers=headers).status_code == 404
    assert len(_schedule(tenant_id, headers)) == 2


def test_support_agent_cannot_generate_or_delete_series(tenant_id, headers):
    email = f"support-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    try:
        db.add(Admin(email=email, name="Support", role="support_agent", hashed_password=hash_admin_password("Qwerty12345")))
        db.commit()
    finally:
        db.close()
    support = _headers(email)
    assert _generate(tenant_id, support, start_date="2030-01-15", frequency="monthly", count=2, dry_run=True).status_code == 403
    series_id = _generate(tenant_id, headers, start_date="2030-01-15", frequency="monthly", count=2).json()["series_id"]
    assert client.delete(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/series/{series_id}", headers=support).status_code == 403

    db = SessionLocal()
    try:
        assert db.query(OrganizationPaymentSchedule).filter_by(series_id=series_id).count() == 2
    finally:
        db.close()


def test_finance_role_can_generate(tenant_id):
    email = f"finance-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    try:
        db.add(Admin(email=email, name="Finanse", role="finance", hashed_password=hash_admin_password("Qwerty12345")))
        db.commit()
    finally:
        db.close()
    response = _generate(tenant_id, _headers(email), start_date="2030-01-15", frequency="monthly", count=1)
    assert response.status_code == 201, response.text


def test_paid_at_is_set_and_cleared_with_status(tenant_id, headers):
    base = f"/api/backoffice/tenants/{tenant_id}/payment-schedule"
    entry = client.post(base, headers=headers, json={"due_date": "2031-01-10", "amount": 100}).json()
    assert entry["paid_at"] is None
    paid = client.patch(f"{base}/{entry['id']}", headers=headers, json={"status": "PAID"}).json()
    assert paid["paid_at"]
    again = client.patch(f"{base}/{entry['id']}", headers=headers, json={"status": "PAID", "note": "przelew"}).json()
    assert again["paid_at"] == paid["paid_at"]
    reverted = client.patch(f"{base}/{entry['id']}", headers=headers, json={"status": "PENDING"}).json()
    assert reverted["status"] == "PENDING"
    assert reverted["paid_at"] is None


def test_overdue_is_computed_on_read_and_manual_overdue_is_kept(tenant_id, headers):
    base = f"/api/backoffice/tenants/{tenant_id}/payment-schedule"
    past = client.post(base, headers=headers, json={"due_date": "2020-01-10", "amount": 100}).json()
    assert past["status"] == "OVERDUE"
    assert past["days_overdue"] > 0
    future = client.post(base, headers=headers, json={"due_date": "2031-01-10", "amount": 100}).json()
    assert future["status"] == "PENDING"
    assert future["days_overdue"] == 0
    manual = client.patch(f"{base}/{future['id']}", headers=headers, json={"status": "OVERDUE"}).json()
    assert manual["status"] == "OVERDUE"
    paid = client.patch(f"{base}/{past['id']}", headers=headers, json={"status": "PAID"}).json()
    assert paid["status"] == "PAID"
    assert paid["days_overdue"] == 0

    db = SessionLocal()
    try:
        assert db.query(OrganizationPaymentSchedule).filter_by(id=int(future["id"])).one().status == "OVERDUE"
    finally:
        db.close()


def test_delete_series_keeps_past_due_pending_entries(tenant_id, headers):
    result = _generate(tenant_id, headers, start_date="2020-01-15", end_date="2031-12-31", frequency="yearly").json()
    deleted = client.delete(f"/api/backoffice/tenants/{tenant_id}/payment-schedule/series/{result['series_id']}", headers=headers).json()
    remaining = _schedule(tenant_id, headers)
    assert deleted["kept"] == len(remaining)
    assert remaining and {row["status"] for row in remaining} == {"OVERDUE"}
    assert deleted["deleted"] + deleted["kept"] == result["count"]
