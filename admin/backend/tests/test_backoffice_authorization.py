"""Regresja P0: token konta Admin spoza zespołu platformy (np. "worker" z panelu organizacji)
nie może otworzyć żadnej trasy /api/backoffice."""

import re
import uuid

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin
from utils.security import create_admin_token, hash_admin_password


client = TestClient(app)

HTTP_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE"}


def _walk(routes):
    # FastAPI ≥0.14x trzyma dołączone routery jako _IncludedRouter (original_router), starsze – płaskie APIRoute.
    for route in routes:
        if isinstance(route, APIRoute):
            yield route
        elif getattr(route, "original_router", None) is not None:
            yield from _walk(route.original_router.routes)


def _backoffice_routes() -> list[tuple[str, str]]:
    found = {
        (method, route.path)
        for route in _walk(app.routes)
        if route.path.startswith("/api/backoffice")
        for method in route.methods
        if method in HTTP_METHODS
    }
    # OpenAPI jako drugie, niezależne od wersji źródło (nie widzi tras z include_in_schema=False, stąd suma).
    found |= {
        (method.upper(), path)
        for path, operations in app.openapi()["paths"].items()
        if path.startswith("/api/backoffice")
        for method in operations
        if method.upper() in HTTP_METHODS
    }
    return sorted(found)


BACKOFFICE_ROUTES = _backoffice_routes()


def _admin(role: str, is_active: bool = True) -> tuple[str, dict]:
    email = f"{role}-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    try:
        db.add(Admin(email=email, name=role, role=role, is_active=is_active, hashed_password=hash_admin_password("Qwerty12345")))
        db.commit()
    finally:
        db.close()
    return email, {"Authorization": f"Bearer {create_admin_token(email)}"}


@pytest.fixture(scope="module")
def worker_headers():
    return _admin("worker")[1]


def _concrete(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def test_route_inventory_is_not_empty():
    paths = {path for _, path in BACKOFFICE_ROUTES}
    assert "/api/backoffice/tickets" in paths
    assert "/api/backoffice/document-templates" in paths
    assert len(BACKOFFICE_ROUTES) >= 49


@pytest.mark.parametrize(("method", "path"), BACKOFFICE_ROUTES)
def test_organization_admin_token_is_rejected_on_every_backoffice_route(method, path, worker_headers):
    response = client.request(method, _concrete(path), headers=worker_headers, json={})
    assert response.status_code == 403, f"{method} {path} → {response.status_code}: {response.text[:200]}"


@pytest.mark.parametrize(("method", "path"), BACKOFFICE_ROUTES)
def test_inactive_platform_admin_is_rejected_on_every_backoffice_route(method, path):
    _, headers = _admin("superadmin", is_active=False)
    response = client.request(method, _concrete(path), headers=headers, json={})
    assert response.status_code == 403, f"{method} {path} → {response.status_code}"


def test_organization_admin_cannot_log_in_or_refresh_backoffice_session():
    email, headers = _admin("worker")
    login = client.post("/api/auth/login", json={"email": email, "password": "Qwerty12345"})
    assert login.status_code == 403
    refresh = client.post("/api/auth/refresh", json={"refresh_token": headers["Authorization"].split()[1]})
    assert refresh.status_code == 401


@pytest.mark.parametrize(
    ("role", "allowed", "forbidden"),
    [
        (
            "support_agent",
            ["/api/backoffice/tickets", "/api/backoffice/tenants", "/api/backoffice/dashboard/stats", "/api/backoffice/announcements", "/api/backoffice/document-templates"],
            ["/api/backoffice/team", "/api/backoffice/audit-log"],
        ),
        (
            "finance",
            ["/api/backoffice/tenants", "/api/backoffice/dashboard/health", "/api/backoffice/document-templates", "/api/backoffice/tickets"],
            ["/api/backoffice/team", "/api/backoffice/notifications/deliveries"],
        ),
        (
            "superadmin",
            ["/api/backoffice/tenants", "/api/backoffice/team", "/api/backoffice/audit-log", "/api/backoffice/tickets", "/api/backoffice/document-templates"],
            [],
        ),
    ],
)
def test_platform_roles_keep_their_access(role, allowed, forbidden):
    email, headers = _admin(role)
    login = client.post("/api/auth/login", json={"email": email, "password": "Qwerty12345"})
    assert login.status_code == 200, login.text
    for path in allowed:
        assert client.get(path, headers=headers).status_code == 200, path
    for path in forbidden:
        assert client.get(path, headers=headers).status_code == 403, path


def test_public_document_routes_stay_public():
    assert client.get("/public/documents/nieznany-token").status_code == 404
