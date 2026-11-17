"""Kontrakt K2: kto jest nieobecny w danym terminie.

ZAŚLEPKA do śr 26.11.2026: zawsze zwraca pusty zbiór. Sygnatura jest docelowa,
więc moduł składów może jej używać już teraz. Rodzaj nieobecności nigdy nie
wychodzi poza moduł kadr; ta funkcja zwraca wyłącznie identyfikatory.
"""

from datetime import datetime

from sqlalchemy.orm import Session


def absent_staff_ids(
    db: Session,
    org_id: int,
    start: datetime,
    end: datetime,
    section_id: int | None = None,
) -> set[int]:
    """`staff_id` pracowników z nieobecnością nachodzącą na przedział [start, end)."""
    return set()
