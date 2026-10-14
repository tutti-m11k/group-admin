from importlib import reload
import io
import os
from fastapi.testclient import TestClient
from main import app


client = TestClient(app)


def admin_token():
    res = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_upload_strips_path_components(tmp_path, monkeypatch):
    # 1) Ustaw katalog na czas testu
    monkeypatch.setenv("MATERIALS_DIR", str(tmp_path))

    # 2) Przeładuj moduł, żeby wczytał nowe ENV
    import services.admin_materials.logic as logic
    reload(logic)

    # 3) (jeśli tworzysz TestClient tutaj — zrób to PO ustawieniu ENV)
    # from main import app
    # client = TestClient(app)

    h = {"Authorization": f"Bearer {admin_token()}"}
    files = {"file": ("nested/../evil.pdf", io.BytesIO(b"%PDF-1.4 test"), "application/pdf")}
    r = client.post("/admin/materials/upload", files=files, headers=h)
    assert r.status_code == 200
    assert r.json()["filename"].endswith("evil.pdf")

    path = logic.MATERIALS_DIR / "evil.pdf"
    assert path.exists()


def test_traversal_blocked_on_get_and_delete():
    h = {"Authorization": f"Bearer {admin_token()}"}
    r = client.get("/admin/materials/../evil.pdf", headers=h)
    assert r.status_code in (400, 404)
    r2 = client.delete("/admin/materials/../evil.pdf", headers=h)
    assert r2.status_code in (400, 404)


def test_invalid_pagination_rejected():
    h = {"Authorization": f"Bearer {admin_token()}"}
    r = client.get("/admin/materials", params={"page": 0, "page_size": 5000}, headers=h)
    # Query validators enforce bounds
    assert r.status_code == 422

