"""Wspólne reguły terminów płatności (harmonogram platformy, docelowo też billing placówek)."""

from datetime import date, datetime, timezone


def utc_today() -> date:
    return datetime.now(timezone.utc).date()


def as_date(value: date | datetime) -> date:
    return value.date() if isinstance(value, datetime) else value


def days_overdue(due_date: date | datetime, today: date | None = None) -> int:
    """Liczba dni po terminie; 0, gdy termin jeszcze nie minął (dzień terminu też jest w czasie)."""
    return max(((today or utc_today()) - as_date(due_date)).days, 0)


def effective_status(status: str, due_date: date | datetime, today: date | None = None) -> str:
    """PENDING po terminie jest prezentowane jako OVERDUE; PAID i ręczne OVERDUE bez zmian."""
    if status == "PENDING" and days_overdue(due_date, today) > 0:
        return "OVERDUE"
    return status
