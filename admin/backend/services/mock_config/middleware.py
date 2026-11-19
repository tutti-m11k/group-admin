"""Podmienia listy kalendarza i obsady według przełącznika z /config."""

import re

from fastapi.responses import JSONResponse

from .payloads import admin_organization, calendar_body, extras_roster, mock_engagement, staffing_body_for
from .store import add_invite, available, cancel_invite, invites_for, modes

_STAFFING = re.compile(r"^/admin/workforce/events/(\d+)/(positions|engagements|day-plan|hotels)$")
_INVITE = re.compile(r"^/admin/workforce/positions/(\d+)/engagements$")
_CANCEL = re.compile(r"^/admin/workforce/engagements/(\d+)/cancel$")
# Pozycje z mocka mają id `event_id * 10 + n`, a wydarzenia mocka zaczynają się od 10000.
_MOCK_POSITION_FLOOR = 100000
# Zaproszenia z mocka mają id `event_id * 100 + 50 + n`.
_MOCK_ENGAGEMENT_FLOOR = 1000000


def _mocked_route(method: str, path: str, calendar: str, staffing: str) -> bool:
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
    if request.method not in ("GET", "POST") or not available():
        return await call_next(request)
    path = request.url.path.rstrip("/") or "/"
    calendar, staffing = modes()
    if not _mocked_route(request.method, path, calendar, staffing):
        return await call_next(request)

    org_id = admin_organization(request.headers.get("authorization", ""))
    if org_id is None:
        return _json({"detail": "Brak dostępu"}, 401, "auth")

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


def _json(body, status: int, mode: str) -> JSONResponse:
    response = JSONResponse(body, status_code=status)
    response.headers["X-Mock-Mode"] = mode
    return response
