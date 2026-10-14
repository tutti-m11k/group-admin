import base64
import hashlib
import os

from cryptography.fernet import Fernet

from config import USER_SECRET_KEY


def _fernet() -> Fernet:
    secret = os.getenv("PERSONAL_DATA_ENCRYPTION_KEY") or USER_SECRET_KEY
    if not secret:
        raise RuntimeError("Brak PERSONAL_DATA_ENCRYPTION_KEY")
    key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode("utf-8")).digest())
    return Fernet(key)


def encrypt_field(value: str | None) -> str | None:
    if value is None or not value.strip():
        return None
    return _fernet().encrypt(value.strip().encode("utf-8")).decode("ascii")


def decrypt_field(value: str | None) -> str | None:
    if not value:
        return None
    return _fernet().decrypt(value.encode("ascii")).decode("utf-8")
