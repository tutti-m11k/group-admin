from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models import Season
from models.institution import StaffMember
from services.institution.api import current_staff
from services.programs.logic import get_event_for_admin
from utils.security import get_current_admin

from . import logic, schedule
from .schemas import LineupMembersIn, LineupReturnIn

admin_router = APIRouter(prefix="/admin/lineups", tags=["Lineups"])
user_router = APIRouter(prefix="/users/lineups", tags=["Lineups"])
schedule_router = APIRouter(prefix="/users/schedule", tags=["Schedule"])


def _admin_context(db: Session, admin, event_id: int):
    event = get_event_for_admin(db, admin, event_id)
    if event.organization_id is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return event, logic.admin_actor(db, admin, event.organization_id)


@admin_router.get("/events/{event_id}")
def get_event_lineups(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event, actor = _admin_context(db, admin, event_id)
    return logic.event_lineups_out(db, event, actor)


@admin_router.put("/events/{event_id}/sections/{section_id}")
def put_section_members(
    event_id: int,
    section_id: int,
    data: LineupMembersIn,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    event, actor = _admin_context(db, admin, event_id)
    logic.set_members(db, event, section_id, data.staff_ids, actor)
    return logic.event_lineups_out(db, event, actor)


@admin_router.post("/events/{event_id}/sections/{section_id}/submit")
def submit_section(event_id: int, section_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event, actor = _admin_context(db, admin, event_id)
    logic.submit(db, event, section_id, actor)
    return logic.event_lineups_out(db, event, actor)


@admin_router.post("/events/{event_id}/sections/{section_id}/approve")
def approve_section(event_id: int, section_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event, actor = _admin_context(db, admin, event_id)
    logic.approve(db, event, section_id, actor)
    return logic.event_lineups_out(db, event, actor)


@admin_router.post("/events/{event_id}/sections/{section_id}/return")
def return_section(
    event_id: int,
    section_id: int,
    data: LineupReturnIn,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    event, actor = _admin_context(db, admin, event_id)
    logic.return_for_changes(db, event, section_id, data.note, actor)
    return logic.event_lineups_out(db, event, actor)


@admin_router.post("/events/{event_id}/sections/{section_id}/publish")
def publish_section(event_id: int, section_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event, actor = _admin_context(db, admin, event_id)
    logic.publish(db, event, section_id, actor)
    return logic.event_lineups_out(db, event, actor)


@admin_router.get("/seasons/{season_id}/overview")
def get_season_overview(season_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    season = db.query(Season).filter(Season.id == season_id).first()
    if season is None or season.organization_id is None:
        raise HTTPException(status_code=404, detail="Nie znaleziono sezonu")
    actor = logic.admin_actor(db, admin, season.organization_id)
    if actor.staff is None and not actor.full_access:
        raise HTTPException(status_code=404, detail="Nie znaleziono sezonu")
    return logic.season_overview(db, season, actor)


# --- Aplikacja: kierownik sekcji i inspektor ----------------------------------------------------


def _user_context(db: Session, staff: StaffMember, event_id: int):
    event = logic.get_event(db, event_id, staff.organization_id)
    if not logic.is_visible_in_app(db, event):
        raise HTTPException(status_code=404, detail="Nie znaleziono wydarzenia")
    return event, logic.staff_actor(staff)


def _section_out(db: Session, event, actor, section_id: int) -> dict:
    if not actor.can_edit(section_id):
        raise HTTPException(status_code=403, detail="Możesz zgłaszać tylko skład swojej sekcji")
    payload = logic.event_lineups_out(db, event, actor, only_section=section_id)
    if not payload["sections"]:
        raise HTTPException(status_code=404, detail="Ta sekcja nie ma wymagania składu na to wydarzenie")
    return {"event": payload["event"], "section": payload["sections"][0]}


@user_router.get("/mine")
def my_lineups(db: Session = Depends(get_db), staff: StaffMember = Depends(current_staff)):
    return {"items": logic.lineups_for_staff(db, staff)}


@user_router.get("/events/{event_id}/sections/{section_id}")
def get_my_section(
    event_id: int, section_id: int, db: Session = Depends(get_db), staff: StaffMember = Depends(current_staff)
):
    event, actor = _user_context(db, staff, event_id)
    return _section_out(db, event, actor, section_id)


@user_router.put("/events/{event_id}/sections/{section_id}")
def put_my_section(
    event_id: int,
    section_id: int,
    data: LineupMembersIn,
    db: Session = Depends(get_db),
    staff: StaffMember = Depends(current_staff),
):
    event, actor = _user_context(db, staff, event_id)
    logic.set_members(db, event, section_id, data.staff_ids, actor)
    return _section_out(db, event, actor, section_id)


@user_router.post("/events/{event_id}/sections/{section_id}/submit")
def submit_my_section(
    event_id: int, section_id: int, db: Session = Depends(get_db), staff: StaffMember = Depends(current_staff)
):
    event, actor = _user_context(db, staff, event_id)
    logic.submit(db, event, section_id, actor)
    return _section_out(db, event, actor, section_id)


# --- Grafik muzyka (gra vs reszta orkiestry) -----------------------------------------------------


@schedule_router.get("")
def list_my_schedule(
    from_: date = Query(alias="from"),
    to: date = Query(...),
    db: Session = Depends(get_db),
    staff: StaffMember = Depends(current_staff),
):
    return {"items": schedule.list_schedule(db, staff, from_, to)}


@schedule_router.get("/{event_id}")
def get_my_schedule_event(
    event_id: int, db: Session = Depends(get_db), staff: StaffMember = Depends(current_staff)
):
    return schedule.get_schedule_event(db, staff, event_id)
