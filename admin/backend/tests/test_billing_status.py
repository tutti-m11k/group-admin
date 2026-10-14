from datetime import date

from main import app as _app  # Import initializes the isolated test schema.
from models.facility import FacilityInstallment
from services.billing.logic import _facility_status


def installment(amount: float, *, paid: bool, due_date: date | None = None) -> FacilityInstallment:
    return FacilityInstallment(
        amount=amount,
        paid=paid,
        due_date=due_date or date(2026, 9, 27),
    )


def test_facility_without_schedule_requires_configuration():
    status, next_due = _facility_status([], date(2026, 9, 27), total_price=2321)

    assert status == "setup"
    assert next_due is None


def test_paid_installments_that_do_not_cover_contract_require_configuration():
    rows = [installment(500, paid=True)]

    status, next_due = _facility_status(rows, date(2026, 9, 27), total_price=1000)

    assert status == "setup"
    assert next_due is None


def test_fully_paid_schedule_is_paid():
    rows = [installment(500, paid=True), installment(500, paid=True)]

    status, next_due = _facility_status(rows, date(2026, 9, 27), total_price=1000)

    assert status == "paid"
    assert next_due is None


def test_unpaid_installment_keeps_overdue_status_and_next_due_date():
    rows = [installment(1000, paid=False, due_date=date(2026, 9, 1))]

    status, next_due = _facility_status(rows, date(2026, 9, 27), total_price=1000)

    assert status == "red"
    assert next_due == date(2026, 9, 1)
