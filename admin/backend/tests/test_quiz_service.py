from fastapi.testclient import TestClient
from main import app
import pytest


client = TestClient(app)


def admin_token():
    r = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert r.status_code == 200
    return r.json()["access_token"]


def user_token():
    r = client.post(
        "/users/login",
        json={
            "email": "wilq.tester@gmail.com",
            "password": "Qwerty12345",
            "facility_code": "FC-001",
        },
    )
    assert r.status_code == 200
    return r.json()["access_token"]


def make_quiz_payload(title="Muzyka Klasyczna", items=None, active=True):
    if items is None:
        items = [
            {"question": "Kto skomponował 5. Symfonię?", "answers": ["Beethoven", "Chopin", "Mozart"], "correct_index": 0},
            {"question": "Ile strun ma skrzypce?", "answers": ["4", "5", "6"], "correct_index": 0},
        ]
    return {"title": title, "items": items, "active": active}


def test_admin_create_and_get_quiz():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = make_quiz_payload()
    r = client.post("/admin/quiz", json=payload, headers=h)
    assert r.status_code == 200, r.text
    created = r.json()
    assert created["id"] > 0
    assert created["title"] == payload["title"]
    assert created["active"] is True
    assert isinstance(created["items"], list) and len(created["items"]) == 2

    # Get by id
    r2 = client.get(f"/admin/quiz/{created['id']}", headers=h)
    assert r2.status_code == 200
    got = r2.json()
    assert got["id"] == created["id"]
    assert got["items"][0]["question"] == payload["items"][0]["question"]


def test_admin_list_quizzes_contains_created_and_sorted():
    h = {"Authorization": f"Bearer {admin_token()}"}
    # Create two quizzes
    q1 = client.post("/admin/quiz", json=make_quiz_payload(title="Q1"), headers=h).json()
    q2 = client.post("/admin/quiz", json=make_quiz_payload(title="Q2"), headers=h).json()

    r = client.get("/admin/quiz", headers=h)
    assert r.status_code == 200
    data = r.json()
    assert "items" in data and isinstance(data["items"], list)
    ids = [it["id"] for it in data["items"]]
    # list_quizzes is ordered desc by id, so last created first
    assert ids[0] == q2["id"]
    assert q1["id"] in ids and q2["id"] in ids


def test_admin_update_quiz_toggle_active_and_title():
    h = {"Authorization": f"Bearer {admin_token()}"}
    created = client.post("/admin/quiz", json=make_quiz_payload(title="Start", active=True), headers=h).json()
    qid = created["id"]

    # Update title and deactivate
    upd = {"title": "Nowy Tytuł", "active": False}
    r = client.put(f"/admin/quiz/{qid}", json=upd, headers=h)
    assert r.status_code == 200
    after = r.json()
    assert after["title"] == "Nowy Tytuł"
    assert after["active"] is False

    # Admin can still fetch
    r2 = client.get(f"/admin/quiz/{qid}", headers=h)
    assert r2.status_code == 200

    # User should not see inactive
    uh = {"Authorization": f"Bearer {user_token()}"}
    r3 = client.get(f"/users/quizzes/{qid}", headers=uh)
    assert r3.status_code == 404


def test_user_list_quizzes_filters_inactive():
    h = {"Authorization": f"Bearer {admin_token()}"}
    # Create one active and one inactive
    qa = client.post("/admin/quiz", json=make_quiz_payload(title="Active", active=True), headers=h).json()
    qi = client.post("/admin/quiz", json=make_quiz_payload(title="Inactive", active=False), headers=h).json()

    uh = {"Authorization": f"Bearer {user_token()}"}
    r = client.get("/users/quizzes", headers=uh)
    assert r.status_code == 200
    titles = [it["title"] for it in r.json()["items"]]
    assert "Active" in titles
    assert "Inactive" not in titles


def test_user_list_contains_counts():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = make_quiz_payload(title="Countable", items=[
        {"question": "Q1", "answers": ["A"]},
        {"question": "Q2", "answers": ["A"]},
        {"question": "Q3", "answers": ["A"]},
    ])
    created = client.post("/admin/quiz", json=payload, headers=h).json()

    uh = {"Authorization": f"Bearer {user_token()}"}
    r = client.get("/users/quizzes", headers=uh)
    assert r.status_code == 200
    items = r.json()["items"]
    found = next((it for it in items if it["id"] == created["id"]), None)
    assert found is not None
    assert found["question_count"] == 3
    assert "last_answered_count" in found and isinstance(found["last_answered_count"], int)


def test_user_can_update_progress_and_list_reflects():
    # Create quiz with 4 questions
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = make_quiz_payload(title="ProgressQuiz", items=[
        {"question": "Q1", "answers": ["A"]},
        {"question": "Q2", "answers": ["A"]},
        {"question": "Q3", "answers": ["A"]},
        {"question": "Q4", "answers": ["A"]},
    ])
    created = client.post("/admin/quiz", json=payload, headers=h).json()
    qid = created["id"]

    # User updates progress
    uh = {"Authorization": f"Bearer {user_token()}"}
    r1 = client.post(f"/users/quizzes/{qid}/progress", json={"answered_count": 2}, headers=uh)
    assert r1.status_code == 200
    assert r1.json()["last_answered_count"] == 2

    # List should reflect 2
    r_list = client.get("/users/quizzes", headers=uh)
    assert r_list.status_code == 200
    items = r_list.json()["items"]
    found = next((it for it in items if it["id"] == qid), None)
    assert found is not None
    assert found["question_count"] == 4
    assert found["last_answered_count"] == 2

    # Update to 3
    r2 = client.post(f"/users/quizzes/{qid}/progress", json={"answered_count": 3}, headers=uh)
    assert r2.status_code == 200
    assert r2.json()["last_answered_count"] == 3

    # List should reflect 3
    r_list2 = client.get("/users/quizzes", headers=uh)
    found2 = next((it for it in r_list2.json()["items"] if it["id"] == qid), None)
    assert found2 is not None and found2["last_answered_count"] == 3


