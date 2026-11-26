"""Składy i nuty demo dla koncertów sezonu (etap 2). Woła je `calendar_management.seed`.

Pierwszy nadchodzący koncert z wymaganiami dostaje składy w każdym statusie, dwa pierwsze
wymagania nutowe. Idempotentne: rusza tylko puste szkice i dopisuje brakujące nuty. Nie commituje.
"""

from datetime import date, datetime, timezone

from sqlalchemy import or_
from sqlalchemy.orm import Session

from models import Event
from models.institution import StaffMember, StaffRole
from models.lineups import LineupMember, LineupSection
from models.programs import EventSheetRequirement

GRAFIK_DEMO_SOURCE = "grafik_demo"

POSITION_ORDER = {"concertmaster": 0, "assistant_concertmaster": 1, "principal": 2}
# sekcja: (status składu, liczba osób w składzie)
SCENARIO = {
    "Skrzypce I": ("published", 8),
    "Wiolonczele": ("published", 4),
    "Fagoty": ("approved", 2),
    "Waltornie": ("draft", 0),
}
SHEET_EVENTS = 2


def section_staff(db: Session, section_id: int) -> list[StaffMember]:
    """Aktywni muzycy sekcji: concertmaster → … → tutti (stabilnie po id)."""
    rows = (
        db.query(StaffMember)
        .filter(StaffMember.section_id == section_id, StaffMember.status == "active")
        .order_by(StaffMember.id)
        .all()
    )
    return sorted(rows, key=lambda staff: POSITION_ORDER.get(staff.position_in_section or "", 9))


def _section_staff(db: Session, section_id: int) -> list[StaffMember]:
    return section_staff(db, section_id)


def _staff_with_role(db: Session, org_id: int, role: str, section_id: int | None = None):
    query = (
        db.query(StaffMember)
        .join(StaffRole, StaffRole.staff_id == StaffMember.id)
        .filter(StaffMember.organization_id == org_id, StaffRole.role == role)
    )
    if section_id is not None:
        query = query.filter(StaffMember.section_id == section_id)
    return query.order_by(StaffMember.id).first()


def _concerts(db: Session, season) -> list[Event]:
    return (
        db.query(Event)
        .join(LineupSection, LineupSection.event_id == Event.id)
        .filter(
            Event.season_id == season.id,
            Event.parent_event_id.is_(None),
            Event.status == "scheduled",
            Event.event_date >= date.today(),
            or_(Event.external_source.is_(None), Event.external_source != GRAFIK_DEMO_SOURCE),
        )
        .order_by(Event.event_date, Event.start_time, Event.id)
        .distinct()
        .limit(SHEET_EVENTS)
        .all()
    )


def _apply_scenario(db: Session, event: Event, inspector) -> int:
    now = datetime.now(timezone.utc)
    changed = 0
    for lineup in db.query(LineupSection).filter(LineupSection.event_id == event.id).all():
        status, filled = SCENARIO.get(lineup.section.name, ("draft", 0))
        if status == "draft":
            continue
        desired = _section_staff(db, lineup.section_id)[:filled]
        desired_ids = [staff.id for staff in desired]
        current_ids = [member.staff_id for member in sorted(lineup.members, key=lambda row: row.seat or 0)]
        needs_fill = current_ids != desired_ids
        needs_status = lineup.status != status
        if not needs_fill and not needs_status:
            continue
        leader = _staff_with_role(db, event.organization_id, "section_leader", lineup.section_id)
        if needs_fill:
            lineup.members.clear()
            db.flush()
            for seat, staff in enumerate(desired, start=1):
                db.add(LineupMember(lineup_section_id=lineup.id, staff_id=staff.id, seat=seat))
        lineup.status = status
        lineup.submitted_by_staff_id = leader.id if leader else lineup.submitted_by_staff_id
        lineup.submitted_at = lineup.submitted_at or now
        if status in ("approved", "published"):
            lineup.approved_by_staff_id = inspector.id if inspector else lineup.approved_by_staff_id
            lineup.approved_at = lineup.approved_at or now
        if status == "published":
            lineup.published_at = lineup.published_at or now
        changed += 1
    return changed


def _add_sheet(db: Session, event: Event) -> int:
    sections = {
        lineup.section_id
        for lineup in db.query(LineupSection).filter(LineupSection.event_id == event.id).all()
        if lineup.section.name in SCENARIO
    }
    existing = {
        (row.program_item_id, row.section_id)
        for row in db.query(EventSheetRequirement).filter(EventSheetRequirement.event_id == event.id).all()
    }
    added = 0
    for item in event.program_items:
        for section_id in sorted(sections):
            if (item.id, section_id) not in existing:
                db.add(EventSheetRequirement(
                    event_id=event.id, program_item_id=item.id, section_id=section_id, parts_count=1,
                ))
                added += 1
    return added


def seed_lineups_and_sheets(db: Session, season) -> dict:
    concerts = _concerts(db, season)
    inspector = _staff_with_role(db, season.organization_id, "inspector")
    lineups = _apply_scenario(db, concerts[0], inspector) if concerts else 0
    sheet = sum(_add_sheet(db, event) for event in concerts)
    db.flush()
    return {"lineup_event_ids": [event.id for event in concerts], "lineups_set": lineups, "sheet_added": sheet}
