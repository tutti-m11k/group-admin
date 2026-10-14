from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def admin_token():
    r = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    assert r.status_code == 200
    return r.json()["access_token"]


def user_token(email="wilq.tester@gmail.com", password="Qwerty12345", facility_code="FC-001"):
    r = client.post(
        "/users/login",
        json={"email": email, "password": password, "facility_code": facility_code},
    )
    assert r.status_code == 200
    return r.json()["access_token"]


def test_admin_create_and_get_lesson_with_assets():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = {
        "title": "Lekcja 1",
        "description": "Wprowadzenie",
        "all_facilities": True,
        "assets": [
            {"kind": "video", "title": "Film 1", "filepath": "videos/intro.mp4", "order_index": 0},
            {"kind": "audio", "title": "Audio 1", "filepath": "audio/song.mp3", "order_index": 1},
            {"kind": "pdf", "title": "Karta pracy", "filepath": "docs/card1.pdf", "order_index": 2},
            {"kind": "doc", "title": "Dokument", "filepath": "docs/card1.docx", "order_index": 3},
            {"kind": "image", "title": "Obrazek", "filepath": "images/img1.png", "order_index": 4},
            {"kind": "other", "title": "Archiwum", "filepath": "files/archive.bin", "order_index": 5},
            {"kind": "video", "title": "Film link", "url": "https://youtu.be/xyz", "order_index": 6},
            {"kind": "link", "title": "Zasób", "url": "https://example.com", "order_index": 7},
        ],
    }
    r = client.post("/admin/lessons", json=payload, headers=h)
    assert r.status_code == 200, r.text
    created = r.json()
    assert created["title"] == "Lekcja 1"
    assert created["all_facilities"] is True
    assert len(created["assets"]) == 8
    # Check ordering by order_index
    titles = [a["title"] for a in created["assets"]]
    assert titles == [
        "Film 1",
        "Audio 1",
        "Karta pracy",
        "Dokument",
        "Obrazek",
        "Archiwum",
        "Film link",
        "Zasób",
    ]
    kinds = [a["kind"] for a in created["assets"]]
    assert kinds == [
        "video",
        "audio",
        "pdf",
        "doc",
        "image",
        "other",
        "video",
        "link",
    ]

    # Fetch by id
    lid = created["id"]
    r2 = client.get(f"/admin/lessons/{lid}", headers=h)
    assert r2.status_code == 200


def test_user_list_and_get_lesson_respects_role_and_facility_and_urls():
    h = {"Authorization": f"Bearer {admin_token()}"}
    # Create a lesson for parents only and only for specific facility (assume id=1 exists from seed/migrations)
    # To be robust, fetch facilities list is not available, so use id 1 as common in tests db
    payload = {
        "title": "Rodzic PDF/VID",
        "description": "Materiały",
        "active": True,
        "teacher_visible": False,
        "parent_visible": True,
        "all_facilities": False,
        "facility_ids": [1],
        "assets": [
            {"kind": "pdf", "title": "Karta", "filepath": "docs/print.pdf", "order_index": 0},
            {"kind": "video", "title": "Intro", "filepath": "videos/intro.mp4", "order_index": 1},
            {"kind": "audio", "title": "Audio", "filepath": "audio/song.mp3", "order_index": 2},
            {"kind": "doc", "title": "Dok", "filepath": "docs/notes.docx", "order_index": 3},
            {"kind": "image", "title": "Obraz", "filepath": "images/pic.png", "order_index": 4},
            {"kind": "other", "title": "Inne", "filepath": "files/archive.bin", "order_index": 5},
            {"kind": "video", "title": "YT", "url": "https://youtu.be/abc", "order_index": 6},
            {"kind": "link", "title": "Link", "url": "https://example.com", "order_index": 7},
        ],
    }
    created = client.post("/admin/lessons", json=payload, headers=h).json()
    lid = created["id"]

    # Parent user from FC-001 sees it
    uh = {"Authorization": f"Bearer {user_token()}"}
    rlist = client.get("/users/lessons", headers=uh)
    assert rlist.status_code == 200
    ids = [it["id"] for it in rlist.json()["items"]]
    assert lid in ids

    # Get details for user
    rget = client.get(f"/users/lessons/{lid}", headers=uh)
    assert rget.status_code == 200
    body = rget.json()
    titles = [a["title"] for a in body["assets"]]
    assert titles == ["Karta", "Intro", "Audio", "Dok", "Obraz", "Inne", "YT", "Link"]
    # Check URLs per asset type
    assets = {a["title"]: a for a in body["assets"]}
    pdf = assets["Karta"]
    video_file = assets["Intro"]
    audio_file = assets["Audio"]
    doc_file = assets["Dok"]
    image_file = assets["Obraz"]
    other_file = assets["Inne"]
    video_url = assets["YT"]
    link_asset = assets["Link"]

    assert pdf["kind"] == "pdf" and pdf["download_url"].startswith("/users/materials/") and "download=true" in pdf["download_url"]
    assert video_file["kind"] == "video" and video_file["stream_url"].startswith("/users/materials/") and "download=false" in video_file["stream_url"]
    assert audio_file["kind"] == "audio" and audio_file["stream_url"].startswith("/users/materials/") and "download=false" in audio_file["stream_url"]
    assert doc_file["kind"] == "doc" and doc_file["download_url"].startswith("/users/materials/")
    assert other_file["kind"] == "other" and other_file["download_url"].startswith("/users/materials/")
    assert image_file["kind"] == "image" and image_file["url"].startswith("/users/materials/") and "download=false" in image_file["url"]
    assert video_url["kind"] == "video" and video_url["url"].startswith("http")
    assert link_asset["kind"] == "link" and link_asset["url"].startswith("http")

    # Teacher should not see (role mismatch) — create teacher
    # Create teacher via admin endpoint
    radd = client.post(
        "/admin/add-user",
        json={"email": "teacher@test.com", "password": "Passw0rd!", "facility_code": "FC-001", "role": "nauczyciel"},
        headers=h,
    )
    assert radd.status_code == 200
    th = {"Authorization": f"Bearer {user_token(email='teacher@test.com', password='Passw0rd!')}"}
    rlist_t = client.get("/users/lessons", headers=th)
    ids_t = [it["id"] for it in rlist_t.json()["items"]]
    assert lid not in ids_t


def test_lesson_asset_doc_requires_filepath_validation():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = {
        "title": "Walidacja",
        "description": "",
        "all_facilities": True,
        "assets": [
            {"kind": "doc", "title": "Dok", "order_index": 0},
        ],
    }
    r = client.post("/admin/lessons", json=payload, headers=h)
    assert r.status_code == 422
    assert "doc requires filepath" in r.text


def test_lesson_asset_audio_requires_source_validation():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = {
        "title": "Walidacja audio",
        "description": "",
        "all_facilities": True,
        "assets": [
            {"kind": "audio", "title": "Audio", "order_index": 0},
        ],
    }
    r = client.post("/admin/lessons", json=payload, headers=h)
    assert r.status_code == 422
    assert "audio requires either filepath or url" in r.text


def test_lesson_asset_audio_supports_url_only():
    h = {"Authorization": f"Bearer {admin_token()}"}
    payload = {
        "title": "Audio url",
        "description": "",
        "all_facilities": True,
        "assets": [
            {"kind": "audio", "title": "Stream", "url": "https://cdn.example/audio.mp3", "order_index": 0},
        ],
    }
    r = client.post("/admin/lessons", json=payload, headers=h)
    assert r.status_code == 200, r.text
