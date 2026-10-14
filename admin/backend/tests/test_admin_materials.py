from main import app
from fastapi.testclient import TestClient
from services.admin_materials import logic

client = TestClient(app)


def get_token():
    res = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_materials_crud(tmp_path, monkeypatch):
    monkeypatch.setattr(logic, "MATERIALS_DIR", tmp_path)

    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}

    data = b"hello world"
    files = {"file": ("test.pdf", data, "application/pdf")}
    upload = client.post("/admin/materials/upload", files=files, headers=headers)
    assert upload.status_code == 200
    assert (tmp_path / "test.pdf").exists()

    listed = client.get("/admin/materials", headers=headers)
    assert listed.status_code == 200
    payload = listed.json()
    assert payload["total"] == 1
    assert any(item["name"] == "test.pdf" for item in payload["items"])
    assert payload["items"][0]["mime"] == "application/pdf"

    download = client.get("/admin/materials/test.pdf", headers=headers)
    assert download.status_code == 200
    assert download.content == data
    assert download.headers["Content-Disposition"].startswith("attachment; filename=")
    assert download.headers["Content-Length"] == str(len(data))

    polish_data = b"polish material"
    polish_files = {"file": ("wie\u017ca.pdf", polish_data, "application/pdf")}
    upload_pl = client.post("/admin/materials/upload", files=polish_files, headers=headers)
    assert upload_pl.status_code == 200
    assert (tmp_path / "wie\u017ca.pdf").exists()

    listed_pl = client.get("/admin/materials", headers=headers)
    assert listed_pl.status_code == 200
    payload_pl = listed_pl.json()
    assert payload_pl["total"] == 2
    assert any(item["name"] == "wie\u017ca.pdf" for item in payload_pl["items"])

    download_pl = client.get("/admin/materials/wie\u017ca.pdf", headers=headers)
    assert download_pl.status_code == 200
    assert download_pl.content == polish_data
    assert (
        download_pl.headers["Content-Disposition"]
        == "attachment; filename=\"wieza.pdf\"; filename*=UTF-8''wie%C5%BCa.pdf"
    )

    assert download_pl.headers["Content-Length"] == str(len(polish_data))

    range_headers = headers | {"Range": "bytes=0-3"}
    partial = client.get("/admin/materials/test.pdf?download=false", headers=range_headers)
    assert partial.status_code == 206
    assert partial.content == data[:4]
    assert partial.headers["Accept-Ranges"] == "bytes"
    assert partial.headers["Content-Range"] == f"bytes 0-3/{len(data)}"
    assert partial.headers["Content-Length"] == "4"
    assert "Content-Disposition" not in partial.headers

    delete = client.delete("/admin/materials/test.pdf", headers=headers)
    assert delete.status_code == 200
    assert not (tmp_path / "test.pdf").exists()

    delete_pl = client.delete("/admin/materials/wie\u017ca.pdf", headers=headers)
    assert delete_pl.status_code == 200
    assert not (tmp_path / "wie\u017ca.pdf").exists()
