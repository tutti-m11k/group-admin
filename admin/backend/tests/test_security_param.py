import pytest
from utils.security import hash_password, verify_password

@pytest.mark.parametrize("password", [f"pass{i}" for i in range(20)])
def test_hash_verify_param(password):
    hashed = hash_password(password)
    assert hashed != password
    assert verify_password(password, hashed)
