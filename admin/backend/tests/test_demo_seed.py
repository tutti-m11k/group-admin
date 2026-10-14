import os
from datetime import date, timedelta

from database import SessionLocal
from models import Admin, Event, User
from models.workforce import Contract, DayPlanItem, Engagement, Organization, PerformerProfile
from utils.db_maintenance import _ensure_demo_mvp


def test_demo_seed_is_idempotent_and_complete(monkeypatch):
    monkeypatch.setenv("SUPER_ADMIN_LOGIN", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_USER_EMAIL", "wilq.tester@gmail.com")

    _ensure_demo_mvp()
    _ensure_demo_mvp()

    db = SessionLocal()
    try:
        organization = db.query(Organization).filter_by(slug="demo-filharmonia").one()
        user = db.query(User).filter_by(email="wilq.tester@gmail.com").one()
        profile = db.query(PerformerProfile).filter_by(user_id=user.id).one()
        event = db.query(Event).filter_by(title="Koncert symfoniczny — demo", event_date=date.today() + timedelta(days=14)).one()
        engagement = db.query(Engagement).filter_by(performer_id=profile.id).join(Engagement.position).filter_by(event_id=event.id).one()

        assert event.organization_id == organization.id
        assert engagement.status == "accepted"
        assert db.query(DayPlanItem).filter_by(event_id=event.id).count() == 3
        assert db.query(Contract).filter_by(engagement_id=engagement.id).count() == 1
    finally:
        db.close()


def test_demo_seed_does_not_duplicate_concert_on_next_day(monkeypatch):
    monkeypatch.setenv("SUPER_ADMIN_LOGIN", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_USER_EMAIL", "wilq.tester@gmail.com")
    _ensure_demo_mvp()

    db = SessionLocal()
    try:
        event = db.query(Event).filter_by(title="Koncert symfoniczny — demo").one()
        original_date = event.event_date
        # Symulujemy start backendu kolejnego dnia: "dziś + 14" wskazuje już inną datę.
        event.event_date = original_date - timedelta(days=1)
        db.commit()

        _ensure_demo_mvp()

        assert db.query(Event).filter_by(title="Koncert symfoniczny — demo").count() == 1
        event.event_date = original_date
        db.commit()
    finally:
        db.close()