def test_user_get_quiz_active_ok():
    h = {"Authorization": f"Bearer {admin_token()}"}
    created = client.post("/admin/quiz", json=make_quiz_payload(title="UserOK", active=True), headers=h).json()
    uh = {"Authorization": f"Bearer {user_token()}"}
    r = client.get(f"/users/quizzes/{created['id']}", headers=uh)
    assert r.status_code == 200
    body = r.json()
    assert body["title"] == "UserOK"
    assert len(body["items"]) >= 1


def test_admin_auth_required_and_user_cannot_access_admin_routes():
    # No auth
    r = client.get("/admin/quiz")
    assert r.status_code in (401, 403)

    # User token should not pass admin
    uh = {"Authorization": f"Bearer {user_token()}"}
    r2 = client.get("/admin/quiz", headers=uh)
    assert r2.status_code in (401, 403)


@pytest.mark.parametrize(
    "payload,expected_status",
    [
        ({"items": []}, 422),  # missing title
        ({"title": " ", "items": []}, 422),  # empty title (min_length)
        ({"title": "Valid", "items": []}, 200),  # allow empty items list
        ({"title": "Valid", "items": [{"question": "Q", "answers": []}]}, 200),
    ],
)
def test_admin_create_quiz_validation(payload, expected_status):
    h = {"Authorization": f"Bearer {admin_token()}"}
    r = client.post("/admin/quiz", json=payload, headers=h)
    assert r.status_code == expected_status


def test_admin_items_include_correct_index_and_user_does_not_leak():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = make_quiz_payload(title="Correctness", items=[
        {"question": "Q1", "answers": ["A", "B"], "correct_index": 1},
        {"question": "Q2", "answers": ["X", "Y", "Z"], "correct_index": 0},
    ])
    created = client.post("/admin/quiz", json=payload, headers=h).json()
    qid = created["id"]

    # Admin GET exposes correct_index
    r_admin = client.get(f"/admin/quiz/{qid}", headers=h)
    assert r_admin.status_code == 200
    admin_items = r_admin.json()["items"]
    assert admin_items[0]["correct_index"] == 1
    assert admin_items[1]["correct_index"] == 0

    # User GET must NOT expose correct_index
    uh = {"Authorization": f"Bearer {user_token()}"}
    r_user = client.get(f"/users/quizzes/{qid}", headers=uh)
    assert r_user.status_code == 200
    user_items = r_user.json()["items"]
    assert "correct_index" not in user_items[0]
    assert "correct_index" not in user_items[1]


def test_admin_delete_quiz_and_visibility():
    h = {"Authorization": f"Bearer {admin_token()}"}
    # Create quiz
    created = client.post("/admin/quiz", json=make_quiz_payload(title="ToDelete"), headers=h).json()
    qid = created["id"]

    # Ensure it appears in admin list
    r_list_before = client.get("/admin/quiz", headers=h)
    assert r_list_before.status_code == 200
    ids_before = [it["id"] for it in r_list_before.json()["items"]]
    assert qid in ids_before

    # Delete
    r_del = client.delete(f"/admin/quiz/{qid}", headers=h)
    assert r_del.status_code == 200
    body = r_del.json()
    assert body.get("deleted") is True and body.get("id") == qid

    # Getting it as admin should now be 404
    r_get_admin = client.get(f"/admin/quiz/{qid}", headers=h)
    assert r_get_admin.status_code == 404

    # It should not appear in admin list anymore
    r_list_after = client.get("/admin/quiz", headers=h)
    assert r_list_after.status_code == 200
    ids_after = [it["id"] for it in r_list_after.json()["items"]]
    assert qid not in ids_after

    # User should also not see it
    uh = {"Authorization": f"Bearer {user_token()}"}
    r_get_user = client.get(f"/users/quizzes/{qid}", headers=uh)
    assert r_get_user.status_code == 404


def test_admin_delete_nonexistent_quiz_returns_404():
    h = {"Authorization": f"Bearer {admin_token()}"}
    # Pick a large unlikely id
    r = client.delete("/admin/quiz/999999", headers=h)
    assert r.status_code == 404


def test_user_cannot_delete_quiz():
    h = {"Authorization": f"Bearer {admin_token()}"}
    created = client.post("/admin/quiz", json=make_quiz_payload(title="NoUserDelete"), headers=h).json()
    qid = created["id"]

    uh = {"Authorization": f"Bearer {user_token()}"}
    r = client.delete(f"/admin/quiz/{qid}", headers=uh)
    assert r.status_code in (401, 403)

    # Verify still exists for admin
    r2 = client.get(f"/admin/quiz/{qid}", headers=h)
    assert r2.status_code == 200
