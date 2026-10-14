from fastapi.testclient import TestClient
from main import app


client = TestClient(app)


def test_security_headers_on_ping():
    r = client.get("/ping")
    assert r.status_code == 200
    h = r.headers
    assert h.get("X-Content-Type-Options") == "nosniff"
    assert h.get("X-Frame-Options") == "DENY"
    assert h.get("Referrer-Policy") == "no-referrer"

