"""Strona przełączników: http://localhost:8000/config."""

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from .store import available, snapshot, update

router = APIRouter(tags=["Mock config"])
_PAGE = (Path(__file__).parent / "page.html").read_text(encoding="utf-8")


class StateUpdate(BaseModel):
    calendar: str | None = None
    staffing: str | None = None


def _guard() -> None:
    if not available():
        raise HTTPException(status_code=404, detail="Mock config jest wyłączony")


@router.get("/config", response_class=HTMLResponse)
def config_page():
    _guard()
    return HTMLResponse(_PAGE)


@router.get("/config/state")
def config_state():
    _guard()
    return snapshot()


@router.put("/config/state")
def config_update(body: StateUpdate):
    _guard()
    try:
        return update(calendar=body.calendar, staffing=body.staffing)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
