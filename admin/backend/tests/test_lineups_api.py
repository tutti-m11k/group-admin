"""Zaślepka kontraktu K3: wydarzenia z kalendarza, puste składy."""

from datetime import datetime

from database import SessionLocal
from models import Event
from models.workforce import Organization
from scripts.seed_demo_filharmonia import ORG_SLUG, seed_demo_filharmonia
from services.lineups.api import event_lineup, events_in_range, published_staff_ids
from zoneinfo import ZoneInfo


def test_events_in_range_uses_warsaw_and_lineups_are_empty():
    seed_demo_filharmonia()
    db = SessionLocal()
    try:
        org_id = db.query(Organization.id).filter(Organization.slug == ORG_SLUG).scalar()
        event = Event(
            title="Próba zakresowa",
            event_date=datetime(2060, 3, 1).date(),
            start_time=datetime(2060, 3, 1, 10, 0).time(),
            end_time=datetime(2060, 3, 1, 13, 0).time(),
            role="rehearsal",
            event_type="tutti_rehearsal",
            organization_id=org_id,
            status="scheduled",
            venue_name="Sala prób",
        )
        db.add(event)
        db.commit()
        warsaw = ZoneInfo("Europe/Warsaw")
        rows = events_in_range(
            db, org_id, datetime(2060, 3, 1, 0, 0, tzinfo=warsaw), datetime(2060, 3, 1, 23, 0, tzinfo=warsaw)
        )
        match = next(row for row in rows if row["title"] == "Próba zakresowa")
        assert match["event_type"] == "tutti_rehearsal" and match["venue"] == "Sala prób"
        assert match["starts_at"].endswith("+01:00")
        assert event_lineup(db, event.id) == {}
        assert published_staff_ids(db, event.id) == []
        assert events_in_range(
            db, org_id, datetime(2060, 3, 2, tzinfo=warsaw), datetime(2060, 3, 3, tzinfo=warsaw)
        ) == []
    finally:
        db.close()
