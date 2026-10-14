# utils/db_maintenance.py
import os
import hashlib
from datetime import date, datetime, time as day_time, timedelta, timezone
from zoneinfo import ZoneInfo
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from database import engine, SessionLocal, Base
from utils.logger import logger
from config import DATABASE_URL
from models.admin import Admin, AdminResetCode
from models.facility import Facility
from models.user import User, UserResetCode
from models.event import Event
from models.announcement import Announcement
from models.workforce import (
    AvailabilitySlot,
    Contract,
    DayPlanItem,
    Engagement,
    EventPosition,
    Notification,
    Organization,
    OrganizationMember,
    PerformerInstrument,
    PerformerProfile,
)
from utils.security import hash_admin_password

# Godziny demo są lokalne (Polska); zapis w UTC przesuwał plan dnia o 1–2 h.
DEMO_TZ = ZoneInfo("Europe/Warsaw")

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
ALEMBIC_INI = os.path.join(ROOT_DIR, '..', 'alembic.ini')

def ensure_database() -> None:
    """
    Bezpieczna inicjalizacja bazy: wykonanie migracji i ewentualne dopełnienie brakujących tabel.
    """
    logger.debug("Initializing database")
    alembic_cfg = Config(ALEMBIC_INI)
    alembic_cfg.set_main_option("script_location", os.path.join(ROOT_DIR, '..', 'alembic'))
    alembic_cfg.set_main_option("sqlalchemy.url", DATABASE_URL)
    alembic_cfg.attributes["configure_logger"] = False

    try:
        # tryb bezpieczny: tylko migracje
        logger.debug("Safe initialization -> migrations and backfill")
        with engine.connect() as conn:
            if not inspect(conn).has_table("alembic_version"):
                logger.debug("No alembic_version table -> stamp base")
                command.stamp(alembic_cfg, "base")

        # "heads": równoległe gałęzie migracji przed merge-migracją nie blokują startu.
        logger.debug("Upgrading to heads")
        command.upgrade(alembic_cfg, "heads")

        # Bezpieczne tworzenie brakujących tabel i dodanie kolumn
        Base.metadata.create_all(bind=engine)
        _ensure_angry_instruments_columns()

    except Exception as e:
        logger.exception("Database initialization failed: %s", e)
        raise

    # Seeding defaultów tylko, gdy wyraźnie tego chcesz (np. w dev)
    if os.getenv("SEED_DEFAULTS", "0") == "1":
        _ensure_admin()
        _ensure_user()
        _ensure_facility()
        if os.getenv("SEED_DEMO_MVP", "1") == "1":
            _ensure_demo_mvp()

    logger.debug("Database ready")


def _ensure_angry_instruments_columns() -> None:
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            insp = inspect(conn)
            if insp.has_table("angry_instruments_levels"):
                cols = [c["name"] for c in insp.get_columns("angry_instruments_levels")]
                if "grid_preset" not in cols:
                    logger.info("Adding missing column 'grid_preset' to 'angry_instruments_levels'")
                    conn.execute(text("ALTER TABLE angry_instruments_levels ADD COLUMN grid_preset VARCHAR(10) DEFAULT 'M'"))
                    conn.commit()
                if "background_url" not in cols:
                    logger.info("Adding missing column 'background_url' to 'angry_instruments_levels'")
                    conn.execute(text("ALTER TABLE angry_instruments_levels ADD COLUMN background_url VARCHAR(500)"))
                    conn.commit()
    except Exception as e:
        logger.warning("Could not ensure angry_instruments_levels columns: %s", e)





def _ensure_admin() -> None:
    logger.debug("Ensuring default admin exists")
    db = SessionLocal()
    # Check new super admin variables first, then fallback to old defaults
    default_email = os.getenv("SUPER_ADMIN_LOGIN") or os.getenv("DEFAULT_ADMIN_EMAIL", "wilq.tester@gmail.com")
    default_password = os.getenv("SUPER_ADMIN_PASSWORD") or os.getenv("DEFAULT_ADMIN_PASSWORD", "Qwerty12345")
    
    exists = db.query(Admin).filter_by(email=default_email).first()
    if not exists:
        logger.debug("Creating default admin %s", default_email)
        admin = Admin(email=default_email, hashed_password=hash_admin_password(default_password))
        db.add(admin)
        db.commit()
    else:
        logger.debug("Default admin %s already present", default_email)
    db.close()

