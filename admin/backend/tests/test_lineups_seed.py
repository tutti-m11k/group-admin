"""Seed sezonu demo: szkice składów z importu, składy w każdym statusie i nuty (etap 2)."""

from database import SessionLocal
from models import Event
from models.lineups import LineupSection
from models.programs import EventProgramItem, EventSectionRequirement, EventSheetRequirement
from models.workforce import Organization
from scripts.seed_demo_filharmonia import ORG_SLUG, seed_demo_filharmonia
from services.calendar_management.seed import seed_events_and_lineups


def test_seed_sets_lineups_and_sheet_and_is_idempotent():
    seed_demo_filharmonia()
    db = SessionLocal()
    try:
        org = db.query(Organization).filter(Organization.slug == ORG_SLUG).one()
        first = seed_events_and_lineups(db, org)
        assert len(first["lineup_event_ids"]) == 2
        concert_id = first["lineup_event_ids"][0]

        required = db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == concert_id).count()
        lineups = db.query(LineupSection).filter(LineupSection.event_id == concert_id).all()
        assert len(lineups) == required
        statuses = {row.section.name: (row.status, len(row.members)) for row in lineups}
        assert statuses["Skrzypce I"] == ("submitted", 8)
        assert statuses["Wiolonczele"] == ("published", 4)
        assert statuses["Fagoty"] == ("approved", 2)
        assert statuses["Waltornie"] == ("draft", 0)
        assert statuses["Altówki"] == ("draft", 0)

        items = {row.id for row in db.query(EventProgramItem).filter(EventProgramItem.event_id == concert_id)}
        sheet = db.query(EventSheetRequirement).filter(EventSheetRequirement.event_id == concert_id).count()
        assert sheet == len(items) * 4

        second = seed_events_and_lineups(db, org)
        assert (second["lineups_set"], second["sheet_added"]) == (0, 0)
        db.expire_all()
        assert {row.id for row in db.query(EventProgramItem).filter(EventProgramItem.event_id == concert_id)} == items
        assert db.query(EventSheetRequirement).filter(EventSheetRequirement.event_id == concert_id).count() == sheet
        other = db.get(Event, first["lineup_event_ids"][1])
        assert all(row.status == "draft" for row in db.query(LineupSection).filter(LineupSection.event_id == other.id))
    finally:
        db.close()
