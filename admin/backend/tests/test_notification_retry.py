from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import User
from models.workforce import Notification, NotificationDelivery
from services.workforce import notifications


client = TestClient(app)


def test_failed_push_is_scheduled_with_exponential_backoff(monkeypatch):
    monkeypatch.setattr(notifications, "BASE_RETRY_SECONDS", 10)
    monkeypatch.setattr(notifications, "MAX_PUSH_ATTEMPTS", 5)
    now = datetime.now(timezone.utc)
    delivery = NotificationDelivery(notification_id=1, attempt_count=3, status="queued")

    assert notifications._mark_retry(delivery, "chwilowy błąd", now) is True
    assert delivery.status == "retry"
    assert delivery.next_attempt_at == now + timedelta(seconds=40)
    assert delivery.error == "chwilowy błąd"


def test_failed_push_moves_to_dead_state_after_attempt_limit(monkeypatch):
    monkeypatch.setattr(notifications, "MAX_PUSH_ATTEMPTS", 3)
    now = datetime.now(timezone.utc)
    delivery = NotificationDelivery(notification_id=1, attempt_count=3, status="retry")

    assert notifications._mark_retry(delivery, "trwały błąd", now) is False
    assert delivery.status == "failed"
    assert delivery.next_attempt_at is None


def test_backoffice_can_monitor_and_requeue_failed_pushes():
    db = SessionLocal()
    user = db.query(User).first()
    notification = Notification(
        user_id=user.id,
        kind="test",
        title="Nieudany push testowy",
        body="Treść alertu operacyjnego",
    )
    db.add(notification)
    db.flush()
    delivery = NotificationDelivery(
        notification_id=notification.id,
        channel="push",
        status="failed",
        attempt_count=5,
        error="FCM unavailable",
        last_attempt_at=datetime.now(timezone.utc),
    )
    db.add(delivery)
    db.commit()
    delivery_id = delivery.id
    db.close()

    login = client.post(
        "/api/auth/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    assert login.status_code == 200, login.text
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    stats = client.get("/api/backoffice/dashboard/stats", headers=headers)
    assert stats.status_code == 200, stats.text
    assert stats.json()["failed_push_deliveries"] >= 1
    assert stats.json()["system_status"] == "DEGRADED"

    health = client.get("/api/backoffice/dashboard/health", headers=headers)
    assert health.status_code == 200, health.text
    push_health = next(item for item in health.json() if item["service"] == "push")
    assert push_health["status"] == "DEGRADED"
    assert push_health["failed"] >= 1

    failed = client.get(
        "/api/backoffice/notifications/deliveries",
        params={"status": "failed"},
        headers=headers,
    )
    assert failed.status_code == 200, failed.text
    assert any(item["id"] == delivery_id and item["error"] == "FCM unavailable" for item in failed.json())

    retried = client.post(
        f"/api/backoffice/notifications/deliveries/{delivery_id}/retry",
        headers=headers,
    )
    assert retried.status_code == 200, retried.text
    assert retried.json()["status"] == "queued"
    assert client.post(
        f"/api/backoffice/notifications/deliveries/{delivery_id}/retry",
        headers=headers,
    ).status_code == 409

    db = SessionLocal()
    refreshed = db.query(NotificationDelivery).filter_by(id=delivery_id).one()
    assert refreshed.attempt_count == 0
    assert refreshed.error is None
    db.close()