def _ensure_user() -> None:
    logger.debug("Ensuring default user exists")
    db = SessionLocal()
    default_email = os.getenv("DEFAULT_USER_EMAIL", "wilq.tester+user@gmail.com")
    default_password = os.getenv("DEFAULT_USER_PASSWORD", "Qwerty12345")
    default_facility = os.getenv("DEFAULT_USER_FACILITY", "FC-001")
    default_role = os.getenv("DEFAULT_USER_ROLE", "rodzic")

    exists = db.query(User).filter_by(email=default_email).first()
    if not exists:
        logger.debug("Creating default user %s", default_email)
        user = User(
            email=default_email,
            hashed_password=hash_admin_password(default_password),
            facility_code=default_facility,
            role=default_role,
        )
        db.add(user)
        db.commit()
    else:
        logger.debug("Default user %s already present", default_email)
    db.close()

def _ensure_facility() -> None:
    logger.debug("Ensuring default facility exists")
    db = SessionLocal()
    default_code = os.getenv("DEFAULT_FACILITY_CODE", "FC-001")
    default_name = os.getenv("DEFAULT_FACILITY_NAME", "Przedszkole Testerów nr 3")
    default_email = os.getenv("DEFAULT_FACILITY_EMAIL", "pt3@mail.com")

    exists = db.query(Facility).filter_by(code=default_code).first()
    if not exists:
        logger.debug("Creating default facility %s (%s)", default_code, default_name)
        facility = Facility(code=default_code, name=default_name, email=default_email)
        db.add(facility)
        db.commit()
    else:
        logger.debug("Default facility %s already present", default_code)
    db.close()


