"""Kontrakt K4: powiadomienie (centrum powiadomień + push) dla grupy odbiorców.

Odbiorcy (`audience`), dokładnie jeden klucz:
- `{"staff_ids": [...]}`: wybrani pracownicy z kartoteki,
- `{"user_ids": [...]}`: konta aplikacji (muszą należeć do instytucji),
- `{"section_id": n}`: wszyscy obecni pracownicy sekcji,
- `{"event_id": n}`: opublikowany skład wydarzenia. Czeka na K3 (składy Mikołaja);
  do tego czasu zwraca pustą listę i loguje ostrzeżenie,
- `{"all": True}`: wszyscy obecni pracownicy instytucji.

Pracownicy bez aktywnego konta w aplikacji są pomijani. Funkcja nie robi commita:
wywołujący zapisuje powiadomienia razem ze swoją zmianą.
"""

from sqlalchemy.orm import Session

from models.institution import StaffMember
from models.workforce import Notification, NotificationDelivery
from services.institution.api import CURRENT_STATUSES, user_ids_for_staff
from utils.logger import logger

AUDIENCE_KEYS = ("staff_ids", "user_ids", "section_id", "event_id", "all")


def resolve_user_ids(db: Session, org_id: int, audience: dict) -> list[int]:
    keys = [key for key in AUDIENCE_KEYS if audience.get(key) not in (None, False, [])]
    if len(keys) != 1:
        raise ValueError(f"audience musi mieć dokładnie jeden z kluczy {AUDIENCE_KEYS}, dostałem {sorted(audience)}")
    key = keys[0]
    if key == "staff_ids":
        mapping = user_ids_for_staff(db, org_id, audience["staff_ids"])
        return sorted(set(mapping.values()))
    if key == "user_ids":
        rows = (
            db.query(StaffMember.user_id)
            .filter(
                StaffMember.organization_id == org_id,
                StaffMember.user_id.in_(list(set(audience["user_ids"]))),
                StaffMember.status.in_(CURRENT_STATUSES),
            )
            .all()
        )
        return sorted({user_id for (user_id,) in rows})
    if key == "event_id":
        logger.warning("notify: odbiorcy event_id czekają na kontrakt K3, powiadomienie pominięte")
        return []
    query = db.query(StaffMember.user_id).filter(
        StaffMember.organization_id == org_id,
        StaffMember.user_id.isnot(None),
        StaffMember.status.in_(CURRENT_STATUSES),
    )
    if key == "section_id":
        query = query.filter(StaffMember.section_id == audience["section_id"])
    return sorted({user_id for (user_id,) in query.all()})


def notify(
    db: Session,
    org_id: int,
    audience: dict,
    kind: str,
    title: str,
    body: str,
    link: str | None = None,
) -> list[Notification]:
    """Tworzy powiadomienie i kolejkuje push dla każdego odbiorcy. Zwraca utworzone rekordy."""
    created = []
    for user_id in resolve_user_ids(db, org_id, audience):
        notification = Notification(user_id=user_id, kind=kind, title=title[:200], body=body, link=link)
        db.add(notification)
        db.flush()
        db.add(NotificationDelivery(notification_id=notification.id, channel="push", status="queued"))
        created.append(notification)
    if created:
        # Sesje w projekcie mają autoflush=False; bez tego ostatni wpis outboxa nie byłby widoczny w zapytaniach.
        db.flush()
    return created
