"""Składy sekcji: statusy, uprawnienia i powiadomienia (MVP-16–18).

draft → submitted → approved → published; zwrot do poprawy z notatką wraca do draft
z submitted albo approved. Zmiana osób w opublikowanym składzie cofa go do draft,
żeby przeszedł ponownie przez zgłoszenie i publikację.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload

from models import Event, Season
from models.institution import StaffMember, StaffRole
from models.lineups import LineupMember, LineupSection
from models.programs import EventSectionRequirement
from services.absences.api import absent_staff_ids
from services.institution.api import (
    CURRENT_STATUSES,
    is_org_admin,
    list_sections,
    staff_for_admin,
    staff_roles,
)
from services.notify.api import notify

WARSAW = ZoneInfo("Europe/Warsaw")
REVIEWERS = {"inspector", "director"}
EDITORS = REVIEWERS
VIEWERS = REVIEWERS | {"artistic_director", "hr", "librarian", "section_leader"}
# Bez godziny końca przyjmujemy typową długość wydarzenia do sprawdzenia nieobecności.
DEFAULT_DURATION = timedelta(hours=3)


@dataclass
class Actor:
    """Kto działa: konto panelu (z kartoteką albo bez) albo pracownik w aplikacji."""

    org_id: int
    staff: StaffMember | None
    roles: set[str] = field(default_factory=set)
    full_access: bool = False

    @property
    def staff_id(self) -> int | None:
        return self.staff.id if self.staff else None

    def can_view(self) -> bool:
        return self.full_access or bool(self.roles & VIEWERS)

    def can_review(self) -> bool:
        return self.full_access or bool(self.roles & REVIEWERS)

    def can_edit(self, section_id: int) -> bool:
        if self.full_access or self.roles & EDITORS:
            return True
        return "section_leader" in self.roles and self.staff is not None and self.staff.section_id == section_id


def admin_actor(db: Session, admin, org_id: int) -> Actor:
    staff = staff_for_admin(db, admin.id, org_id)
    return Actor(org_id=org_id, staff=staff, roles=staff_roles(staff), full_access=is_org_admin(db, admin, org_id))


def staff_actor(staff: StaffMember) -> Actor:
    return Actor(org_id=staff.organization_id, staff=staff, roles=staff_roles(staff))


def _now() -> datetime:
    return datetime.now(timezone.utc)


def event_window(event: Event) -> tuple[datetime, datetime]:
    start = datetime.combine(event.event_date, event.start_time or time(0), WARSAW)
    end = datetime.combine(event.event_date, event.end_time, WARSAW) if event.end_time else start + DEFAULT_DURATION
    return start, max(end, start)


def get_event(db: Session, event_id: int, org_id: int | None = None) -> Event:
    event = db.query(Event).filter(Event.id == event_id).first()
    if event is None or event.organization_id is None or (org_id is not None and event.organization_id != org_id):
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    return event


def _season(db: Session, event: Event) -> Season | None:
    return db.query(Season).filter(Season.id == event.season_id).first() if event.season_id else None


def _season_published(db: Session, event: Event) -> bool:
    season = _season(db, event)
    return season is not None and season.status == "published"


def is_visible_in_app(db: Session, event: Event) -> bool:
    """Aplikacja pokazuje tylko wydarzenia opublikowanych sezonów."""
    return _season_published(db, event)


def _leaders(db: Session, org_id: int, section_id: int) -> list[int]:
    rows = (
        db.query(StaffMember.id)
        .join(StaffRole, StaffRole.staff_id == StaffMember.id)
        .filter(
            StaffMember.organization_id == org_id,
            StaffMember.section_id == section_id,
            StaffMember.status.in_(CURRENT_STATUSES),
            StaffRole.role == "section_leader",
        )
        .all()
    )
    return sorted({staff_id for (staff_id,) in rows})


def _inspectors(db: Session, org_id: int) -> list[int]:
    rows = (
        db.query(StaffMember.id)
        .join(StaffRole, StaffRole.staff_id == StaffMember.id)
        .filter(
            StaffMember.organization_id == org_id,
            StaffMember.status.in_(CURRENT_STATUSES),
            StaffRole.role == "inspector",
        )
        .all()
    )
    return sorted({staff_id for (staff_id,) in rows})


def _notify_staff(db: Session, org_id: int, staff_ids, kind: str, title: str, body: str, link: str | None) -> None:
    ids = sorted(set(staff_ids))
    if ids:
        notify(db, org_id, {"staff_ids": ids}, kind, title, body, link=link)


def _event_label(event: Event) -> str:
    return f"{event.title} {event.event_date.strftime('%d.%m')}"


# --- Składy draft z wymagań ---------------------------------------------------------------------


def sync_lineups_with_requirements(db: Session, event: Event) -> list[int]:
    """Tworzy składy `draft` dla nowych sekcji z wymaganiem i usuwa puste szkice sekcji bez wymagania.

    Zwraca sekcje, dla których powstał nowy skład. Nie robi commita.
    """
    required = {
        row.section_id
        for row in db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event.id).all()
        if row.required_count > 0
    }
    existing = {row.section_id: row for row in db.query(LineupSection).filter(LineupSection.event_id == event.id).all()}
    created = []
    for section_id in sorted(required - existing.keys()):
        db.add(LineupSection(event_id=event.id, section_id=section_id, status="draft"))
        created.append(section_id)
    for section_id, lineup in existing.items():
        if section_id not in required and lineup.status == "draft" and not lineup.members:
            db.delete(lineup)
    db.flush()
    if created and _season_published(db, event):
        leaders = [staff_id for section_id in created for staff_id in _leaders(db, event.organization_id, section_id)]
        _notify_staff(
            db,
            event.organization_id,
            leaders,
            "lineup_needed",
            "Trzeba zgłosić skład",
            f"{_event_label(event)}: zgłoś skład swojej sekcji.",
            f"groupadmin://lineups/{event.id}",
        )
    return created


# --- Odczyt ---------------------------------------------------------------------------------------


def _lineups(db: Session, event_id: int) -> dict[int, LineupSection]:
    rows = (
        db.query(LineupSection)
        .options(joinedload(LineupSection.members).joinedload(LineupMember.staff))
        .filter(LineupSection.event_id == event_id)
        .all()
    )
    return {row.section_id: row for row in rows}


def _person(staff: StaffMember, absent: set[int]) -> dict:
    return {
        "staff_id": staff.id,
        "full_name": f"{staff.first_name} {staff.last_name}",
        "position_in_section": staff.position_in_section,
        "main_instrument": staff.main_instrument,
        "absent": staff.id in absent,
    }


def _section_staff(db: Session, org_id: int) -> dict[int, list[StaffMember]]:
    rows = (
        db.query(StaffMember)
        .filter(
            StaffMember.organization_id == org_id,
            StaffMember.status.in_(CURRENT_STATUSES),
            StaffMember.section_id.isnot(None),
        )
        .order_by(StaffMember.last_name, StaffMember.first_name)
        .all()
    )
    grouped: dict[int, list[StaffMember]] = {}
    for staff in rows:
        grouped.setdefault(staff.section_id, []).append(staff)
    return grouped


def event_lineups_out(db: Session, event: Event, actor: Actor, only_section: int | None = None) -> dict:
    if not actor.can_view() and not any(actor.can_edit(section_id) for section_id in _lineups(db, event.id)):
        raise HTTPException(status_code=403, detail="Brak uprawnień do składów")
    requirements = {
        row.section_id: row.required_count
        for row in db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event.id).all()
    }
    lineups = _lineups(db, event.id)
    sections = {section["id"]: section for section in list_sections(db, event.organization_id)}
    start, end = event_window(event)
    absent = absent_staff_ids(db, event.organization_id, start, end)
    staff_by_section = _section_staff(db, event.organization_id)
    items = []
    for section_id, lineup in sorted(lineups.items(), key=lambda pair: sections.get(pair[0], {}).get("sort_order", 0)):
        if only_section is not None and section_id != only_section:
            continue
        if not actor.can_view() and not actor.can_edit(section_id):
            continue
        members = [_person(member.staff, absent) for member in lineup.members]
        chosen = {member["staff_id"] for member in members}
        items.append(
            {
                "section_id": section_id,
                "section_name": sections.get(section_id, {}).get("name", ""),
                "sort_order": sections.get(section_id, {}).get("sort_order", 0),
                "required_count": requirements.get(section_id, 0),
                "status": lineup.status,
                "note": lineup.note,
                "submitted_at": lineup.submitted_at,
                "approved_at": lineup.approved_at,
                "published_at": lineup.published_at,
                "members": members,
                "candidates": [
                    _person(staff, absent) for staff in staff_by_section.get(section_id, []) if staff.id not in chosen
                ],
                "absent_count": sum(1 for member in members if member["absent"]),
                "can_edit": actor.can_edit(section_id) and lineup.status in ("draft", "published"),
                "can_submit": actor.can_edit(section_id) and lineup.status == "draft",
                "can_review": actor.can_review(),
            }
        )
    season = _season(db, event)
    return {
        "event": {
            "id": event.id,
            "title": event.title,
            "event_date": event.event_date.isoformat(),
            "start_time": event.start_time.strftime("%H:%M") if event.start_time else None,
            "end_time": event.end_time.strftime("%H:%M") if event.end_time else None,
            "event_type": event.event_type,
            "status": event.status,
            "season_id": event.season_id,
            "season_status": season.status if season else None,
        },
        "sections": items,
    }


def season_overview(db: Session, season: Season, actor: Actor) -> dict:
    if not actor.can_view():
        raise HTTPException(status_code=403, detail="Brak uprawnień do składów")
    events = (
        db.query(Event)
        .filter(Event.season_id == season.id)
        .order_by(Event.event_date, Event.start_time)
        .all()
    )
    event_ids = [event.id for event in events]
    lineups = (
        db.query(LineupSection).options(joinedload(LineupSection.members)).filter(LineupSection.event_id.in_(event_ids)).all()
        if event_ids
        else []
    )
    requirements = (
        db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id.in_(event_ids)).all() if event_ids else []
    )
    required = {(row.event_id, row.section_id): row.required_count for row in requirements}
    cells: dict[int, dict] = {}
    used_sections = set()
    for lineup in lineups:
        used_sections.add(lineup.section_id)
        cells.setdefault(lineup.event_id, {})[str(lineup.section_id)] = {
            "status": lineup.status,
            "required": required.get((lineup.event_id, lineup.section_id), 0),
            "filled": len(lineup.members),
        }
    sections = [
        {"id": section["id"], "name": section["name"]}
        for section in list_sections(db, season.organization_id)
        if section["id"] in used_sections
    ]
    return {
        "season": {"id": season.id, "name": season.name, "status": season.status},
        "sections": sections,
        "events": [
            {
                "id": event.id,
                "title": event.title,
                "event_date": event.event_date.isoformat(),
                "start_time": event.start_time.strftime("%H:%M") if event.start_time else None,
                "event_type": event.event_type,
                "status": event.status,
                "cells": cells[event.id],
            }
            for event in events
            if event.id in cells
        ],
    }


def lineups_for_staff(db: Session, staff: StaffMember) -> list[dict]:
    """Składy do obsadzenia w aplikacji: kierownik widzi swoją sekcję, inspektor wszystkie."""
    actor = staff_actor(staff)
    query = (
        db.query(LineupSection, Event)
        .join(Event, Event.id == LineupSection.event_id)
        .join(Season, Season.id == Event.season_id)
        .options(joinedload(LineupSection.members))
        .filter(
            Event.organization_id == staff.organization_id,
            Event.status == "scheduled",
            Event.event_date >= date.today(),
            Season.status == "published",
        )
    )
    if not actor.can_review():
        if "section_leader" not in actor.roles or staff.section_id is None:
            return []
        query = query.filter(LineupSection.section_id == staff.section_id)
    rows = query.order_by(Event.event_date, Event.start_time).all()
    if not rows:
        return []
    requirements = {
        (row.event_id, row.section_id): row.required_count
        for row in db.query(EventSectionRequirement)
        .filter(EventSectionRequirement.event_id.in_({event.id for _, event in rows}))
        .all()
    }
    names = {section["id"]: section["name"] for section in list_sections(db, staff.organization_id)}
    return [
        {
            "event_id": event.id,
            "title": event.title,
            "event_date": event.event_date.isoformat(),
            "start_time": event.start_time.strftime("%H:%M") if event.start_time else None,
            "event_type": event.event_type,
            "section_id": lineup.section_id,
            "section_name": names.get(lineup.section_id, ""),
            "status": lineup.status,
            "note": lineup.note,
            "required_count": requirements.get((event.id, lineup.section_id), 0),
            "filled": len(lineup.members),
        }
        for lineup, event in rows
    ]


# --- Zmiany ---------------------------------------------------------------------------------------


def _lineup(db: Session, event: Event, section_id: int) -> LineupSection:
    lineup = (
        db.query(LineupSection)
        .options(joinedload(LineupSection.members))
        .filter(LineupSection.event_id == event.id, LineupSection.section_id == section_id)
        .first()
    )
    if lineup is None:
        raise HTTPException(status_code=404, detail="Ta sekcja nie ma wymagania składu na to wydarzenie")
    return lineup


def set_members(db: Session, event: Event, section_id: int, staff_ids: list[int], actor: Actor) -> LineupSection:
    lineup = _lineup(db, event, section_id)
    if not actor.can_edit(section_id):
        raise HTTPException(status_code=403, detail="Możesz zmieniać tylko skład swojej sekcji")
    if lineup.status not in ("draft", "published"):
        raise HTTPException(status_code=409, detail="Skład czeka na decyzję inspektora. Poproś o zwrot do poprawy.")
    ordered = list(dict.fromkeys(staff_ids))
    if ordered:
        allowed = {
            staff_id
            for (staff_id,) in db.query(StaffMember.id).filter(
                StaffMember.organization_id == event.organization_id,
                StaffMember.section_id == section_id,
                StaffMember.status.in_(CURRENT_STATUSES),
                StaffMember.id.in_(ordered),
            )
        }
        foreign = [staff_id for staff_id in ordered if staff_id not in allowed]
        if foreign:
            raise HTTPException(status_code=422, detail="W składzie mogą być tylko obecni pracownicy tej sekcji")
    lineup.members.clear()
    db.flush()
    for seat, staff_id in enumerate(ordered, start=1):
        lineup.members.append(LineupMember(staff_id=staff_id, seat=seat))
    if lineup.status == "published":
        lineup.status = "draft"
        lineup.published_at = None
        lineup.approved_at = None
        lineup.approved_by_staff_id = None
    db.commit()
    db.refresh(lineup)
    return lineup


def submit(db: Session, event: Event, section_id: int, actor: Actor) -> LineupSection:
    lineup = _lineup(db, event, section_id)
    if not actor.can_edit(section_id):
        raise HTTPException(status_code=403, detail="Możesz zgłosić tylko skład swojej sekcji")
    if lineup.status != "draft":
        raise HTTPException(status_code=409, detail="Zgłosić można tylko skład w przygotowaniu")
    if not lineup.members:
        raise HTTPException(status_code=422, detail="Dodaj osoby do składu przed zgłoszeniem")
    lineup.status = "submitted"
    lineup.note = None
    lineup.submitted_at = _now()
    lineup.submitted_by_staff_id = actor.staff_id
    _notify_staff(
        db,
        event.organization_id,
        [staff_id for staff_id in _inspectors(db, event.organization_id) if staff_id != actor.staff_id],
        "lineup_submitted",
        "Zgłoszono skład",
        f"{_event_label(event)}: {lineup.section.name if lineup.section else 'sekcja'} czeka na zatwierdzenie.",
        None,
    )
    db.commit()
    db.refresh(lineup)
    return lineup


def _require_review(actor: Actor) -> None:
    if not actor.can_review():
        raise HTTPException(status_code=403, detail="Zatwierdza i publikuje inspektor albo dyrektor")


def approve(db: Session, event: Event, section_id: int, actor: Actor) -> LineupSection:
    _require_review(actor)
    lineup = _lineup(db, event, section_id)
    if lineup.status != "submitted":
        raise HTTPException(status_code=409, detail="Zatwierdzić można tylko zgłoszony skład")
    lineup.status = "approved"
    lineup.approved_at = _now()
    lineup.approved_by_staff_id = actor.staff_id
    db.commit()
    db.refresh(lineup)
    return lineup


def return_for_changes(db: Session, event: Event, section_id: int, note: str, actor: Actor) -> LineupSection:
    _require_review(actor)
    lineup = _lineup(db, event, section_id)
    if lineup.status not in ("submitted", "approved"):
        raise HTTPException(status_code=409, detail="Zwrócić można tylko zgłoszony albo zatwierdzony skład")
    note = (note or "").strip()
    if not note:
        raise HTTPException(status_code=422, detail="Napisz, co trzeba poprawić")
    lineup.status = "draft"
    lineup.note = note
    lineup.approved_at = None
    lineup.approved_by_staff_id = None
    _notify_staff(
        db,
        event.organization_id,
        _leaders(db, event.organization_id, section_id),
        "lineup_returned",
        "Skład do poprawy",
        f"{_event_label(event)}: {note}",
        f"groupadmin://lineups/{event.id}",
    )
    db.commit()
    db.refresh(lineup)
    return lineup


def publish(db: Session, event: Event, section_id: int, actor: Actor) -> LineupSection:
    _require_review(actor)
    lineup = _lineup(db, event, section_id)
    if lineup.status != "approved":
        raise HTTPException(status_code=409, detail="Opublikować można tylko zatwierdzony skład")
    lineup.status = "published"
    lineup.published_at = _now()
    if _season_published(db, event):
        _notify_staff(
            db,
            event.organization_id,
            [member.staff_id for member in lineup.members],
            "lineup_published",
            "Jesteś w składzie",
            f"{_event_label(event)}: sprawdź szczegóły w grafiku.",
            f"groupadmin://schedule/{event.id}",
        )
    db.commit()
    db.refresh(lineup)
    return lineup


# --- K3 -------------------------------------------------------------------------------------------


def event_lineup(db: Session, event_id: int) -> dict[int, dict]:
    requirements = {
        row.section_id: row.required_count
        for row in db.query(EventSectionRequirement).filter(EventSectionRequirement.event_id == event_id).all()
    }
    return {
        section_id: {
            "status": lineup.status,
            "required": requirements.get(section_id, 0),
            "staff_ids": [member.staff_id for member in lineup.members],
        }
        for section_id, lineup in _lineups(db, event_id).items()
    }


def published_sections_for_staff(db: Session, staff_id: int, event_id: int | None = None) -> dict[int, int]:
    """`{event_id: section_id}` wydarzeń, w których pracownik jest w opublikowanym składzie opublikowanego sezonu."""
    query = (
        db.query(LineupSection.event_id, LineupSection.section_id)
        .join(LineupMember, LineupMember.lineup_section_id == LineupSection.id)
        .join(Event, Event.id == LineupSection.event_id)
        .join(Season, Season.id == Event.season_id)
        .filter(
            LineupMember.staff_id == staff_id,
            LineupSection.status == "published",
            Season.status == "published",
            Event.status == "scheduled",
        )
    )
    if event_id is not None:
        query = query.filter(LineupSection.event_id == event_id)
    return {row.event_id: row.section_id for row in query.all()}


def published_staff_ids(db: Session, event_id: int) -> list[int]:
    rows = (
        db.query(LineupMember.staff_id)
        .join(LineupSection, LineupSection.id == LineupMember.lineup_section_id)
        .filter(LineupSection.event_id == event_id, LineupSection.status == "published")
        .all()
    )
    return sorted({staff_id for (staff_id,) in rows})
