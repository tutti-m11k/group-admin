from fastapi.testclient import TestClient
from datetime import date, timedelta
import random
from main import app

client = TestClient(app)

USER_EMAIL = "wilq.tester+user1@gmail.com"
USER_PASSWORD = "Qwerty12345"
USER_FACILITY = "FC-001"


def admin_token():
    res = client.post("/admin/login", json={"email": "wilq.tester@gmail.com", "password": "Qwerty12345"})
    return res.json()["access_token"]


def user_token():
    res = client.post("/users/login", json={"email": USER_EMAIL, "password": USER_PASSWORD, "facility_code": USER_FACILITY})
    return res.json()["access_token"]


def ensure_user():
    from sqlalchemy.orm import Session
    from database import SessionLocal
    from models import User
    from utils.security import hash_password
    db: Session = SessionLocal()
    user = db.query(User).filter_by(email=USER_EMAIL).first()
    if not user:
        user = User(email=USER_EMAIL, facility_code=USER_FACILITY, role="rodzic")
        db.add(user)
    user.hashed_password = hash_password(USER_PASSWORD)
    user.facility_code = USER_FACILITY
    db.commit()
    db.close()


def clear_facility_events():
    from database import SessionLocal
    from models import Event

    db = SessionLocal()
    db.query(Event).filter_by(facility_code=USER_FACILITY).delete()
    db.commit()
    db.close()


def clear_concert_events():
    from database import SessionLocal
    from models import Event

    db = SessionLocal()
    db.query(Event).filter_by(role="concert").delete()
    db.commit()
    db.close()


def create_event(headers):
    rand = random.randint(1000,9999)
    event_data = {
        "title": f"Event {rand}",
        "event_date": (date.today() + timedelta(days=1)).isoformat(),
        "start_time": "12:00",
        "role": "education",
        "facility_code": USER_FACILITY
    }
    res = client.post("/admin/add-event", headers=headers, json=event_data)
    return res.json()["id"]


def create_announcements(headers):
    ann_ids = []
    # general
    res = client.post("/admin/add-announcement", headers=headers, json={"title":"A1","message":"msg"})
    ann_ids.append(res.json()["id"])
    # facility specific
    res = client.post("/admin/add-announcement", headers=headers, json={"title":"A2","message":"msg","facility_codes":[USER_FACILITY]})
    ann_ids.append(res.json()["id"])
    # other facility
    res = client.post("/admin/add-announcement", headers=headers, json={"title":"A3","message":"msg","facility_codes":["OTHER"]})
    ann_ids.append(res.json()["id"])
    return ann_ids


def cleanup(event_id, ann_ids, headers):
    client.delete(f"/admin/events/{event_id}", headers=headers)
    for a in ann_ids:
        client.delete(f"/admin/announcements/{a}", headers=headers)


def test_portal_endpoints():
    ensure_user()
    clear_facility_events()
    h = {"Authorization": f"Bearer {admin_token()}"}
    event_id = create_event(h)
    ann_ids = create_announcements(h)
    
    next_event = client.post("/users/next-event", json={"facility_code": USER_FACILITY})
    assert next_event.status_code == 200
    assert next_event.json()["facility_code"] == USER_FACILITY

    token = user_token()
    headers = {"Authorization": f"Bearer {token}"}

    anns = client.get("/users/announcements", headers=headers)
    assert anns.status_code == 200
    ids = [a["id"] for a in anns.json()]
    assert ann_ids[0] in ids and ann_ids[1] in ids and ann_ids[2] not in ids

    cleanup(event_id, ann_ids, h)


def test_next_event_none_and_past_event_ignored():
    ensure_user()
    clear_facility_events()
    h = {"Authorization": f"Bearer {admin_token()}"}

    # past event should not be returned
    past_event = {
        "title": "Old", "event_date": (date.today() - timedelta(days=1)).isoformat(),
        "start_time": "10:00", "role": "education", "facility_code": USER_FACILITY
    }
    client.post("/admin/add-event", headers=h, json=past_event)

    resp = client.post("/users/next-event", json={"facility_code": USER_FACILITY})
    assert resp.status_code == 200
    assert resp.json() is None


def test_announcements_none():
    ensure_user()
    h = {"Authorization": f"Bearer {admin_token()}"}
    # announcement only for other facility
    client.post(
        "/admin/add-announcement",
        headers=h,
        json={"title": "Other", "message": "msg", "facility_codes": ["OTHER"]},
    )

    token = user_token()
    headers = {"Authorization": f"Bearer {token}"}

    resp = client.get("/users/announcements", headers=headers)
    assert resp.status_code == 200
    assert resp.json() == []


def test_next_concert_endpoint():
    ensure_user()
    clear_concert_events()
    h = {"Authorization": f"Bearer {admin_token()}"}

    # create past concert (should be ignored)
    past_payload = {
        "title": "Old Concert",
        "event_date": (date.today() - timedelta(days=2)).isoformat(),
        "start_time": "18:00",
        "role": "concert",
        "facility_code": "GLOBAL",
    }
    past_resp = client.post("/admin/add-event", headers=h, json=past_payload)
    past_id = past_resp.json()["id"]

    future_payload = {
        "title": "Future Concert",
        "event_date": (date.today() + timedelta(days=5)).isoformat(),
        "start_time": "20:00",
        "role": "concert",
        "facility_code": "GLOBAL",
    }
    future_resp = client.post("/admin/add-event", headers=h, json=future_payload)
    future_id = future_resp.json()["id"]

    resp = client.get("/users/next-concert")
    assert resp.status_code == 200
    data = resp.json()
    assert data is not None
    assert data["id"] == future_id
    assert data["role"] == "concert"

    client.delete(f"/admin/events/{future_id}", headers=h)
    client.delete(f"/admin/events/{past_id}", headers=h)
