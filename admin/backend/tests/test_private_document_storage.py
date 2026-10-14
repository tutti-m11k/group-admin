from fastapi.testclient import TestClient

from main import app
from utils.object_storage import ObjectNotFoundError, ObjectStorage


client = TestClient(app)


def _admin_headers():
    response = client.post(
        "/admin/login",
        json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_local_private_storage_roundtrip_and_key_validation(tmp_path, monkeypatch):
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path))
    storage = ObjectStorage()

    storage.put("contracts/1/example.pdf", b"private", "application/pdf")
    assert storage.get("contracts/1/example.pdf") == b"private"
    storage.delete("contracts/1/example.pdf")

    try:
        storage.get("contracts/1/example.pdf")
    except ObjectNotFoundError:
        pass
    else:
        raise AssertionError("Usunięty obiekt nadal istnieje")

    try:
        storage.put("../outside.pdf", b"unsafe")
    except ValueError:
        pass
    else:
        raise AssertionError("Storage zaakceptował klucz wychodzący poza katalog")


def test_facility_documents_use_private_storage(tmp_path, monkeypatch):
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path / "private-storage"))
    headers = _admin_headers()
    facilities = client.get("/admin/facilities", headers=headers)
    assert facilities.status_code == 200, facilities.text
    facility_id = facilities.json()[0]["id"]
    content = b"%PDF-1.4\nprivate facility document\n%%EOF"

    uploaded = client.post(
        f"/admin/billing/facilities/{facility_id}/documents",
        headers=headers,
        files={"file": ("rozliczenie-zolc.pdf", content, "application/pdf")},
    )
    assert uploaded.status_code == 201, uploaded.text
    document_id = uploaded.json()["id"]

    downloaded = client.get(
        f"/admin/billing/documents/{document_id}/download",
        headers=headers,
    )
    assert downloaded.status_code == 200, downloaded.text
    assert downloaded.content == content
    assert downloaded.headers["cache-control"] == "private, no-store"
    assert "filename*=UTF-8''" in downloaded.headers["content-disposition"]

    deleted = client.delete(f"/admin/billing/documents/{document_id}", headers=headers)
    assert deleted.status_code == 204, deleted.text
