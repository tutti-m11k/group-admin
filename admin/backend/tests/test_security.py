from fastapi import HTTPException
import pytest
import time
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError, ExpiredSignatureError

from utils.security import (
    hash_admin_password, verify_admin_password,
    create_admin_token, create_user_token,
    create_admin_reset_token, verify_admin_reset_token,
    generate_reset_code, hash_password, verify_password
)
from config import ADMIN_SECRET_KEY, USER_SECRET_KEY, ADMIN_RESET_SECRET_KEY, ALGORITHM
from utils.token_blacklist import blacklist_token, is_token_blacklisted


def test_hash_and_verify_admin_password():
    raw = "SuperHaslo123!"
    hashed = hash_admin_password(raw)
    assert hashed != raw
    assert verify_admin_password(raw, hashed)
    assert not verify_admin_password("zlehaslo", hashed)


def test_hash_and_verify_user_password():
    raw = "Uzytkownik123"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed)
    assert not verify_password("zlehaslo", hashed)


def test_create_admin_token_structure():
    email = "admin@example.com"
    token = create_admin_token(email)
    decoded = jwt.decode(token, ADMIN_SECRET_KEY, algorithms=[ALGORITHM])
    assert decoded["sub"] == email
    assert "exp" in decoded
    assert "iat" in decoded
    assert "jti" in decoded


def test_create_user_token_structure():
    email = "user@example.com"
    token = create_user_token(email)
    decoded = jwt.decode(token, USER_SECRET_KEY, algorithms=[ALGORITHM])
    assert decoded["sub"] == email
    assert "exp" in decoded
    assert "iat" in decoded
    assert "jti" in decoded


def test_generate_reset_code_length_and_charset():
    code = generate_reset_code(12)
    assert len(code) == 12
    assert all(c.isupper() or c.isdigit() for c in code)


def test_create_and_verify_admin_reset_token():
    email = "admin@example.com"
    token = create_admin_reset_token(email)
    sub = verify_admin_reset_token(token)
    assert sub == email


def test_expired_admin_reset_token():
    email = "admin@example.com"
    expire = datetime.now(timezone.utc) - timedelta(seconds=1)
    token = jwt.encode({"sub": email, "exp": expire.timestamp()}, ADMIN_RESET_SECRET_KEY, algorithm=ALGORITHM)
    with pytest.raises(HTTPException) as exc:
        verify_admin_reset_token(token)
    assert exc.value.status_code == 401
    assert "wygasły" in exc.value.detail.lower()


def test_token_blacklist_behavior():
    email = "admin@example.com"
    token = create_admin_token(email)
    assert not is_token_blacklisted(token)
    blacklist_token(token)
    assert is_token_blacklisted(token)
