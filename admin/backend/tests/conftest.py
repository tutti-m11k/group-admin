import sys
import os

# Korzystamy z osobnej bazy dla testów, aby nie modyfikować dev.db
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
# TEST_DB_PATH pozwala równoległym sesjom deweloperskim nie kasować sobie bazy.
TEST_DB = os.environ.get("TEST_DB_PATH") or os.path.join(BASE_DIR, "test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"
# Testy nie powinny zależeć od prywatnego pliku .env dewelopera. Wartości są
# używane wyłącznie do podpisywania tokenów w lokalnej bazie testowej.
os.environ.setdefault("ADMIN_SECRET_KEY", "test-admin-secret-key-not-for-production")
os.environ.setdefault("ADMIN_RESET_SECRET_KEY", "test-admin-reset-key-not-for-production")
os.environ.setdefault("USER_SECRET_KEY", "test-user-secret-key-not-for-production")
# Zmienne z docker-compose (seed demo, klucz gry) nie mogą wpływać na testy —
# seed tworzył placówkę DEMO-001 z id=1, a inny klucz API psuł testy poziomów.
os.environ["SEED_DEFAULTS"] = "0"
# Mock z /config ma własny plik stanu w testach, żeby włączony lokalnie mock nie podmieniał odpowiedzi.
os.environ["MOCK_CONFIG"] = "0"
os.environ["MOCK_CONFIG_PATH"] = os.path.join(os.path.dirname(TEST_DB), "groupadmin-mock-config-test.json")
os.environ["GAME_API_KEY"] = "test-game-api-key"
if os.path.exists(TEST_DB):
    os.remove(TEST_DB)

# Dodaj katalog główny do ścieżki importu
sys.path.insert(0, BASE_DIR)

import pytest
from database import SessionLocal
from models import Admin, Facility, User
from utils.security import hash_admin_password, hash_password


@pytest.fixture(scope="session", autouse=True)
def seed_database():
    """Uzupełnia bazę testową minimalnymi danymi."""
    db = SessionLocal()
    if not db.query(Admin).filter_by(email="wilq.tester@gmail.com").first():
        admin = Admin(
            email="wilq.tester@gmail.com",
            hashed_password=hash_admin_password("Qwerty12345"),
        )
        db.add(admin)

    if not db.query(Facility).filter_by(code="FC-001").first():
        facility = Facility(code="FC-001", name="Centrum Kultury", email="kontakt@centrum.pl")
        db.add(facility)

    if not db.query(User).filter_by(email="wilq.tester@gmail.com").first():
        user = User(
            email="wilq.tester@gmail.com",
            hashed_password=hash_password("Qwerty12345"),
            facility_code="FC-001",
            role="rodzic",
        )
        db.add(user)

    db.commit()
    db.close()


def pytest_collection_modifyitems(config, items):
    for item in items:
        if "e2e" not in item.keywords:
            item.add_marker(pytest.mark.unit)
