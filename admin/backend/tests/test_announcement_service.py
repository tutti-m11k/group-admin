from fastapi.testclient import TestClient
from main import app
import random

client = TestClient(app)


def get_token():
    res = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    return res.json()["access_token"]


def test_crud_announcement():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)

    # create
    create = client.post(
        "/admin/add-announcement",
        headers=headers,
        json={"title": f"Test {rand}", "message": "To jest pierwszy komunikat", "facility_codes": ["FC-001", "TEST123"]}
    )
    assert create.status_code == 200
    ann = create.json()
    ann_id = ann["id"]
    assert set(ann["facility_codes"]) == {"FC-001", "TEST123"}

    # list
    listed = client.get("/admin/announcements", headers=headers)
    assert listed.status_code == 200
    assert any(a["id"] == ann_id for a in listed.json())

    # get single
    single = client.get(f"/admin/announcements/{ann_id}", headers=headers)
    assert single.status_code == 200
    assert single.json()["id"] == ann_id

    # update
    upd = client.put(
        f"/admin/announcements/{ann_id}",
        headers=headers,
        json={"title": f"Test {rand} updated", "facility_codes": []}
    )
    assert upd.status_code == 200
    assert upd.json()["facility_codes"] == []

    # delete
    delete = client.delete(f"/admin/announcements/{ann_id}", headers=headers)
    assert delete.status_code == 200


def test_facility_deletion_updates_announcements():
    token = get_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)
    code = f"DEL{rand}"

    # create facility
    fac = client.post(
        "/admin/add-facility",
        headers=headers,
        json={"code": code, "name": "Del Facility", "email": f"{code}@test.com"}
    )
    assert fac.status_code == 200

    # create announcement with that facility
    ann = client.post(
        "/admin/add-announcement",
        headers=headers,
        json={"title": "A", "message": "B", "facility_codes": [code]}
    )
    ann_id = ann.json()["id"]

    # delete facility
    client.delete(f"/admin/facilities/{fac.json()['id']}", headers=headers)

    # announcement should no longer reference facility
    get_ann = client.get(f"/admin/announcements/{ann_id}", headers=headers)
    assert get_ann.status_code == 200
    assert get_ann.json()["facility_codes"] == []

    # cleanup
    client.delete(f"/admin/announcements/{ann_id}", headers=headers)

