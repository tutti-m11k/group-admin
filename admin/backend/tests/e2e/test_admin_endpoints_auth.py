import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)
pytestmark = pytest.mark.e2e

@pytest.mark.parametrize("method,url", [
    ("get", "/admin/me"),
    ("post", "/admin/add-admin"),
    ("delete", "/admin/admins/1"),
    ("post", "/admin/add-facility"),
    ("get", "/admin/facilities"),
    ("post", "/admin/add-event"),
    ("get", "/admin/events"),
    ("delete", "/admin/events/1"),
    ("post", "/admin/add-announcement"),
    ("get", "/admin/announcements"),
    ("get", "/admin/announcements/1"),
    ("delete", "/admin/announcements/1"),
])
def test_admin_endpoints_require_auth(method, url):
    response = getattr(client, method)(url)
    assert response.status_code == 401
