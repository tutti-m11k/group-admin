from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from utils.security import get_current_admin

from .logic import (
    can_edit,
    get_event_for_admin,
    program_out,
    replace_program,
    replace_requirements,
    require_edit,
    requirements_out,
)
from .schemas import ProgramIn, ProgramOut, RequirementsIn, RequirementsOut, SheetIn
from .sheet import can_edit_sheet, replace_sheet, sheet_out

router = APIRouter(prefix="/admin", tags=["Programs"])


@router.get("/events/{event_id}/program", response_model=ProgramOut)
def get_program(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = get_event_for_admin(db, admin, event_id)
    return program_out(event, can_edit(db, admin, event))


@router.put("/events/{event_id}/program", response_model=ProgramOut)
def put_program(event_id: int, data: ProgramIn, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = get_event_for_admin(db, admin, event_id)
    require_edit(db, admin, event)
    return program_out(replace_program(db, event, data.items), True)


@router.get("/events/{event_id}/requirements", response_model=RequirementsOut)
def get_requirements(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = get_event_for_admin(db, admin, event_id)
    return requirements_out(db, event, can_edit(db, admin, event))


@router.put("/events/{event_id}/requirements", response_model=RequirementsOut)
def put_requirements(
    event_id: int, data: RequirementsIn, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    event = get_event_for_admin(db, admin, event_id)
    require_edit(db, admin, event)
    return requirements_out(db, replace_requirements(db, event, data.items), True)


@router.get("/events/{event_id}/sheet-requirements")
def get_sheet_requirements(event_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    event = get_event_for_admin(db, admin, event_id)
    return sheet_out(db, event, can_edit_sheet(db, admin, event))


@router.put("/events/{event_id}/sheet-requirements")
def put_sheet_requirements(
    event_id: int, data: SheetIn, db: Session = Depends(get_db), admin=Depends(get_current_admin)
):
    event = get_event_for_admin(db, admin, event_id)
    if not can_edit_sheet(db, admin, event):
        raise HTTPException(status_code=403, detail="Wymagania nutowe ustalają bibliotekarz i inspektor")
    return sheet_out(db, replace_sheet(db, event, data.items), True)
