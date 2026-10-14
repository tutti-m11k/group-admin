from __future__ import annotations
import calendar
from datetime import date, datetime, timezone
from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from config import DATABASE_URL
from models.facility import Facility, FacilityInstallment
from .schemas import GenerateScheduleRequest, InstallmentCreate, InstallmentUpdate

_IS_SQLITE = DATABASE_URL.startswith("sqlite")

STATUS_SEVERITY = {"green": 0, "yellow": 1, "red": 2, "paid": -1, "setup": -2}


def _facility_query(db: Session, organization_ids: list[int] | None = None):
    query = db.query(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    return query


def _add_months(d: date, months: int) -> date:
    month_index = d.month - 1 + months
    year = d.year + month_index // 12
    month = month_index % 12 + 1
    day = min(d.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def installment_status(due_date: date, paid: bool, today: date | None = None) -> str:
    if paid:
        return "paid"
    today = today or date.today()
    days_overdue = (today - due_date).days
    if days_overdue <= 0:
        return "green"
    if days_overdue <= 14:
        return "yellow"
    return "red"


def _facility_status(
    installments: list[FacilityInstallment],
    today: date,
    total_price: float | None = None,
) -> tuple[str, date | None]:
    """Return the actionable billing status and the earliest unpaid due date.

    A facility without a schedule is not paid. Likewise, a schedule whose paid
    installments do not cover the contract total still requires configuration.
    """
    unpaid = [i for i in installments if not i.paid]
    if not unpaid:
        paid_sum = sum(i.amount for i in installments if i.paid)
        contract_not_covered = total_price is not None and paid_sum < total_price - 0.01
        if not installments or contract_not_covered:
            return "setup", None
        return "paid", None
    statuses = [installment_status(i.due_date, i.paid, today) for i in unpaid]
    worst = max(statuses, key=lambda s: STATUS_SEVERITY[s])
    next_due = min(i.due_date for i in unpaid)
    return worst, next_due


def list_facilities_billing(db: Session, organization_ids: list[int] | None = None) -> list[dict]:
    today = date.today()
    facilities = _facility_query(db, organization_ids).all()
    result = []
    for f in facilities:
        installments = f.installments
        paid_sum = sum(i.amount for i in installments if i.paid)
        overdue_amount = sum(i.amount for i in installments if not i.paid and i.due_date < today)
        status, next_due = _facility_status(installments, today, f.total_price)
        remaining = (f.total_price - paid_sum) if f.total_price is not None else None
        result.append({
            "id": f.id,
            "code": f.code,
            "name": f.name,
            "city": f.city,
            "region": f.region,
            "funnel_status": f.funnel_status,
            "payment_plan": f.payment_plan,
            "total_price": f.total_price,
            "paid_sum": paid_sum,
            "overdue_amount": overdue_amount,
            "remaining": remaining,
            "next_due_date": next_due,
            "status": status,
        })
    return result


def _to_out(installment: FacilityInstallment) -> dict:
    return {
        "id": installment.id,
        "facility_id": installment.facility_id,
        "amount": installment.amount,
        "due_date": installment.due_date,
        "paid": installment.paid,
        "paid_at": installment.paid_at,
        "note": installment.note,
        "status": installment_status(installment.due_date, installment.paid),
    }


def list_installments(facility_id: int, db: Session, organization_ids: list[int] | None = None) -> list[dict]:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")
    return [_to_out(i) for i in facility.installments]


def generate_schedule(facility_id: int, data: GenerateScheduleRequest, db: Session, organization_ids: list[int] | None = None) -> list[dict]:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")
    if facility.total_price is None:
        raise HTTPException(status_code=400, detail="Ustaw najpierw kwotę całkowitą w danych placówki")
    if facility.installments:
        raise HTTPException(status_code=400, detail="Ta placówka ma już zdefiniowane raty — dodawaj je ręcznie albo usuń istniejące")

    count = data.installments_count if facility.payment_plan == "ratalny" else 1
    base_amount = round(facility.total_price / count, 2)
    remaining = facility.total_price
    for i in range(count):
        is_last = i == count - 1
        amount = round(remaining, 2) if is_last else base_amount
        remaining -= amount
        db.add(FacilityInstallment(
            facility_id=facility_id,
            amount=amount,
            due_date=_add_months(data.first_due_date, i),
        ))
    db.commit()
    db.refresh(facility)
    return [_to_out(i) for i in facility.installments]


def create_installment(facility_id: int, data: InstallmentCreate, db: Session, organization_ids: list[int] | None = None) -> dict:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Placówka nie istnieje")
    installment = FacilityInstallment(
        facility_id=facility_id,
        amount=data.amount,
        due_date=data.due_date,
        note=data.note,
    )
    db.add(installment)
    db.commit()
    db.refresh(installment)
    return _to_out(installment)


def _get_installment(installment_id: int, db: Session, organization_ids: list[int] | None = None) -> FacilityInstallment:
    query = db.query(FacilityInstallment).join(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    installment = query.filter(FacilityInstallment.id == installment_id).first()
    if not installment:
        raise HTTPException(status_code=404, detail="Rata nie istnieje")
    return installment


def update_installment(installment_id: int, data: InstallmentUpdate, db: Session, organization_ids: list[int] | None = None) -> dict:
    installment = _get_installment(installment_id, db, organization_ids)
    installment.amount = data.amount
    installment.due_date = data.due_date
    installment.note = data.note
    db.commit()
    db.refresh(installment)
    return _to_out(installment)


def set_installment_paid(installment_id: int, paid: bool, db: Session, organization_ids: list[int] | None = None) -> dict:
    installment = _get_installment(installment_id, db, organization_ids)
    installment.paid = paid
    installment.paid_at = datetime.now(timezone.utc) if paid else None
    db.commit()
    db.refresh(installment)
    return _to_out(installment)


def delete_installment(installment_id: int, db: Session, organization_ids: list[int] | None = None) -> None:
    installment = _get_installment(installment_id, db, organization_ids)
    db.delete(installment)
    db.commit()


def get_overview(db: Session, organization_ids: list[int] | None = None) -> dict:
    # Zaległości — po statusie policzonym z każdej placówki (worst-of-unpaid)
    breakdown = {"setup": 0, "green": 0, "yellow": 0, "red": 0, "paid": 0}
    for row in list_facilities_billing(db, organization_ids):
        breakdown[row["status"]] += 1

    # Przychody w czasie: oczekiwane wg miesiąca due_date, zebrane wg miesiąca paid_at
    if _IS_SQLITE:
        month_expr_due = func.strftime("%Y-%m", FacilityInstallment.due_date)
        month_expr_paid = func.strftime("%Y-%m", FacilityInstallment.paid_at)
    else:
        month_expr_due = func.to_char(FacilityInstallment.due_date, "YYYY-MM")
        month_expr_paid = func.to_char(FacilityInstallment.paid_at, "YYYY-MM")

    expected_query = (
        db.query(month_expr_due.label("month"), func.sum(FacilityInstallment.amount))
        .join(Facility)
    )
    if organization_ids is not None:
        expected_query = expected_query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    expected_rows = (
        expected_query
        .group_by("month")
        .all()
    )
    collected_query = (
        db.query(month_expr_paid.label("month"), func.sum(FacilityInstallment.amount))
        .join(Facility)
        .filter(FacilityInstallment.paid.is_(True))
    )
    if organization_ids is not None:
        collected_query = collected_query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    collected_rows = (
        collected_query
        .group_by("month")
        .all()
    )
    expected_map = {month: total for month, total in expected_rows if month}
    collected_map = {month: total for month, total in collected_rows if month}
    months = sorted(set(expected_map) | set(collected_map))
    revenue_over_time = [
        {"month": m, "expected": expected_map.get(m, 0.0), "collected": collected_map.get(m, 0.0)}
        for m in months
    ]

    # Lejek sprzedaży wg funnel_status
    funnel_rows = (
        _facility_query(db, organization_ids)
        .with_entities(Facility.funnel_status, func.count(Facility.id))
        .group_by(Facility.funnel_status)
        .all()
    )
    funnel_breakdown = [
        {"funnel_status": status or "brak", "count": count} for status, count in funnel_rows
    ]

    # Rozkład wg regionu
    region_rows = (
        _facility_query(db, organization_ids)
        .with_entities(Facility.region, func.count(Facility.id), func.coalesce(func.sum(Facility.total_price), 0.0))
        .group_by(Facility.region)
        .all()
    )
    region_breakdown = [
        {"region": region or "brak", "facility_count": count, "total_price": total}
        for region, count, total in region_rows
    ]

    return {
        "overdue_breakdown": breakdown,
        "revenue_over_time": revenue_over_time,
        "funnel_breakdown": funnel_breakdown,
        "region_breakdown": region_breakdown,
    }
