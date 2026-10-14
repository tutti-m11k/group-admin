import random
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def get_auth_token():
    login = client.post("/admin/login", json={
        "email": "wilq.tester@gmail.com",
        "password": "Qwerty12345"
    })
    return login.json().get("access_token")


def test_create_get_update_delete_facility():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)

    # Create facility
    create_resp = client.post(
        "/admin/add-facility",
        headers=headers,
        json={
            "code": f"TEST{rand}",
            "name": f"Test Facility {rand}",
            "email": f"facility{rand}@test.com"
        }
    )
    assert create_resp.status_code == 200
    facility = create_resp.json()
    facility_id = facility["id"]
    assert facility["code"] == f"TEST{rand}"

    # Get all facilities
    list_resp = client.get("/admin/facilities", headers=headers)
    assert list_resp.status_code == 200
    assert any(f["id"] == facility_id for f in list_resp.json())

    # Get single facility
    single_resp = client.get(f"/admin/facilities/{facility_id}", headers=headers)
    assert single_resp.status_code == 200
    assert single_resp.json()["id"] == facility_id

    # Update facility
    update_resp = client.put(
        f"/admin/facilities/{facility_id}",
        headers=headers,
        json={
            "code": f"UPDATED{rand}",
            "name": "Updated Facility",
            "email": f"updated{rand}@test.com"
        }
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["code"] == f"UPDATED{rand}"

    # Delete facility
    delete_resp = client.delete(f"/admin/facilities/{facility_id}", headers=headers)
    assert delete_resp.status_code == 200

    # Verify deletion
    get_deleted = client.get(f"/admin/facilities/{facility_id}", headers=headers)
    assert get_deleted.status_code == 404

def test_create_facility_code_normalization():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)
    raw_code = f"  testCode{rand}  "
    normalized_code = raw_code.strip().upper()

    # Create
    create = client.post("/admin/add-facility", headers=headers, json={
        "code": raw_code,
        "name": "Normalize Test",
        "email": f"normalize{rand}@test.com"
    })
    assert create.status_code == 200
    assert create.json()["code"] == normalized_code

    # Clean up
    facility_id = create.json()["id"]
    client.delete(f"/admin/facilities/{facility_id}", headers=headers)

def test_create_duplicate_facility_code_fails():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)
    code = f"DUPLICATE{rand}"

    # Create first
    resp1 = client.post("/admin/add-facility", headers=headers, json={
        "code": code,
        "name": "First",
        "email": f"first{rand}@test.com"
    })
    assert resp1.status_code == 200
    facility_id = resp1.json()["id"]

    # Try to create second with same code but different casing/spaces
    resp2 = client.post("/admin/add-facility", headers=headers, json={
        "code": f"  {code.lower()}  ",
        "name": "Second",
        "email": f"second{rand}@test.com"
    })
    assert resp2.status_code == 409
    assert "Kod placówki już istnieje" in resp2.text

    # Clean up
    client.delete(f"/admin/facilities/{facility_id}", headers=headers)

def test_update_facility_conflicting_code():
    token = get_auth_token()
    headers = {"Authorization": f"Bearer {token}"}
    rand = random.randint(1000, 9999)

    # Create two facilities
    resp1 = client.post("/admin/add-facility", headers=headers, json={
        "code": f"C1{rand}",
        "name": "C1",
        "email": f"c1{rand}@test.com"
    })
    resp2 = client.post("/admin/add-facility", headers=headers, json={
        "code": f"C2{rand}",
        "name": "C2",
        "email": f"c2{rand}@test.com"
    })
    id1 = resp1.json()["id"]
    id2 = resp2.json()["id"]

    # Try to update C2 to code used by C1
    update = client.put(f"/admin/facilities/{id2}", headers=headers, json={
        "code": f"  {resp1.json()['code']}  ",
        "name": "Conflict",
        "email": f"conflict{rand}@test.com"
    })
    assert update.status_code == 400
    assert "jest już wykorzystywany" in update.text

    # Clean up
    client.delete(f"/admin/facilities/{id1}", headers=headers)
    client.delete(f"/admin/facilities/{id2}", headers=headers)

