"""Dwa przełączniki: kalendarz i obsada. Zostają po restarcie, wspólne dla procesów."""

from __future__ import annotations

import fcntl
import json
import os
from pathlib import Path

from .payloads import CALENDAR_MODES, STAFFING_MODES


def _path() -> Path:
    return Path(os.getenv("MOCK_CONFIG_PATH", "/tmp/groupadmin-mock-config.json"))


def available() -> bool:
    """Tylko jawne MOCK_CONFIG=1 i nigdy na produkcji: mock podmienia odpowiedzi panelu."""
    return os.getenv("MOCK_CONFIG", "0") == "1" and os.getenv("CI_ENV") != "production"


def _empty() -> dict:
    return {"calendar": "real", "staffing": "real", "invites": [], "lineups": {}}


def reset() -> None:
    _mutate(lambda data: data.update(_empty()))


def update(*, calendar: str | None = None, staffing: str | None = None) -> dict:
    def change(data: dict) -> None:
        if calendar is not None:
            if calendar not in CALENDAR_MODES:
                raise ValueError("Kalendarz: rzeczywisty, pusty, pełny albo błąd")
            data["calendar"] = calendar
            data["lineups"] = {}
        if staffing is not None:
            if staffing not in STAFFING_MODES:
                raise ValueError("Obsada: rzeczywista, pusta, pełna albo z doangażami")
            data["staffing"] = staffing
            data["invites"] = []

    _mutate(change)
    return snapshot()


def add_invite(row: dict) -> None:
    _mutate(lambda data: data["invites"].append(row))


def cancel_invite(engagement_id: int) -> dict | None:
    cancelled: list[dict] = []

    def change(data: dict) -> None:
        for row in data["invites"]:
            if row.get("id") == engagement_id:
                row["status"] = "cancelled"
                cancelled.append(dict(row))

    _mutate(change)
    return cancelled[0] if cancelled else None


def lineup_state() -> dict[str, dict]:
    """Składy zmienione w panelu, klucz `event_id:section_id`."""
    return _read()["lineups"]


def save_lineup(key: str, state: dict) -> None:
    _mutate(lambda data: data["lineups"].__setitem__(key, state))


def invites_for(event_id: int) -> list[dict]:
    return [row for row in _read()["invites"] if row.get("event_id") == event_id]


def snapshot() -> dict:
    data = _read()
    return {"calendar": data["calendar"], "staffing": data["staffing"]}


def modes() -> tuple[str, str]:
    if not available():
        return "real", "real"
    data = _read()
    return data["calendar"], data["staffing"]


def _read() -> dict:
    if not _path().exists():
        return _empty()
    with _path().open("a+") as handle:
        fcntl.flock(handle, fcntl.LOCK_SH)
        handle.seek(0)
        raw = handle.read()
        fcntl.flock(handle, fcntl.LOCK_UN)
    if not raw.strip():
        return _empty()
    data = json.loads(raw)
    calendar = data.get("calendar") if data.get("calendar") in CALENDAR_MODES else "real"
    staffing = data.get("staffing") if data.get("staffing") in STAFFING_MODES else "real"
    invites = data.get("invites") if isinstance(data.get("invites"), list) else []
    lineups = data.get("lineups") if isinstance(data.get("lineups"), dict) else {}
    return {"calendar": calendar, "staffing": staffing, "invites": invites, "lineups": lineups}


def _mutate(change) -> None:
    _path().parent.mkdir(parents=True, exist_ok=True)
    with _path().open("a+") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        handle.seek(0)
        raw = handle.read()
        data = json.loads(raw) if raw.strip() else _empty()
        data.setdefault("calendar", "real")
        data.setdefault("staffing", "real")
        if not isinstance(data.get("invites"), list):
            data["invites"] = []
        if not isinstance(data.get("lineups"), dict):
            data["lineups"] = {}
        change(data)
        if data.get("calendar") not in CALENDAR_MODES:
            data["calendar"] = "real"
        if data.get("staffing") not in STAFFING_MODES:
            data["staffing"] = "real"
        handle.seek(0)
        handle.truncate()
        handle.write(json.dumps(
            {key: data[key] for key in ("calendar", "staffing", "invites", "lineups")}, ensure_ascii=False
        ))
        handle.flush()
        fcntl.flock(handle, fcntl.LOCK_UN)
