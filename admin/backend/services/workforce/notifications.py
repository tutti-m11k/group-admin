import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.workforce import DeviceToken, Notification, NotificationDelivery


MAX_PUSH_ATTEMPTS = max(1, int(os.getenv("PUSH_MAX_ATTEMPTS", "5")))
BASE_RETRY_SECONDS = max(5, int(os.getenv("PUSH_RETRY_BASE_SECONDS", "30")))


def _retry_delay_seconds(attempt_count: int) -> int:
    return min(BASE_RETRY_SECONDS * (2 ** max(0, attempt_count - 1)), 6 * 60 * 60)


def _mark_retry(delivery: NotificationDelivery, error: str, now: datetime) -> bool:
    delivery.error = error[:2000]
    if delivery.attempt_count >= MAX_PUSH_ATTEMPTS:
        delivery.status = "failed"
        delivery.next_attempt_at = None
        return False
    delivery.status = "retry"
    delivery.next_attempt_at = now + timedelta(seconds=_retry_delay_seconds(delivery.attempt_count))
    return True


def dispatch_queued_pushes(db: Session, limit: int = 100) -> dict:
    """Send queued pushes when Firebase credentials are configured.

    The database outbox is always authoritative. Missing credentials leave
    deliveries queued instead of losing a notification.
    """
    credentials_path = os.getenv("FIREBASE_CREDENTIALS_PATH")
    if not credentials_path:
        return {"sent": 0, "failed": 0, "queued": _queued_count(db), "configured": False}

    try:
        import firebase_admin
        from firebase_admin import credentials, messaging

        if not firebase_admin._apps:
            firebase_admin.initialize_app(credentials.Certificate(credentials_path))
    except Exception as exc:
        return {"sent": 0, "failed": 0, "queued": _queued_count(db), "configured": False, "error": str(exc)}

    now = datetime.now(timezone.utc)
    rows = (
        db.query(NotificationDelivery)
        .filter(
            NotificationDelivery.channel == "push",
            NotificationDelivery.status.in_(["queued", "retry"]),
            NotificationDelivery.attempt_count < MAX_PUSH_ATTEMPTS,
            or_(NotificationDelivery.next_attempt_at.is_(None), NotificationDelivery.next_attempt_at <= now),
        )
        .order_by(NotificationDelivery.id.asc())
        .limit(max(1, min(limit, 500)))
        .all()
    )
    sent = 0
    failed = 0
    retried = 0
    for delivery in rows:
        notification = db.query(Notification).filter(Notification.id == delivery.notification_id).first()
        tokens = (
            db.query(DeviceToken)
            .filter(DeviceToken.user_id == notification.user_id, DeviceToken.active.is_(True))
            .all()
            if notification
            else []
        )
        if not notification or not tokens:
            delivery.status = "skipped"
            delivery.error = "Brak aktywnego tokenu urządzenia"
            delivery.last_attempt_at = now
            delivery.next_attempt_at = None
            failed += 1
            continue
        delivery.attempt_count += 1
        delivery.last_attempt_at = now
        try:
            message = messaging.MulticastMessage(
                notification=messaging.Notification(title=notification.title, body=notification.body),
                data={"link": notification.link or "", "kind": notification.kind},
                tokens=[row.token for row in tokens],
            )
            response = messaging.send_each_for_multicast(message)
            if response.success_count:
                delivery.status = "sent"
                delivery.error = None if not response.failure_count else f"FCM odrzucił {response.failure_count} tokenów"
                delivery.sent_at = now
                delivery.next_attempt_at = None
                sent += response.success_count
                failed += response.failure_count
            else:
                if _mark_retry(delivery, "FCM odrzucił wszystkie tokeny", now):
                    retried += 1
                else:
                    failed += 1
        except Exception as exc:
            if _mark_retry(delivery, str(exc), now):
                retried += 1
            else:
                failed += 1
    db.commit()
    return {"sent": sent, "failed": failed, "retried": retried, "queued": _queued_count(db), "configured": True}


def _queued_count(db: Session) -> int:
    return db.query(NotificationDelivery).filter(NotificationDelivery.status.in_(["queued", "retry"])).count()
