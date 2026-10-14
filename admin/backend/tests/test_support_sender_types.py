import main  # noqa: F401 – inicjalizuje bazę testową (migracje)
from database import SessionLocal
from models.workforce import SupportMessage
from scripts.seed_demo_scenarios import seed_demo_scenarios


def test_demo_seed_uses_backoffice_sender_types(monkeypatch):
    monkeypatch.setenv("SUPER_ADMIN_LOGIN", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_USER_EMAIL", "wilq.tester@gmail.com")
    monkeypatch.setenv("DEFAULT_FACILITY_CODE", "FC-001")
    seed_demo_scenarios()
    db = SessionLocal()
    try:
        sender_types = {row.sender_type for row in db.query(SupportMessage).all()}
    finally:
        db.close()
    assert sender_types
    assert sender_types <= {"MERCHANT", "SUPERADMIN"}
