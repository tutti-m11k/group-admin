"""Składy sekcji dla koncertów z mocka kalendarza (/sklady).

Sekcje i ludzie są prawdziwi (organizacja admina), wymagania i statusy wynikają z daty
koncertu: przeszłe opublikowane, najbliższe w trakcie zatwierdzania, dalsze w przygotowaniu.
Zmiany z panelu trafiają do pliku stanu mocka (`lineup_state`).
"""

from __future__ import annotations

from datetime import date, datetime
from random import Random

from .payloads import SEASON_ID, _season_events
from .store import lineup_state, save_lineup

STRINGS = ("Skrzypce I", "Skrzypce II", "Altówki", "Wiolonczele", "Kontrabasy")
POSITION_ORDER = {"concertmaster": 0, "assistant_concertmaster": 1, "principal": 2}
RETURN_NOTE = "Brakuje osoby na drugim pulpicie, uzupełnij skład."


class MockLineupError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def _concerts(org_id: int) -> list[dict]:
    return [
        row
        for row in _season_events(org_id, date.today())
        if row["role"] == "concert" and row.get("parent_event_id") is None
    ]


def concert(org_id: int, event_id: int) -> dict | None:
    return next((row for row in _concerts(org_id) if row["id"] == event_id), None)


def _roster(org_id: int) -> tuple[list[dict], dict[int, list[dict]]]:
    from database import SessionLocal
    from models.institution import InstitutionSection, StaffMember

    db = SessionLocal()
    try:
        sections = (
            db.query(InstitutionSection)
            .filter(InstitutionSection.organization_id == org_id, InstitutionSection.kind == "orchestra")
            .order_by(InstitutionSection.sort_order, InstitutionSection.id)
            .all()
        )
        staff = (
            db.query(StaffMember)
            .filter(
                StaffMember.organization_id == org_id,
                StaffMember.status == "active",
                StaffMember.section_id.in_([section.id for section in sections] or [0]),
            )
            .all()
        )
        by_section: dict[int, list[dict]] = {}
        for person in sorted(staff, key=lambda row: (POSITION_ORDER.get(row.position_in_section or "", 9), row.last_name, row.first_name)):
            by_section.setdefault(person.section_id, []).append(
                {
                    "staff_id": person.id,
                    "full_name": f"{person.first_name} {person.last_name}",
                    "position_in_section": person.position_in_section,
                    "main_instrument": person.main_instrument,
                }
            )
        rows = [
            {"id": section.id, "name": section.name, "sort_order": section.sort_order}
            for section in sections
            if by_section.get(section.id)
        ]
        return rows, by_section
    finally:
        db.close()


def _required(event: dict, section: dict, available: int) -> int:
    if event["event_type"] == "chamber_concert":
        return min(2, available) if section["name"] in STRINGS else 0
    if event.get("place_kind") == "away":
        return max(1, round(available * 0.75))
    return available


def _stamp(event: dict, hour: int) -> str:
    return f"{event['event_date']}T{hour:02d}:00:00"


def _default(event: dict, section: dict, people: list[dict], required: int) -> dict:
    days = (date.fromisoformat(event["event_date"]) - date.today()).days
    rng = Random(event["id"] * 1000 + section["id"])
    ids = [person["staff_id"] for person in people]
    note = None
    if days < 0:
        status, filled = "published", required
    elif days < 14:
        status = rng.choices(("published", "approved", "submitted"), weights=(4, 3, 3))[0]
        filled = required
    elif days < 42:
        status = rng.choices(("submitted", "draft"), weights=(4, 6))[0]
        filled = required if status == "submitted" else rng.randint(0, required)
        if status == "draft" and filled and rng.random() < 0.25:
            note = RETURN_NOTE
    else:
        status, filled = "draft", 0
    return {
        "status": status,
        "staff_ids": ids[:filled],
        "note": note,
        "submitted_at": None if status == "draft" else _stamp(event, 9),
        "approved_at": _stamp(event, 10) if status in ("approved", "published") else None,
        "published_at": _stamp(event, 11) if status == "published" else None,
    }


def _state(event: dict, section: dict, people: list[dict], required: int, saved: dict) -> dict:
    return saved.get(f"{event['id']}:{section['id']}") or _default(event, section, people, required)


def _absent(event_id: int, staff_id: int) -> bool:
    return (staff_id + event_id) % 23 == 0


def _person(person: dict, event_id: int) -> dict:
    return {**person, "absent": _absent(event_id, person["staff_id"])}


