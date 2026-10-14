import io
import uuid
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from database import SessionLocal
from main import app
from models import Admin, User
from services.workforce import materials as materials_module
from utils.security import hash_admin_password, hash_password


client = TestClient(app)
PASSWORD = "Qwerty12345"


def _pdf_bytes(pages: int = 2) -> bytes:
    if materials_module.PdfReader is None:
        return b"%PDF-1.4\n% test\n%%EOF"
    from pypdf import PdfWriter

    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=595, height=842)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


@pytest.fixture(autouse=True)
def private_storage(tmp_path, monkeypatch):
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path / "private"))
    return tmp_path / "private"


def _unique(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def _admin(role: str = "worker") -> dict:
    email = f"{_unique('admin')}@example.com"
    db = SessionLocal()
    db.add(Admin(email=email, hashed_password=hash_admin_password(PASSWORD), role=role))
    db.commit()
    db.close()
    response = client.post("/admin/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _performer(instrument: str) -> tuple[dict, int]:
    email = f"{_unique('muzyk')}@example.com"
    db = SessionLocal()
    db.add(User(email=email, hashed_password=hash_password(PASSWORD), role="wykonawca"))
    db.commit()
    db.close()
    login = client.post("/users/login", json={"email": email, "password": PASSWORD})
    assert login.status_code == 200, login.text
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    profile = client.put(
        "/users/workforce/profile",
        headers=headers,
        json={
            "first_name": "Test",
            "last_name": instrument,
            "performer_type": "musician",
            "visibility": "public",
            "instruments": [{"name": instrument, "proficiency": "professional", "is_primary": True}],
        },
    )
    assert profile.status_code == 200, profile.text
    return headers, profile.json()["id"]


def _concert(owner: dict) -> tuple[dict, dict]:
    slug = _unique("filharmonia")
    organization = client.post(
        "/admin/workforce/organizations",
        headers=owner,
        json={"name": f"Filharmonia {slug}", "slug": slug, "status": "active"},
    ).json()
    superadmin = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": PASSWORD}).json()
    event = client.post(
        "/admin/add-event",
        headers={"Authorization": f"Bearer {superadmin['access_token']}"},
        json={
            "title": f"Koncert {slug}",
            "event_date": (date.today() + timedelta(days=40)).isoformat(),
            "start_time": "19:00",
            "location": "Sala",
            "role": "concert",
        },
    )
    assert event.status_code == 200, event.text
    return organization, event.json()


def _position(owner: dict, event_id: int, organization_id: int, title: str, instrument: str) -> dict:
    response = client.post(
        f"/admin/workforce/events/{event_id}/positions",
        headers=owner,
        json={"organization_id": organization_id, "title": title, "instrument": instrument, "quantity": 2},
    )
    assert response.status_code == 201, response.text
    return response.json()


def _engage(owner: dict, performer_headers: dict, position_id: int, profile_id: int, accept: bool = True) -> None:
    engagement = client.post(
        f"/admin/workforce/positions/{position_id}/engagements",
        headers=owner,
        json={"performer_id": profile_id},
    )
    assert engagement.status_code == 201, engagement.text
    if accept:
        accepted = client.patch(
            f"/users/workforce/engagements/{engagement.json()['id']}",
            headers=performer_headers,
            json={"status": "accepted"},
        )
        assert accepted.status_code == 200, accepted.text


def _upload(owner: dict, event_id: int, title: str, section: str | None, content: bytes | None = None, **extra):
    data = {"title": title, "material_type": "part", **extra}
    if section is not None:
        data["target_section"] = section
    return client.post(
        f"/admin/workforce/events/{event_id}/materials",
        headers=owner,
        data=data,
        files={"file": ("glos.pdf", content if content is not None else _pdf_bytes(), "application/pdf")},
    )


def test_performer_sees_only_materials_for_accepted_section():
    owner = _admin()
    organization, event = _concert(owner)
    violins = _position(owner, event["id"], organization["id"], "Skrzypce I", "Skrzypce")
    _position(owner, event["id"], organization["id"], "Wiolonczele", "Wiolonczela")

    violinist, violinist_profile = _performer("Skrzypce")
    _engage(owner, violinist, violins["id"], violinist_profile)
    outsider, _ = _performer("Skrzypce")
    pending, pending_profile = _performer("Skrzypce")
    _engage(owner, pending, violins["id"], pending_profile, accept=False)

    pdf = _pdf_bytes()
    violin_part = _upload(owner, event["id"], "Symfonia V - Skrzypce I", "Skrzypce I", pdf)
    assert violin_part.status_code == 201, violin_part.text
    if materials_module.PdfReader is not None:
        assert violin_part.json()["page_count"] == 2
    assert violin_part.json()["has_file"] is True
    cello_part = _upload(owner, event["id"], "Symfonia V - Wiolonczele", "Wiolonczele").json()
    score = _upload(owner, event["id"], "Symfonia V - partytura", "all", material_type="score").json()
    assert score["target_section"] is None
    hidden = _upload(owner, event["id"], "Wersja robocza", None, is_public_to_cast="false").json()

    listed = client.get(f"/users/workforce/materials?event_id={event['id']}", headers=violinist)
    assert listed.status_code == 200, listed.text
    assert {row["id"] for row in listed.json()} == {violin_part.json()["id"], score["id"]}
    assert set(listed.json()[0]) == {"id", "event_id", "title", "material_type", "target_section", "page_count", "updated_at", "file_etag"}
    assert {row["id"] for row in client.get("/users/workforce/materials", headers=violinist).json()} >= {score["id"]}

    file_response = client.get(f"/users/workforce/materials/{violin_part.json()['id']}/file", headers=violinist)
    assert file_response.status_code == 200, file_response.text
    assert file_response.content == pdf
    assert file_response.headers["content-type"] == "application/pdf"
    assert file_response.headers["content-disposition"].startswith("inline;")
    etag = file_response.headers["etag"]
    assert etag == {row["id"]: row["file_etag"] for row in listed.json()}[violin_part.json()["id"]]
    cached = client.get(
        f"/users/workforce/materials/{violin_part.json()['id']}/file", headers={**violinist, "If-None-Match": etag}
    )
    assert cached.status_code == 304

    for material_id in (cello_part["id"], hidden["id"]):
        assert client.get(f"/users/workforce/materials/{material_id}/file", headers=violinist).status_code == 404
    for headers in (outsider, pending):
        assert client.get(f"/users/workforce/materials?event_id={event['id']}", headers=headers).json() == []
        assert client.get(f"/users/workforce/materials/{score['id']}/file", headers=headers).status_code == 404
        assert client.get(f"/users/workforce/materials/{score['id']}/annotations", headers=headers).status_code == 404
    assert client.get("/users/workforce/materials/999999/file", headers=violinist).status_code == 404
    assert client.get(f"/users/workforce/materials/{score['id']}/annotations", headers=violinist).status_code == 200


def test_material_upload_validation_and_organization_isolation(monkeypatch):
    owner = _admin()
    organization, event = _concert(owner)
    _position(owner, event["id"], organization["id"], "Skrzypce I", "Skrzypce")

    wrong_type = client.post(
        f"/admin/workforce/events/{event['id']}/materials",
        headers=owner,
        data={"title": "Nuty"},
        files={"file": ("nuty.png", b"\x89PNG", "image/png")},
    )
    assert wrong_type.status_code == 415
    fake_pdf = _upload(owner, event["id"], "Nuty", None, b"to nie jest pdf")
    assert fake_pdf.status_code == 415
    assert _upload(owner, event["id"], "Nuty", "Puzony").status_code == 422

    monkeypatch.setattr(materials_module, "MATERIAL_MAX_UPLOAD_MB", 0)
    assert _upload(owner, event["id"], "Za duże", None).status_code == 413
    monkeypatch.setattr(materials_module, "MATERIAL_MAX_UPLOAD_MB", 50)

    material = _upload(owner, event["id"], "Partytura", None)
    assert material.status_code == 201, material.text
    material_id = material.json()["id"]
    downloaded = client.get(f"/admin/workforce/materials/{material_id}/file", headers=owner)
    assert downloaded.status_code == 200 and downloaded.content.startswith(b"%PDF-")

    other_owner = _admin()
    _concert(other_owner)
    assert material_id not in {row["id"] for row in client.get("/admin/workforce/materials", headers=other_owner).json()}
    assert material_id in {row["id"] for row in client.get(f"/admin/workforce/materials?event_id={event['id']}", headers=owner).json()}
    assert client.get(f"/admin/workforce/materials/{material_id}/file", headers=other_owner).status_code == 403
    assert client.delete(f"/admin/workforce/materials/{material_id}", headers=other_owner).status_code == 403
    assert _upload(other_owner, event["id"], "Obce nuty", None).status_code == 403

    assert client.delete(f"/admin/workforce/materials/{material_id}", headers=owner).status_code == 204
    assert client.get(f"/admin/workforce/materials/{material_id}/file", headers=owner).status_code == 404
