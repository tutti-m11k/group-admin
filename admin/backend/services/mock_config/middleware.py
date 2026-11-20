"""Podmienia listy kalendarza i obsady według przełącznika z /config."""

import re

from fastapi.responses import JSONResponse

from . import lineups as mock_lineups
from .payloads import SEASON_ID, admin_organization, calendar_body, extras_roster, mock_engagement, staffing_body_for
from .store import add_invite, available, cancel_invite, invites_for, modes

_STAFFING = re.compile(r"^/admin/workforce/events/(\d+)/(positions|engagements|day-plan|hotels)$")
_LINEUP_OVERVIEW = f"/admin/lineups/seasons/{SEASON_ID}/overview"
_LINEUP_EVENT = re.compile(r"^/admin/lineups/events/(\d+)(?:/sections/(\d+)(?:/(submit|approve|publish|return))?)?$")
# Wydarzenia mocka mają id od 10000, prawdziwe w dev są dużo niżej.
_MOCK_EVENT_FLOOR = 10000
_INVITE = re.compile(r"^/admin/workforce/positions/(\d+)/engagements$")
_CANCEL = re.compile(r"^/admin/workforce/engagements/(\d+)/cancel$")
# Pozycje z mocka mają id `event_id * 10 + n`, a wydarzenia mocka zaczynają się od 10000.
_MOCK_POSITION_FLOOR = 100000
# Zaproszenia z mocka mają id `event_id * 100 + 50 + n`.
_MOCK_ENGAGEMENT_FLOOR = 1000000


def _lineup_route(method: str, path: str) -> bool:
    if path == _LINEUP_OVERVIEW:
        return method == "GET"
    match = _LINEUP_EVENT.fullmatch(path)
    if not match or int(match.group(1)) < _MOCK_EVENT_FLOOR:
        return False
    if match.group(3):
        return method == "POST"
    if match.group(2):
        return method in ("GET", "PUT")
    return method == "GET"


def _mocked_route(method: str, path: str, calendar: str, staffing: str) -> bool:
    if path.startswith("/admin/lineups/"):
        return calendar == "full" and _lineup_route(method, path)
    if method == "PUT":
        return False
    if method == "POST":
        invite = _INVITE.fullmatch(path)
        cancel = _CANCEL.fullmatch(path)
        return staffing != "real" and bool(
            (invite and int(invite.group(1)) >= _MOCK_POSITION_FLOOR) or (cancel and int(cancel.group(1)) >= _MOCK_ENGAGEMENT_FLOOR)
        )
    if path in ("/admin/events", "/admin/seasons"):
        return calendar != "real"
    return staffing != "real" and (path == "/admin/workforce/performers" or bool(_STAFFING.fullmatch(path)))


async def mock_config_middleware(request, call_next):
    if request.method not in ("GET", "POST", "PUT") or not available():
        return await call_next(request)
    path = request.url.path.rstrip("/") or "/"
    calendar, staffing = modes()
    if not _mocked_route(request.method, path, calendar, staffing):
        return await call_next(request)

    org_id = admin_organization(request.headers.get("authorization", ""))
    if org_id is None:
        return _json({"detail": "Brak dostępu"}, 401, "auth")

    if path.startswith("/admin/lineups/"):
        return await _lineups(request, path, org_id, calendar)

    if request.method == "POST":
        cancel = _CANCEL.fullmatch(path)
        if cancel:
            row = cancel_invite(int(cancel.group(1)))
            if row is None:
                return _json({"detail": "Nie znaleziono angażu"}, 404, f"staffing:{staffing}")
            return _json(row, 200, f"staffing:{staffing}")
        try:
            body = await request.json()
        except ValueError:
            body = None
        if not isinstance(body, dict):
            return _json({"detail": "Nieprawidłowe dane zaproszenia"}, 422, f"staffing:{staffing}")
        try:
            performer_id = int(body.get("performer_id") or 0)
            fee = float(body["fee"]) if body.get("fee") is not None else None
        except (TypeError, ValueError):
            return _json({"detail": "Nieprawidłowe dane zaproszenia"}, 422, f"staffing:{staffing}")
        position_id = int(_INVITE.fullmatch(path).group(1))
        sent = invites_for(position_id // 10)
        if any(row["event_position_id"] == position_id and row["performer_id"] == performer_id and row["status"] != "cancelled" for row in sent):
            return _json({"detail": "Ta osoba ma już propozycję na tę pozycję."}, 409, f"staffing:{staffing}")
        row = mock_engagement(position_id, performer_id, fee)
        row["id"] = (position_id // 10) * 100 + 50 + len(sent)
        add_invite(row)
        return _json(row, 201, f"staffing:{staffing}")

    if path in ("/admin/events", "/admin/seasons"):
        status, body = calendar_body(calendar, org_id)
        payload = body if calendar == "error" or calendar == "empty" else body["events" if path == "/admin/events" else "seasons"]
        return _json(payload, status, f"calendar:{calendar}")

    if path == "/admin/workforce/performers":
        params = request.query_params
        try:
            max_rate = float(params["max_rate"]) if params.get("max_rate") else None
        except ValueError:
            max_rate = None
        rows = [] if staffing == "empty" else extras_roster(params.get("instrument"), max_rate)
        return _json(rows, 200, f"staffing:{staffing}")

    match = _STAFFING.fullmatch(path)
    event_id = int(match.group(1))
    resource = match.group(2)
    body = staffing_body_for(staffing, resource, event_id, org_id)
    if resource == "engagements" and staffing != "empty":
        body = body + invites_for(event_id)
    return _json(body, 200, f"staffing:{staffing}")


async def _lineups(request, path: str, org_id: int, calendar: str) -> JSONResponse:
    mode = f"calendar:{calendar}"
    if path == _LINEUP_OVERVIEW:
        return _json(mock_lineups.overview_body(org_id), 200, mode)
    match = _LINEUP_EVENT.fullmatch(path)
    event = mock_lineups.concert(org_id, int(match.group(1)))
    if event is None:
        return _json({"detail": "Nie znaleziono wydarzenia"}, 404, mode)
    if not match.group(2):
        return _json(mock_lineups.event_body(org_id, event), 200, mode)
    section_id = int(match.group(2))
    action = match.group(3) or ("members" if request.method == "PUT" else None)
    if action is None:
        body = mock_lineups.event_body(org_id, event)
        body["sections"] = [row for row in body["sections"] if row["section_id"] == section_id]
        return _json(body, 200, mode)
    payload = None
    if action in ("members", "return"):
        try:
            payload = await request.json()
        except ValueError:
            payload = None
    try:
        return _json(mock_lineups.change(org_id, event, section_id, action, payload), 200, mode)
    except mock_lineups.MockLineupError as error:
        return _json({"detail": error.detail}, error.status, mode)


def _json(body, status: int, mode: str) -> JSONResponse:
    response = JSONResponse(body, status_code=status)
    response.headers["X-Mock-Mode"] = mode
    return response