def event_body(org_id: int, event: dict) -> dict:
    sections, roster = _roster(org_id)
    saved = lineup_state()
    items = []
    for section in sections:
        people = roster[section["id"]]
        required = _required(event, section, len(people))
        if not required:
            continue
        state = _state(event, section, people, required, saved)
        by_id = {person["staff_id"]: person for person in people}
        members = [_person(by_id[staff_id], event["id"]) for staff_id in state["staff_ids"] if staff_id in by_id]
        chosen = set(state["staff_ids"])
        items.append(
            {
                "section_id": section["id"],
                "section_name": section["name"],
                "sort_order": section["sort_order"],
                "required_count": required,
                "status": state["status"],
                "note": state["note"],
                "submitted_at": state["submitted_at"],
                "approved_at": state["approved_at"],
                "published_at": state["published_at"],
                "members": members,
                "candidates": [_person(person, event["id"]) for person in people if person["staff_id"] not in chosen],
                "absent_count": sum(1 for member in members if member["absent"]),
                "can_edit": state["status"] in ("draft", "published"),
                "can_submit": state["status"] == "draft",
                "can_review": True,
            }
        )
    return {
        "event": {
            "id": event["id"],
            "title": event["title"],
            "event_date": event["event_date"],
            "start_time": (event.get("start_time") or "")[:5] or None,
            "end_time": (event.get("end_time") or "")[:5] or None,
            "event_type": event["event_type"],
            "status": event["status"],
            "season_id": SEASON_ID,
            "season_status": "published",
        },
        "sections": items,
    }


def overview_body(org_id: int) -> dict:
    sections, roster = _roster(org_id)
    saved = lineup_state()
    used: set[int] = set()
    events = []
    for event in _concerts(org_id):
        cells = {}
        for section in sections:
            people = roster[section["id"]]
            required = _required(event, section, len(people))
            if not required:
                continue
            state = _state(event, section, people, required, saved)
            cells[str(section["id"])] = {"status": state["status"], "required": required, "filled": len(state["staff_ids"])}
            used.add(section["id"])
        if cells:
            events.append(
                {
                    "id": event["id"],
                    "title": event["title"],
                    "event_date": event["event_date"],
                    "start_time": (event.get("start_time") or "")[:5] or None,
                    "event_type": event["event_type"],
                    "status": event["status"],
                    "cells": cells,
                }
            )
    return {
        "season": {"id": SEASON_ID, "name": "Sezon mock", "status": "published"},
        "sections": [{"id": section["id"], "name": section["name"]} for section in sections if section["id"] in used],
        "events": events,
    }


def change(org_id: int, event: dict, section_id: int, action: str, body: dict | None) -> dict:
    sections, roster = _roster(org_id)
    section = next((row for row in sections if row["id"] == section_id), None)
    people = roster.get(section_id, [])
    required = _required(event, section, len(people)) if section else 0
    if not required:
        raise MockLineupError(404, "Sekcja nie ma wymagania w tym wydarzeniu")
    state = dict(_state(event, section, people, required, lineup_state()))
    now = datetime.now().isoformat(timespec="seconds")
    status = state["status"]

    if action == "members":
        if status in ("submitted", "approved"):
            raise MockLineupError(409, "Skład czeka na decyzję inspektora. Poproś o zwrot do poprawy.")
        staff_ids = (body or {}).get("staff_ids")
        allowed = {person["staff_id"] for person in people}
        if not isinstance(staff_ids, list) or any(not isinstance(value, int) or value not in allowed for value in staff_ids):
            raise MockLineupError(422, "W składzie mogą być tylko obecni pracownicy tej sekcji")
        state.update(staff_ids=list(dict.fromkeys(staff_ids)), status="draft", published_at=None)
    elif action == "submit":
        if status != "draft":
            raise MockLineupError(409, "Zgłosić można tylko skład w przygotowaniu")
        if not state["staff_ids"]:
            raise MockLineupError(422, "Dodaj osoby do składu przed zgłoszeniem")
        state.update(status="submitted", submitted_at=now, note=None)
    elif action == "approve":
        if status != "submitted":
            raise MockLineupError(409, "Zatwierdzić można tylko zgłoszony skład")
        state.update(status="approved", approved_at=now)
    elif action == "return":
        if status not in ("submitted", "approved"):
            raise MockLineupError(409, "Zwrócić można tylko zgłoszony albo zatwierdzony skład")
        note = str((body or {}).get("note") or "").strip()
        if not note:
            raise MockLineupError(422, "Napisz, co trzeba poprawić")
        state.update(status="draft", note=note[:2000], approved_at=None)
    elif action == "publish":
        if status != "approved":
            raise MockLineupError(409, "Opublikować można tylko zatwierdzony skład")
        state.update(status="published", published_at=now)
    else:
        raise MockLineupError(404, "Nieznana akcja")

    save_lineup(f"{event['id']}:{section_id}", state)
    return event_body(org_id, event)