def _ensure_demo_mvp() -> None:
    """Create an idempotent vertical demo without touching existing user data."""
    db = SessionLocal()
    try:
        admin_email = os.getenv("SUPER_ADMIN_LOGIN", "demo.admin@groupadmin.pl")
        user_email = os.getenv("DEFAULT_USER_EMAIL", "demo.user@groupadmin.pl")
        admin = db.query(Admin).filter(Admin.email == admin_email).first()
        user = db.query(User).filter(User.email == user_email).first()
        if not admin or not user:
            logger.warning("Skipping MVP seed because the default identities are missing")
            return

        organization = db.query(Organization).filter(Organization.slug == "demo-filharmonia").first()
        if not organization:
            organization = Organization(
                name="Demo Filharmonia",
                slug="demo-filharmonia",
                status="active",
                city="Wrocław",
                domain="demo-filharmonia.local",
                infra_name="demo-filharmonia",
                contact_name="Marta Produkcja",
                contact_email="demo.organization@groupadmin.pl",
                monthly_fee_pln=499,
            )
            db.add(organization)
            db.flush()

        membership = db.query(OrganizationMember).filter_by(organization_id=organization.id, admin_id=admin.id).first()
        if not membership:
            db.add(OrganizationMember(organization_id=organization.id, admin_id=admin.id, role="owner"))

        demo_facility = db.query(Facility).filter(Facility.code == os.getenv("DEFAULT_FACILITY_CODE", "DEMO-001")).first()
        if demo_facility and demo_facility.organization_id is None:
            demo_facility.organization_id = organization.id

        profile = db.query(PerformerProfile).filter_by(user_id=user.id).first()
        if not profile:
            profile = PerformerProfile(
                user_id=user.id,
                first_name="Anna",
                last_name="Kowalska",
                stage_name="Anna Kowalska",
                performer_type="musician",
                bio="Skrzypaczka orkiestrowa i kameralna, absolwentka Akademii Muzycznej we Wrocławiu. Repertuar symfoniczny, barokowy i kameralny.",
                city="Wrocław",
                min_rate=900,
                travel_radius_km=150,
                visibility="public",
            )
            db.add(profile)
            db.flush()
        if not db.query(PerformerInstrument).filter_by(profile_id=profile.id, name="Skrzypce").first():
            db.add(PerformerInstrument(profile_id=profile.id, name="Skrzypce", proficiency="professional", is_primary=True))

        concert_date = date.today() + timedelta(days=14)
        slot_start = datetime.combine(concert_date, day_time(8, 0), tzinfo=DEMO_TZ)
        slot_end = datetime.combine(concert_date, day_time(23, 0), tzinfo=DEMO_TZ)
        if not db.query(AvailabilitySlot).filter_by(profile_id=profile.id, starts_at=slot_start).first():
            db.add(AvailabilitySlot(profile_id=profile.id, starts_at=slot_start, ends_at=slot_end, note="Dostępna na koncert"))

        # Bez daty w kluczu — inaczej każdy kolejny dzień startu tworzyłby duplikat koncertu.
        event = db.query(Event).filter_by(title="Koncert symfoniczny — demo", organization_id=organization.id).order_by(Event.id.desc()).first()
        if not event:
            event = Event(
                title="Koncert symfoniczny — demo",
                description="Kompletny scenariusz demonstracyjny obsady koncertu.",
                event_date=concert_date,
                start_time=day_time(19, 0),
                departure_time=day_time(16, 30),
                location="Narodowe Forum Muzyki, Wrocław",
                role="concert",
                program="Dvořák — IX Symfonia e-moll «Z Nowego Świata»",
                organization_id=organization.id,
            )
            db.add(event)
            db.flush()

        position = db.query(EventPosition).filter_by(event_id=event.id, title="Skrzypce tutti").first()
        if not position:
            position = EventPosition(
                event_id=event.id,
                organization_id=organization.id,
                title="Skrzypce tutti",
                instrument="Skrzypce",
                quantity=4,
                fee=1200,
                notes="Strój koncertowy czarny.",
            )
            db.add(position)
            db.flush()

        engagement = db.query(Engagement).filter_by(event_position_id=position.id, performer_id=profile.id).first()
        if not engagement:
            engagement = Engagement(
                event_position_id=position.id,
                performer_id=profile.id,
                status="accepted",
                fee=1200,
                responded_at=datetime.now(timezone.utc),
                message="Zapraszamy do składu koncertu demonstracyjnego.",
            )
            db.add(engagement)
            db.flush()

        if not db.query(DayPlanItem).filter_by(event_id=event.id).first():
            for order, title, hour, location in (
                (1, "Zbiórka i garderoba", 16, "Wejście artystów"),
                (2, "Próba generalna", 17, "Sala główna"),
                (3, "Koncert", 19, "Sala główna"),
            ):
                db.add(DayPlanItem(event_id=event.id, organization_id=organization.id, title=title, starts_at=datetime.combine(concert_date, day_time(hour, 0), tzinfo=DEMO_TZ), location=location, sort_order=order))

        if not db.query(Contract).filter_by(engagement_id=engagement.id).first():
            content = (
                "UMOWA O WYKONANIE USŁUGI ARTYSTYCZNEJ\n\n"
                f"Organizacja: {organization.name}\n"
                f"Wykonawca: {profile.stage_name}\n"
                f"Wydarzenie: {event.title}\n"
                f"Termin: {event.event_date.isoformat()} {event.start_time.strftime('%H:%M')}\n"
                f"Miejsce: {event.location}\n"
                f"Rola / instrument: {position.title} / {position.instrument}\n"
                "Wynagrodzenie: 1200.00 PLN\n\n"
                "Wykonawca zobowiązuje się wykonać usługę z należytą starannością oraz zapoznać się "
                "z aktualnym planem dnia. Akceptacja elektroniczna utrwala treść, czas oraz sumę kontrolną dokumentu."
            )
            db.add(Contract(engagement_id=engagement.id, status="sent", content=content, terms_hash=hashlib.sha256(content.encode()).hexdigest(), sent_at=datetime.now(timezone.utc)))

        if not db.query(Notification).filter_by(user_id=user.id, kind="demo_ready").first():
            db.add(Notification(user_id=user.id, kind="demo_ready", title="Angaż potwierdzony", body=f"Do zobaczenia na wydarzeniu {event.title}.", link=f"/workforce/engagements/{engagement.id}"))

        db.commit()
        logger.info("MVP demo data is ready")
    except Exception:
        db.rollback()
        logger.exception("Could not seed MVP demo data")
        raise
    finally:
        db.close()
