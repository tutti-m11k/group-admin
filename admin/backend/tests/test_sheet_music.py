"""Wymagania nutowe (MVP-15) i nuty widoczne dla opublikowanego składu (MVP-25).

Lata sezonów (2083+) nie pokrywają się z innymi testami.
"""

import pytest
from fastapi.testclient import TestClient

from main import app
from tests.test_lineups import _admin, _event, _org_id, _require, _section, _staff_id, _user
from tests.test_workforce_materials import _pdf_bytes

client = TestClient(app)


@pytest.fixture(autouse=True)
def private_storage(tmp_path, monkeypatch):
    monkeypatch.setenv("OBJECT_STORAGE_BACKEND", "local")
    monkeypatch.setenv("OBJECT_STORAGE_LOCAL_ROOT", str(tmp_path / "private"))


def _program(event_id: int, items: list[dict]) -> list[dict]:
    response = client.put(f"/admin/events/{event_id}/program", headers=_admin("inspektor"), json={"items": items})
    assert response.status_code == 200, response.text
    return response.json()["items"]


def _upload(event_id: int, headers: dict, **fields) -> dict:
    data = {"title": "Głos", "material_type": "part", **{key: str(value) for key, value in fields.items()}}
    response = client.post(
        f"/admin/workforce/events/{event_id}/materials",
        headers=headers,
        data=data,
        files={"file": ("glos.pdf", _pdf_bytes(), "application/pdf")},
    )
    return response


def test_sheet_requirements_follow_program_and_permissions():
    org_id = _org_id()
    violins, cellos = _section(org_id, "Skrzypce I"), _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2083)
    _require(event_id, {violins: 4, cellos: 2})
    mahler, kilar = _program(event_id, [{"composer": "Mahler", "title": "Symfonia nr 1"}, {"composer": "Kilar", "title": "Orawa"}])
    librarian = _admin("biblioteka")
    url = f"/admin/events/{event_id}/sheet-requirements"

    empty = client.get(url, headers=librarian).json()
    assert empty["can_edit"] is True and empty["cells"] == []
    assert {section["id"] for section in empty["sections"]} == {violins, cellos}
    assert client.get(url, headers=_admin("kadry")).json()["can_edit"] is False
    assert client.put(url, headers=_admin("kadry"), json={"items": []}).status_code == 403

    cells = [
        {"program_item_id": mahler["id"], "section_id": cellos, "parts_count": 2, "notes": "z kodą"},
        {"program_item_id": mahler["id"], "section_id": violins, "parts_count": 4},
        {"program_item_id": kilar["id"], "section_id": cellos, "parts_count": 1, "status": "ready"},
    ]
    saved = client.put(url, headers=librarian, json={"items": cells})
    assert saved.status_code == 200, saved.text
    assert saved.json()["missing_count"] == 2

    duplicate = client.put(url, headers=librarian, json={"items": cells[:1] * 2})
    assert duplicate.status_code == 422

    _program(
        event_id,
        [
            {"id": kilar["id"], "composer": "Kilar", "title": "Orawa"},
            {"id": mahler["id"], "composer": "Mahler", "title": "Symfonia nr 1 D-dur"},
        ],
    )
    reordered = client.get(url, headers=librarian).json()
    assert [item["id"] for item in reordered["program_items"]] == [kilar["id"], mahler["id"]]
    assert len(reordered["cells"]) == 3

    _program(event_id, [{"id": mahler["id"], "composer": "Mahler", "title": "Symfonia nr 1 D-dur"}])
    pruned = client.get(url, headers=librarian).json()
    assert {(cell["program_item_id"], cell["section_id"]) for cell in pruned["cells"]} == {
        (mahler["id"], cellos),
        (mahler["id"], violins),
    }


def test_published_lineup_sees_sheet_music_of_own_section():
    org_id = _org_id()
    violins, cellos = _section(org_id, "Skrzypce I"), _section(org_id, "Wiolonczele")
    event_id, _ = _event(org_id, 2085, published=True)
    _require(event_id, {violins: 1, cellos: 1})
    [mahler] = _program(event_id, [{"composer": "Mahler", "title": "Symfonia nr 1"}])
    librarian = _admin("biblioteka")

    other_event, _ = _event(org_id, 2087)
    [foreign_item] = _program(other_event, [{"title": "Inny utwór"}])
    wrong = _upload(event_id, librarian, section_id=cellos, program_item_id=foreign_item["id"])
    assert wrong.status_code == 422

    cello_part = _upload(event_id, librarian, title="Mahler 1 — wiolonczele", section_id=cellos, program_item_id=mahler["id"])
    assert cello_part.status_code == 201, cello_part.text
    violin_part = _upload(event_id, librarian, title="Mahler 1 — skrzypce", section_id=violins, program_item_id=mahler["id"])
    assert violin_part.status_code == 201, violin_part.text
    score = _upload(event_id, librarian, title="Program koncertu", material_type="other")
    assert score.status_code == 201, score.text

    sheet = client.get(f"/admin/events/{event_id}/sheet-requirements", headers=librarian).json()
    cell = next((cell for cell in sheet["cells"] if cell["section_id"] == cellos), None)
    assert cell is not None, sheet
    assert cell["status"] == "ready" and [item["title"] for item in cell["materials"]] == ["Mahler 1 — wiolonczele"]

    musician = _user("muzyk")
    materials_url = f"/users/workforce/materials?event_id={event_id}"
    assert client.get(materials_url, headers=musician).json() == []

    inspector = _admin("inspektor")
    base = f"/admin/lineups/events/{event_id}/sections/{cellos}"
    assert client.put(base, headers=inspector, json={"staff_ids": [_staff_id("muzyk")]}).status_code == 200
    for action in ("submit", "approve"):
        assert client.post(f"{base}/{action}", headers=inspector).status_code == 200
    assert client.get(materials_url, headers=musician).json() == [], "przed publikacją składu nut nie widać"
    assert client.post(f"{base}/publish", headers=inspector).status_code == 200

    visible = client.get(materials_url, headers=musician).json()
    assert {row["title"] for row in visible} == {"Mahler 1 — wiolonczele", "Program koncertu"}
    cello_id = cello_part.json()["id"]
    assert client.get(f"/users/workforce/materials/{cello_id}/file", headers=musician).status_code == 200
    assert client.get(f"/users/workforce/materials/{violin_part.json()['id']}/file", headers=musician).status_code == 404

    concertmaster = _user("koncertmistrz")
    assert client.get(materials_url, headers=concertmaster).json() == [], "skrzypce nie mają opublikowanego składu"
    assert client.get(f"/users/workforce/materials/{violin_part.json()['id']}/file", headers=concertmaster).status_code == 404
