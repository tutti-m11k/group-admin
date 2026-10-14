import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from jose import jwt

from config import ADMIN_SECRET_KEY, ALGORITHM
from database import SessionLocal
from main import app
from models import Admin
from models.platform_sessions import PlatformRefreshToken, PlatformSession
from services.platform import auth
from utils.security import hash_admin_password


client = TestClient(app)


def _login(role="superadmin"):
    email = f"{role}-{uuid.uuid4().hex[:8]}@example.com"
    db = SessionLocal()
    try:
        db.add(Admin(email=email, name=role, role=role, hashed_password=hash_admin_password("Qwerty12345")))
        db.commit()
    finally:
        db.close()
    response = client.post("/api/auth/login", json={"email": email, "password": "Qwerty12345"})
    assert response.status_code == 200, response.text
    return email, response.json()


def _bearer(token):
    return {"Authorization": f"Bearer {token}"}


def _claims(token, key=ADMIN_SECRET_KEY):
    return jwt.decode(token, key, algorithms=[ALGORITHM], options={"verify_exp": False})


def _refresh(token):
    return client.post("/api/auth/refresh", json={"refresh_token": token})


def test_login_returns_distinct_refresh_token_and_refresh_rotates_it():
    _, tokens = _login()
    assert tokens["refresh_token"] != tokens["access_token"]
    assert tokens["expires_in"] == 7200 and tokens["refresh_expires_in"] >= 7 * 24 * 3600
    assert client.get("/api/backoffice/tenants", headers=_bearer(tokens["access_token"])).status_code == 200

    rotated = _refresh(tokens["refresh_token"])
    assert rotated.status_code == 200, rotated.text
    new = rotated.json()
    assert new["refresh_token"] != tokens["refresh_token"] and new["access_token"] != tokens["access_token"]
    assert _claims(new["access_token"])["sid"] == _claims(tokens["access_token"])["sid"]
    assert client.get("/api/backoffice/tenants", headers=_bearer(new["access_token"])).status_code == 200


def test_expired_access_with_valid_refresh_gets_new_session_tokens():
    email, tokens = _login()
    claims = _claims(tokens["access_token"])
    expired = jwt.encode({**claims, "exp": (datetime.now(timezone.utc) - timedelta(minutes=1)).timestamp()}, ADMIN_SECRET_KEY, algorithm=ALGORITHM)
    assert client.get("/api/backoffice/tenants", headers=_bearer(expired)).status_code == 401
    rotated = _refresh(tokens["refresh_token"])
    assert rotated.status_code == 200, rotated.text
    assert client.get("/api/backoffice/tenants", headers=_bearer(rotated.json()["access_token"])).status_code == 200


def test_expired_refresh_token_is_rejected():
    _, tokens = _login()
    claims = _claims(tokens["refresh_token"], auth._refresh_key())
    expired_jwt = jwt.encode({**claims, "exp": (datetime.now(timezone.utc) - timedelta(seconds=1)).timestamp()}, auth._refresh_key(), algorithm=ALGORITHM)
    assert _refresh(expired_jwt).status_code == 401

    db = SessionLocal()
    try:
        db.get(PlatformRefreshToken, claims["jti"]).expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    finally:
        db.close()
    assert _refresh(tokens["refresh_token"]).status_code == 401


def test_logout_invalidates_refresh_and_access_tokens():
    _, tokens = _login()
    logout = client.post("/api/auth/logout", json={"refresh_token": tokens["refresh_token"]})
    assert logout.status_code == 204
    assert _refresh(tokens["refresh_token"]).status_code == 401
    assert client.get("/api/backoffice/tenants", headers=_bearer(tokens["access_token"])).status_code == 401


def test_logout_with_access_token_only_ends_the_session():
    _, tokens = _login()
    assert client.post("/api/auth/logout", headers=_bearer(tokens["access_token"])).status_code == 204
    assert _refresh(tokens["refresh_token"]).status_code == 401
    assert client.get("/api/backoffice/tenants", headers=_bearer(tokens["access_token"])).status_code == 401


def test_logout_is_idempotent_and_tolerates_garbage():
    assert client.post("/api/auth/logout", json={"refresh_token": "nie-token"}).status_code == 204
    assert client.post("/api/auth/logout").status_code == 204


def test_token_types_cannot_be_swapped():
    _, tokens = _login()
    assert _refresh(tokens["access_token"]).status_code == 401
    assert client.get("/api/backoffice/tenants", headers=_bearer(tokens["refresh_token"])).status_code == 401
    forged = jwt.encode({**_claims(tokens["access_token"]), "typ": "refresh"}, ADMIN_SECRET_KEY, algorithm=ALGORITHM)
    assert _refresh(forged).status_code == 401


def test_rotated_token_reuse_within_grace_is_tolerated_but_later_reuse_ends_session():
    _, tokens = _login()
    first = _refresh(tokens["refresh_token"])
    assert first.status_code == 200
    sibling = _refresh(tokens["refresh_token"])
    assert sibling.status_code == 200, "równoległe odświeżenie w oknie tolerancji nie wylogowuje"

    claims = _claims(tokens["refresh_token"], auth._refresh_key())
    db = SessionLocal()
    try:
        db.get(PlatformRefreshToken, claims["jti"]).used_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
    finally:
        db.close()
    assert _refresh(tokens["refresh_token"]).status_code == 401
    assert _refresh(first.json()["refresh_token"]).status_code == 401
    assert client.get("/api/backoffice/tenants", headers=_bearer(first.json()["access_token"])).status_code == 401

    db = SessionLocal()
    try:
        assert db.get(PlatformSession, claims["sid"]).revoked_at is not None
    finally:
        db.close()


def test_deactivated_admin_cannot_refresh():
    email, tokens = _login("finance")
    db = SessionLocal()
    try:
        db.query(Admin).filter_by(email=email).one().is_active = False
        db.commit()
    finally:
        db.close()
    assert _refresh(tokens["refresh_token"]).status_code == 401


def test_login_cleans_up_old_expired_and_revoked_sessions_of_that_account_only():
    email, tokens = _login()
    other_email, other_tokens = _login()
    old = datetime.now(timezone.utc) - timedelta(days=30)
    db = SessionLocal()
    try:
        admin_id = db.query(Admin).filter_by(email=email).one().id
        sid = _claims(tokens["access_token"])["sid"]
        revoked = PlatformSession(id=str(uuid.uuid4()), admin_id=admin_id, created_at=old, revoked_at=old)
        expired = PlatformSession(id=str(uuid.uuid4()), admin_id=admin_id, created_at=old, last_refreshed_at=old)
        db.add_all([revoked, expired])
        db.flush()
        db.add(PlatformRefreshToken(jti=str(uuid.uuid4()), session_id=expired.id, expires_at=old, created_at=old))
        other_sid = _claims(other_tokens["access_token"])["sid"]
        db.get(PlatformSession, other_sid).revoked_at = old
        db.commit()
        stale_ids = {revoked.id, expired.id}
    finally:
        db.close()

    assert client.post("/api/auth/login", json={"email": email, "password": "Qwerty12345"}).status_code == 200
    db = SessionLocal()
    try:
        remaining = {row.id for row in db.query(PlatformSession).filter_by(admin_id=admin_id).all()}
        assert not (remaining & stale_ids)
        assert sid in remaining
        assert db.query(PlatformRefreshToken).filter(PlatformRefreshToken.session_id.in_(stale_ids)).count() == 0
        assert db.get(PlatformSession, other_sid) is not None
    finally:
        db.close()
    assert _refresh(tokens["refresh_token"]).status_code == 200
