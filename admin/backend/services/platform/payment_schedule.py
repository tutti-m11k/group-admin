"""Generator kalendarza płatności organizacji (raty abonamentu platformy)."""

import calendar
import uuid
from datetime import date, datetime, time as day_time, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models import Organization
from models.workforce import OrganizationPaymentSchedule
from utils.payment_schedule import effective_status, utc_today

from .schemas import PaymentScheduleGenerate


MAX_INSTALLMENTS = 120
PERIOD_MONTHS = {"monthly": 1, "quarterly": 3, "semiannual": 6, "yearly": 12}


def _add_months(year: int, month: int, months: int) -> tuple[int, int]:
    index = month - 1 + months
    return year + index // 12, index % 12 + 1


def _due_date(year: int, month: int, day) -> date:
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, last_day if day == "last" else min(day, last_day))


def _period_label(frequency: str, due: date) -> str:
    if frequency == "monthly":
        return f"{due.month:02d}/{due.year}"
    if frequency == "quarterly":
        return f"Q{(due.month - 1) // 3 + 1} {due.year}"
    if frequency == "semiannual":
        return f"H{(due.month - 1) // 6 + 1} {due.year}"
    return str(due.year)


def due_dates(data: PaymentScheduleGenerate) -> list[date]:
    """Terminy kolejnych rat. Dzień 29-31 jest przycinany do końca krótszych miesięcy,
    ale nie „dryfuje” – po lutym rata znów wypada 31. dnia. Pierwsza rata nie wypada
    przed start_date (początek umowy): przy wcześniejszym dniu zaczynamy od kolejnego miesiąca."""
    step = PERIOD_MONTHS[data.frequency]
    day = data.day_of_month if data.day_of_month is not None else data.start_date.day
    start = data.start_date
    first_month_offset = 1 if _due_date(start.year, start.month, day) < start else 0
    result = []
    while True:
        year, month = _add_months(start.year, start.month, first_month_offset + step * len(result))
        due = _due_date(year, month, day)
        if data.end_date is not None and due > data.end_date:
            break
        result.append(due)
        if data.count is not None and len(result) >= data.count:
            break
        if len(result) > MAX_INSTALLMENTS:
            break
    if not result:
        raise HTTPException(status_code=422, detail="W podanym zakresie dat nie wypada żadna rata")
    if len(result) > MAX_INSTALLMENTS:
        raise HTTPException(status_code=422, detail=f"Harmonogram może mieć najwyżej {MAX_INSTALLMENTS} rat")
    return result


def _amount(data: PaymentScheduleGenerate, organization: Organization) -> float:
    if data.amount is not None:
        return round(data.amount, 2)
    if not organization.monthly_fee_pln:
        raise HTTPException(status_code=422, detail="Organizacja nie ma ustawionej opłaty miesięcznej – podaj kwotę raty")
    return round(organization.monthly_fee_pln * PERIOD_MONTHS[data.frequency], 2)


def _as_datetime(value: date) -> datetime:
    return datetime.combine(value, day_time.min, tzinfo=timezone.utc)


def _future_pending_query(db: Session, organization_id: int, today: date):
    return db.query(OrganizationPaymentSchedule).filter(
        OrganizationPaymentSchedule.organization_id == organization_id,
        OrganizationPaymentSchedule.status == "PENDING",
        OrganizationPaymentSchedule.due_date >= _as_datetime(today),
    )


def generate(db: Session, organization: Organization, data: PaymentScheduleGenerate) -> dict:
    """Buduje harmonogram; przy dry_run=False zapisuje raty (bez commita – robi to router)."""
    today = utc_today()
    amount = _amount(data, organization)
    currency = data.currency.upper()
    items = []
    for due in due_dates(data):
        period = _period_label(data.frequency, due)
        note = data.note_template.replace("{period}", period).strip() if data.note_template else ""
        items.append({"due_date": due, "amount": amount, "currency": currency, "note": note or None, "period": period, "in_past": due < today})

    replace_query = _future_pending_query(db, organization.id, today)
    replaced_count = replace_query.count() if data.replace_future_pending else 0
    result = {
        "dry_run": data.dry_run,
        "series_id": None,
        "count": len(items),
        "total": round(amount * len(items), 2),
        "currency": currency,
        "past_count": sum(1 for item in items if item["in_past"]),
        "replaced_count": replaced_count,
        "future_pending_count": replace_query.count(),
        "items": items,
    }
    if data.dry_run:
        return result

    if data.replace_future_pending:
        replace_query.delete(synchronize_session=False)
    series_id = str(uuid.uuid4())
    rows = [
        OrganizationPaymentSchedule(
            organization_id=organization.id,
            due_date=_as_datetime(item["due_date"]),
            amount=item["amount"],
            currency=currency,
            status="PENDING",
            note=item["note"],
            series_id=series_id,
        )
        for item in items
    ]
    db.add_all(rows)
    db.flush()
    for item, row in zip(items, rows):
        item["id"] = str(row.id)
    result["series_id"] = series_id
    return result


def delete_series(db: Session, organization_id: int, series_id: str) -> dict:
    rows = db.query(OrganizationPaymentSchedule).filter_by(organization_id=organization_id, series_id=series_id).all()
    if not rows:
        raise HTTPException(status_code=404, detail="Nie znaleziono serii płatności")
    # Raty po terminie (wyliczone OVERDUE) traktujemy jak zaległe – nie znikają z serią.
    today = utc_today()
    pending = [row for row in rows if effective_status(row.status, row.due_date, today) == "PENDING"]
    for row in pending:
        db.delete(row)
    return {"series_id": series_id, "deleted": len(pending), "kept": len(rows) - len(pending)}
