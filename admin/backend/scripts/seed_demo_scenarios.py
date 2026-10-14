"""Rozszerzone dane demo: scenariusze testowe do pokazu MVP.

Uzupełnia bazowy seed ``_ensure_demo_mvp`` o kilku wykonawców, organizacje,
koncerty i angaże we wszystkich stanach, tak aby każdą ścieżkę (sukces i błąd)
dało się pokazać „na żywo” w panelu, backoffice i aplikacji mobilnej.

Skrypt jest idempotentny — tworzy wyłącznie brakujące rekordy, rozpoznając je
po e-mailach, slugach i tytułach. Uruchomienie w Dockerze:

    docker compose exec backend python scripts/seed_demo_scenarios.py
"""
import hashlib
import json
import os
import sys
from datetime import date, datetime, time as day_time, timedelta, timezone
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from database import SessionLocal  # noqa: E402
from models import Admin, Event, Facility, User  # noqa: E402
from models.workforce import (  # noqa: E402
    AvailabilitySlot,
    Contract,
    DayPlanItem,
    DeviceToken,
    Engagement,
    EventPosition,
    Notification,
    NotificationDelivery,
    Organization,
    OrganizationMember,
    OrganizationPaymentSchedule,
    PerformerBillingProfile,
    PerformerConsent,
    PerformerInstrument,
    PerformerProfile,
    PlatformAnnouncement,
    SupportMessage,
    SupportTicket,
    TourHotel,
    WorkforceAuditLog,
)
from utils.db_maintenance import _ensure_demo_mvp  # noqa: E402
from utils.field_encryption import encrypt_field  # noqa: E402
from utils.logger import logger  # noqa: E402
from utils.security import hash_admin_password, hash_password  # noqa: E402

PERFORMER_PASSWORD = os.getenv("DEMO_SCENARIO_USER_PASSWORD", "demo-user-change-me")
MANAGER_PASSWORD = os.getenv("DEMO_SCENARIO_ADMIN_PASSWORD", "demo-admin-change-me")

# email, imię, nazwisko, typ, instrument, miasto, stawka min., widoczność
PERFORMERS = [
    ("piotr.wiolonczela@demo.groupadmin.pl", "Piotr", "Nowak", "musician", "Wiolonczela", "Wrocław", 1000, "public"),
    ("ewa.altowka@demo.groupadmin.pl", "Ewa", "Zielińska", "musician", "Altówka", "Wrocław", 900, "public"),
    ("tomasz.skrzypce@demo.groupadmin.pl", "Tomasz", "Lis", "musician", "Skrzypce", "Wrocław", 850, "public"),
    ("karolina.skrzypce@demo.groupadmin.pl", "Karolina", "Mazur", "musician", "Skrzypce", "Poznań", 1100, "public"),
    ("jakub.kontrabas@demo.groupadmin.pl", "Jakub", "Wójcik", "musician", "Kontrabas", "Opole", 950, "public"),
    ("magdalena.flet@demo.groupadmin.pl", "Magdalena", "Krawczyk", "musician", "Flet", "Kraków", 1500, "public"),
    ("michal.kotly@demo.groupadmin.pl", "Michał", "Kaczmarek", "musician", "Kotły", "Wrocław", 800, "public"),
    ("zofia.sopran@demo.groupadmin.pl", "Zofia", "Pawlak", "vocalist", "Sopran", "Wrocław", 2000, "public"),
    ("krzysztof.oboj@demo.groupadmin.pl", "Krzysztof", "Grabowski", "musician", "Obój", "Wrocław", 1000, "public"),
    ("adam.prywatny@demo.groupadmin.pl", "Adam", "Ukryty", "musician", "Skrzypce", "Wrocław", 700, "private"),
    ("olga.wiolonczela@demo.groupadmin.pl", "Olga", "Dudek", "musician", "Wiolonczela", "Poznań", 1050, "public"),
]

# slug, nazwa, status, miasto, abonament, kontakt
ORGANIZATIONS = [
    ("opera-kameralna-poznan", "Opera Kameralna Poznań", "active", "Poznań", 699, "Jan Impresario"),
    ("teatr-muzyczny-krakow", "Teatr Muzyczny Kraków", "trial", "Kraków", 0, "Ola Scena"),
    ("orkiestra-kameralna-opole", "Orkiestra Kameralna Opole", "suspended", "Opole", 299, "Paweł Batuta"),
]

# email, rola Admin, slug organizacji, rola w organizacji
MANAGERS = [
    ("filharmonia.manager@groupadmin.pl", "Marta Produkcja", "demo-filharmonia", "manager"),
    ("filharmonia.ksiegowa@groupadmin.pl", "Beata Finanse", "demo-filharmonia", "finance"),
    ("filharmonia.koncertmistrz@groupadmin.pl", "Leszek Sekcja", "demo-filharmonia", "section_leader"),
    ("opera.manager@groupadmin.pl", "Jan Impresario", "opera-kameralna-poznan", "manager"),
]


LOCAL_TZ = ZoneInfo("Europe/Warsaw")


def _utc(day: date, hour: int, minute: int = 0) -> datetime:
    """Godzina lokalna (Polska) zapisana ze strefą — UTC przesuwał plan dnia o 1–2 h."""
    return datetime.combine(day, day_time(hour, minute), tzinfo=LOCAL_TZ)


def _get_or_create(db, model, lookup: dict, **defaults):
    row = db.query(model).filter_by(**lookup).first()
    if row:
        return row, False
    row = model(**lookup, **defaults)
    db.add(row)
    db.flush()
    return row, True


def _performer(db, email, first, last, kind, instrument, city, rate, visibility) -> PerformerProfile:
    user, _ = _get_or_create(
        db, User, {"email": email},
        hashed_password=hash_password(PERFORMER_PASSWORD),
        facility_code=os.getenv("DEFAULT_FACILITY_CODE", "DEMO-001"), role="rodzic",
    )
    profile, _ = _get_or_create(
        db, PerformerProfile, {"user_id": user.id},
        first_name=first, last_name=last, stage_name=f"{first} {last}", performer_type=kind,
        bio=f"{instrument}: doświadczenie orkiestrowe i kameralne, współpraca z filharmoniami i teatrami muzycznymi.", city=city, min_rate=rate,
        travel_radius_km=200, visibility=visibility,
    )
    _get_or_create(db, PerformerInstrument, {"profile_id": profile.id, "name": instrument}, proficiency="professional", is_primary=True)
    return profile


def _slot(db, profile, starts_at, ends_at, status="available", note=None):
    _get_or_create(db, AvailabilitySlot, {"profile_id": profile.id, "starts_at": starts_at}, ends_at=ends_at, status=status, note=note)


def _event(db, org, title, day, hour, location, program, departure=None) -> Event:
    event, _ = _get_or_create(
        db, Event, {"title": title, "organization_id": org.id},
        event_date=day, start_time=day_time(hour, 0), departure_time=departure, location=location,
        role="concert", program=program,
        description="Scenariusz demonstracyjny.",
    )
    return event


def _position(db, event, title, instrument, quantity, fee, notes=None) -> EventPosition:
    position, _ = _get_or_create(
        db, EventPosition, {"event_id": event.id, "title": title},
        organization_id=event.organization_id, instrument=instrument, quantity=quantity, fee=fee, notes=notes,
    )
    return position


def _engagement(db, position, profile, status, deadline=None, message=None) -> Engagement:
    responded = None if status == "sent" else datetime.now(timezone.utc) - timedelta(days=1)
    engagement, created = _get_or_create(
        db, Engagement, {"event_position_id": position.id, "performer_id": profile.id},
        status=status, fee=position.fee, response_deadline=deadline, responded_at=responded,
        message=message or "Zapraszamy do składu.",
    )
    if created:
        db.add(WorkforceAuditLog(
            organization_id=position.organization_id, action="engagement.sent", entity_type="engagement",
            entity_id=str(engagement.id), payload_json=json.dumps({"seed": "demo_scenarios"}),
        ))
        if status != "sent":
            db.add(WorkforceAuditLog(
                organization_id=position.organization_id, user_id=profile.user_id,
                action=f"engagement.{status}", entity_type="engagement", entity_id=str(engagement.id),
            ))
    return engagement


def _contract(db, engagement, event, status, accepted_by=None):
    if db.query(Contract).filter_by(engagement_id=engagement.id).first():
        return
    profile = engagement.performer
    org = db.get(Organization, event.organization_id)
    content = (
        "UMOWA O WYKONANIE USŁUGI ARTYSTYCZNEJ\n\n"
        f"Organizacja: {org.name}\n"
        f"Wykonawca: {profile.stage_name}\n"
        f"Wydarzenie: {event.title}\n"
        f"Termin: {event.event_date.isoformat()} {event.start_time.strftime('%H:%M')}\n"
        f"Miejsce: {event.location}\n"
        f"Rola / instrument: {engagement.position.title} / {engagement.position.instrument}\n"
        f"Wynagrodzenie: {engagement.fee or 0:.2f} PLN\n\n"
        "Wykonawca zobowiązuje się wykonać usługę z należytą starannością oraz zapoznać się "
        "z aktualnym planem dnia. Akceptacja elektroniczna utrwala treść, czas oraz sumę kontrolną dokumentu."
    )
    now = datetime.now(timezone.utc)
    contract = Contract(
        engagement_id=engagement.id, status=status, content=content,
        terms_hash=hashlib.sha256(content.encode("utf-8")).hexdigest(),
        sent_at=now - timedelta(days=3) if status in ("sent", "accepted") else None,
    )
    if status == "accepted":
        contract.accepted_at = now - timedelta(days=2)
        contract.accepted_by_name = accepted_by or profile.stage_name
        contract.accepted_by_ip = "83.24.10.15"
    db.add(contract)
    db.flush()
    if status == "accepted":
        db.add(WorkforceAuditLog(
            organization_id=event.organization_id, user_id=profile.user_id, action="contract.accepted",
            entity_type="contract", entity_id=str(contract.id), payload_json=json.dumps({"terms_hash": contract.terms_hash}),
        ))


def _day_plan(db, event, items):
    if db.query(DayPlanItem).filter_by(event_id=event.id).first():
        return
    for order, (title, hour, minute, location) in enumerate(items, start=1):
        db.add(DayPlanItem(
            event_id=event.id, organization_id=event.organization_id, title=title,
            starts_at=_utc(event.event_date, hour, minute), location=location, sort_order=order,
        ))


def _billing(db, user_id, settlement, legal_name, tax_id, address, iban):
    _get_or_create(
        db, PerformerBillingProfile, {"user_id": user_id},
        settlement_type=settlement, legal_name_encrypted=encrypt_field(legal_name),
        tax_id_encrypted=encrypt_field(tax_id), billing_address_encrypted=encrypt_field(address),
        iban_encrypted=encrypt_field(iban),
    )
    now = datetime.now(timezone.utc)
    _get_or_create(
        db, PerformerConsent, {"user_id": user_id},
        terms_version="mvp-1", terms_accepted_at=now, privacy_version="mvp-1", privacy_accepted_at=now,
        marketing_consent=False, marketing_updated_at=now,
    )


def _notification(db, user_id, kind, title, body, link=None, read=False, delivery=None):
    """delivery: None albo (status, attempts, error)."""
    if db.query(Notification).filter_by(user_id=user_id, title=title, body=body).first():
        return
    now = datetime.now(timezone.utc)
    note = Notification(user_id=user_id, kind=kind, title=title, body=body, link=link, read_at=now if read else None)
    db.add(note)
    db.flush()
    if delivery:
        status, attempts, error = delivery
        db.add(NotificationDelivery(
            notification_id=note.id, channel="push", status=status, attempt_count=attempts, error=error,
            last_attempt_at=now - timedelta(minutes=5) if attempts else None,
            sent_at=now - timedelta(minutes=5) if status == "sent" else None,
        ))


def _ticket(db, org, subject, category, priority, status, assignee, messages):
    if db.query(SupportTicket).filter_by(organization_id=org.id, subject=subject).first():
        return
    ticket = SupportTicket(
        organization_id=org.id, subject=subject, category=category, priority=priority, status=status,
        assigned_to_admin_id=assignee.id if assignee else None,
    )
    db.add(ticket)
    db.flush()
    for sender_type, name, text in messages:
        db.add(SupportMessage(
            ticket_id=ticket.id, sender_type=sender_type, sender_name=name, message=text,
            sender_admin_id=assignee.id if sender_type == "SUPERADMIN" and assignee else None,
        ))


# Druga fala: pełne pokrycie typów wykonawców i sekcji orkiestry.
EXTRA_PERFORMERS = [
    ("lukasz.trabka@demo.groupadmin.pl", "Łukasz", "Sikora", "musician", "Trąbka", "Wrocław", 950, "public"),
    ("natalia.waltornia@demo.groupadmin.pl", "Natalia", "Baran", "musician", "Waltornia", "Legnica", 1000, "public"),
    ("joanna.harfa@demo.groupadmin.pl", "Joanna", "Szulc", "musician", "Harfa", "Wrocław", 1600, "public"),
    ("bartosz.fagot@demo.groupadmin.pl", "Bartosz", "Witkowski", "musician", "Fagot", "Jelenia Góra", 900, "public"),
    ("aleksandra.klarnet@demo.groupadmin.pl", "Aleksandra", "Michalska", "musician", "Klarnet", "Wałbrzych", 900, "organizations"),
    ("rafal.puzon@demo.groupadmin.pl", "Rafał", "Jasiński", "musician", "Puzon", "Opole", 850, "public"),
    ("marcin.tenor@demo.groupadmin.pl", "Marcin", "Ostrowski", "vocalist", "Tenor", "Poznań", 2200, "public"),
    ("wojciech.dyrygent@demo.groupadmin.pl", "Wojciech", "Kamiński", "conductor", "Dyrygentura", "Kraków", 4000, "public"),
    ("igor.dzwiek@demo.groupadmin.pl", "Igor", "Malinowski", "technician", "Realizacja dźwięku", "Wrocław", 700, "public"),
    ("ksenia.aktorka@demo.groupadmin.pl", "Ksenia", "Wróbel", "actor", "Narracja", "Wrocław", 1200, "public"),
]

# kod, nazwa, miasto, adres, slug organizacji, koordynator, telefon, status lejka, notatka
VENUES = [
    ("NFM-WRO", "Narodowe Forum Muzyki — Sala Główna", "Wrocław", "pl. Wolności 1", "demo-filharmonia", "Tomasz Akustyk", "+48 71 715 97 00", "green", "Dok rozładunkowy od ul. Świdnickiej, curfew 23:00."),
    ("NFM-KAM", "Narodowe Forum Muzyki — Sala Kameralna", "Wrocław", "pl. Wolności 1", "demo-filharmonia", "Tomasz Akustyk", "+48 71 715 97 00", "green", "Wejście artystów przez portiernię B."),
    ("FIL-JG", "Filharmonia Dolnośląska", "Jelenia Góra", "ul. Piłsudskiego 60", "demo-filharmonia", "Ewa Scena", "+48 75 642 15 00", "yellow", "Brak windy towarowej — kontrabasy po schodach."),
    ("FIL-WAL", "Filharmonia Sudecka", "Wałbrzych", "ul. Słowackiego 4", "demo-filharmonia", "Adam Technik", "+48 74 842 20 00", "green", None),
    ("TEA-LEG", "Teatr im. Modrzejewskiej", "Legnica", "Rynek 39", "demo-filharmonia", "Iwona Światło", "+48 76 723 35 00", "red", "Kontrakt niepotwierdzony — sala wstępnie zarezerwowana."),
    ("OPK-POZ", "Opera Kameralna — Scena Główna", "Poznań", "ul. Fredry 9", "opera-kameralna-poznan", "Jan Impresario", "+48 61 659 02 00", "green", None),
]


def _seed_extended(db, today, anna, main_user, orgs, p, superadmin):
    filharmonia, opera = orgs["demo-filharmonia"], orgs["opera-kameralna-poznan"]
    now = datetime.now(timezone.utc)

    # --- Karty sal i obiektów ---
    for code, name, city, address, slug, coordinator, phone, funnel, notes in VENUES:
        _get_or_create(
            db, Facility, {"code": code},
            name=name, city=city, address=address, organization_id=orgs[slug].id, email=f"technika.{code.lower()}@demo.groupadmin.pl",
            coordinator_name=coordinator, coordinator_phone=phone, region="Dolny Śląsk" if city != "Poznań" else "Wielkopolska",
            funnel_status=funnel, notes=notes,
        )

    for row in EXTRA_PERFORMERS:
        p[row[0].split("@")[0]] = _performer(db, *row)

    # --- Trasa regionalna: 3 koncerty dzień po dniu, autokar, mieszane statusy ---
    tour = [
        ("Trasa Dvořák — Jelenia Góra", 28, "Filharmonia Dolnośląska, Jelenia Góra"),
        ("Trasa Dvořák — Wałbrzych", 29, "Filharmonia Sudecka, Wałbrzych"),
        ("Trasa Dvořák — Legnica", 30, "Teatr im. Modrzejewskiej, Legnica"),
    ]
    tour_sections = [
        ("Trąbka", "Trąbka", 2, 1000, ["lukasz.trabka"]),
        ("Waltornia", "Waltornia", 2, 1000, ["natalia.waltornia"]),
        ("Fagot", "Fagot", 1, 950, ["bartosz.fagot"]),
        ("Klarnet", "Klarnet", 1, 950, ["aleksandra.klarnet"]),
        ("Puzon", "Puzon", 1, 900, ["rafal.puzon"]),
        ("Dyrygent", "Dyrygentura", 1, 4000, ["wojciech.dyrygent"]),
        ("Realizator dźwięku", "Realizacja dźwięku", 1, 800, ["igor.dzwiek"]),
    ]
    # Kolejne koncerty trasy mają coraz mniej potwierdzeń — widać postęp kompletowania składu.
    statuses_by_stop = [
        {"lukasz.trabka": "accepted", "natalia.waltornia": "accepted", "bartosz.fagot": "accepted", "aleksandra.klarnet": "accepted",
         "rafal.puzon": "accepted", "wojciech.dyrygent": "accepted", "igor.dzwiek": "accepted"},
        {"lukasz.trabka": "accepted", "natalia.waltornia": "sent", "bartosz.fagot": "accepted", "aleksandra.klarnet": "declined",
         "rafal.puzon": "sent", "wojciech.dyrygent": "accepted", "igor.dzwiek": "accepted"},
        {"lukasz.trabka": "sent", "natalia.waltornia": "sent", "bartosz.fagot": "sent", "aleksandra.klarnet": "sent",
         "rafal.puzon": "cancelled", "wojciech.dyrygent": "accepted", "igor.dzwiek": "sent"},
    ]
    # hotel, miasto, nr rezerwacji, pokoje, stawka EUR, godziny do końca bezpłatnej rezygnacji
    tour_hotels = [
        ("Hotel Mercure Jelenia Góra", "Jelenia Góra", "MJG-2026-4471", 6, 85, 30),
        ("Hotel Maria Wałbrzych", "Wałbrzych", "HMW-88213", 5, 70, 76),
        ("Qubus Hotel Legnica", "Legnica", "QL-10-5530", 6, 80, 220),
    ]
    for (title, offset, location), statuses, hotel in zip(tour, statuses_by_stop, tour_hotels):
        event = _event(db, filharmonia, title, today + timedelta(days=offset), 19, location,
                       "Dvořák — Symfonia nr 9; Smetana — Wełtawa", day_time(13, 0))
        hotel_name, city, confirmation, rooms, rate, hours_left = hotel
        _get_or_create(
            db, TourHotel, {"event_id": event.id, "hotel_name": hotel_name},
            organization_id=filharmonia.id, city=city, confirmation_nr=confirmation, rooms_booked=rooms,
            room_rate_eur=rate, free_cancellation_deadline=now + timedelta(hours=hours_left),
            contact_email=f"rezerwacje.{confirmation.lower()}@demo.groupadmin.pl", contact_phone="+48 75 000 00 00",
        )
        for pos_title, instrument, quantity, fee, keys in tour_sections:
            position = _position(db, event, pos_title, instrument, quantity, fee)
            for key in keys:
                engagement = _engagement(db, position, p[key], statuses[key],
                                         deadline=now + timedelta(days=offset - 14) if statuses[key] == "sent" else None)
                db.flush()
                if statuses[key] == "accepted" and key == "wojciech.dyrygent":
                    _contract(db, engagement, event, "accepted")
                elif statuses[key] == "accepted":
                    _contract(db, engagement, event, "sent")
            _slot(db, p[keys[0]], _utc(event.event_date, 8), _utc(event.event_date, 23), note="Trasa")
        _day_plan(db, event, [
            ("Wyjazd autokaru", 13, 0, "Parking NFM, Wrocław"),
            ("Zakwaterowanie", 15, 30, "Hotel przy sali"),
            ("Próba akustyczna", 17, 0, "Sala koncertowa"),
            ("Koncert", 19, 0, "Sala koncertowa"),
        ])
        _slot(db, anna, _utc(event.event_date, 8), _utc(event.event_date, 23), note="Trasa — wstępnie wolna")

    # --- Historia: wrześniowe koncerty z rozliczonymi umowami ---
    for title, offset, program in (
        ("Inauguracja sezonu", -35, "Mahler — Symfonia nr 1 «Tytan»"),
        ("Muzyka filmowa — koncert plenerowy", -21, "Kilar, Preisner, Morricone"),
    ):
        event = _event(db, filharmonia, title, today + timedelta(days=offset), 19, "Narodowe Forum Muzyki, Wrocław", program)
        for pos_title, instrument, key in (
            ("Skrzypce I", "Skrzypce", None),
            ("Harfa", "Harfa", "joanna.harfa"),
            ("Trąbka", "Trąbka", "lukasz.trabka"),
        ):
            position = _position(db, event, pos_title, instrument, 1, 1200)
            engagement = _engagement(db, position, p[key] if key else anna, "accepted")
            db.flush()
            _contract(db, engagement, event, "accepted")

    # --- Angaż anulowany przez organizatora + zaproszenie z terminem < 24 h ---
    concert_c = db.query(Event).filter_by(title="Gala Noworoczna", organization_id=filharmonia.id).one()
    harfa = _position(db, concert_c, "Harfa", "Harfa", 1, 1600, "Partia w walcu «Nad pięknym modrym Dunajem».")
    _engagement(db, harfa, p["joanna.harfa"], "cancelled", message="Zmiana programu — partia harfy usunięta.")
    narracja = _position(db, concert_c, "Konferansjer", "Narracja", 1, 1200)
    _engagement(db, narracja, p["ksenia.aktorka"], "sent", deadline=now + timedelta(hours=20),
                message="Pilne: prosimy o odpowiedź do jutra.")
    tenor = _position(db, concert_c, "Tenor solo", "Tenor", 1, 3000)
    _engagement(db, tenor, p["marcin.tenor"], "declined")

    # --- Opera: własne dane dla opera.manager ---
    opera_event = _event(db, opera, "Czarodziejski flet — premiera", today + timedelta(days=35), 19,
                         "Opera Kameralna, Poznań", "Mozart — Czarodziejski flet")
    for pos_title, instrument, quantity, fee, key, status in (
        ("Tenor — Tamino", "Tenor", 1, 3500, "marcin.tenor", "accepted"),
        ("Wiolonczela", "Wiolonczela", 2, 950, "olga.wiolonczela", "accepted"),
        ("Flet solo", "Flet", 1, 1800, "magdalena.flet", "sent"),
        ("Skrzypce", "Skrzypce", 4, 900, "karolina.skrzypce", "sent"),
    ):
        position = _position(db, opera_event, pos_title, instrument, quantity, fee)
        _engagement(db, position, p[key], status, deadline=now + timedelta(days=7) if status == "sent" else None)
    _day_plan(db, opera_event, [("Charakteryzacja", 17, 0, "Garderoby"), ("Spektakl", 19, 0, "Scena Główna")])

    # --- Dostępność Anny na najbliższe weekendy + urlop ---
    for week in range(1, 7):
        saturday = today + timedelta(days=(5 - today.weekday()) % 7 + 7 * (week - 1))
        _slot(db, anna, _utc(saturday, 9), _utc(saturday + timedelta(days=1), 22), note="Weekend")
    vacation = today + timedelta(days=50)
    _slot(db, anna, _utc(vacation, 0), _utc(vacation + timedelta(days=7), 23, 59), "unavailable", "Urlop")

    # --- Powiadomienia mobilne ---
    _notification(db, main_user.id, "day_plan", "Zmiana planu dnia", "Kwartety Beethovena: próba przesunięta na 18:00",
                  delivery=("sent", 1, None))
    _notification(db, main_user.id, "reminder", "Przypomnienie", "Jutro mija termin odpowiedzi na zaproszenie na Galę Noworoczną",
                  delivery=("sent", 1, None))
    _notification(db, p["joanna.harfa"].user_id, "engagement", "Angaż anulowany", "Gala Noworoczna: Harfa — zmiana programu",
                  delivery=("sent", 1, None))

    # --- Zespół backoffice (RBAC) i kolejne zgłoszenie ---
    for email, name, role in (
        ("support@groupadmin.pl", "Kasia Wsparcie", "support_agent"),
        ("finanse@groupadmin.pl", "Robert Faktura", "finance"),
    ):
        _get_or_create(db, Admin, {"email": email}, hashed_password=hash_admin_password(MANAGER_PASSWORD), name=name, role=role)
    _ticket(db, filharmonia, "Prośba o eksport angaży do Excela", "EVENTS", "LOW", "OPEN", None, [
        ("MERCHANT", "Marta Produkcja", "Czy można wyeksportować listę obsady trasy do pliku XLSX dla księgowości?"),
    ])
    _ticket(db, opera, "Nie można zalogować się do panelu", "INTEGRATIONS", "URGENT", "CLOSED", superadmin, [
        ("MERCHANT", "Jan Impresario", "Po zmianie hasła panel zwraca błąd."),
        ("SUPERADMIN", "Support Group Admin", "Zresetowaliśmy sesję — proszę zalogować się ponownie."),
        ("MERCHANT", "Jan Impresario", "Działa, dziękuję."),
    ])


def seed_demo_scenarios() -> dict:
    _ensure_demo_mvp()
    db = SessionLocal()
    try:
        today = date.today()
        superadmin = db.query(Admin).filter(Admin.role == "superadmin").order_by(Admin.id).first()
        main_user = db.query(User).filter_by(email=os.getenv("DEFAULT_USER_EMAIL", "demo.user@groupadmin.pl")).one()
        anna = db.query(PerformerProfile).filter_by(user_id=main_user.id).one()
        filharmonia = db.query(Organization).filter_by(slug="demo-filharmonia").one()

        # --- Organizacje i konta organizatorów (izolacja tenantów, RBAC) ---
        orgs = {"demo-filharmonia": filharmonia}
        for slug, name, status, city, fee, contact in ORGANIZATIONS:
            orgs[slug], _ = _get_or_create(
                db, Organization, {"slug": slug},
                name=name, status=status, city=city, monthly_fee_pln=fee, contact_name=contact,
                contact_email=f"kontakt@{slug}.local", domain=f"{slug}.local", infra_name=slug,
            )
        for email, name, slug, member_role in MANAGERS:
            admin, _ = _get_or_create(
                db, Admin, {"email": email}, hashed_password=hash_admin_password(MANAGER_PASSWORD), name=name, role="worker",
            )
            _get_or_create(db, OrganizationMember, {"organization_id": orgs[slug].id, "admin_id": admin.id}, role=member_role)
        opera = orgs["opera-kameralna-poznan"]

        # --- Wykonawcy ---
        p = {row[0].split("@")[0]: _performer(db, *row) for row in PERFORMERS}

        # --- Koncert A (istniejący, +14 dni 19:00): wszystkie stany angaży ---
        concert_a = db.query(Event).filter_by(title="Koncert symfoniczny — demo", organization_id=filharmonia.id).order_by(Event.id.desc()).first()
        a_start, a_end = _utc(concert_a.event_date, 8), _utc(concert_a.event_date, 23)
        for key in ("piotr.wiolonczela", "ewa.altowka", "tomasz.skrzypce", "karolina.skrzypce", "jakub.kontrabas",
                    "magdalena.flet", "michal.kotly", "zofia.sopran", "krzysztof.oboj", "adam.prywatny"):
            _slot(db, p[key], a_start, a_end, note="Dostępność demo")
        # Karolina ma blokadę wieczorem — wyszukiwarka z dostępnością ją odfiltruje.
        _slot(db, p["karolina.skrzypce"], _utc(concert_a.event_date, 17), _utc(concert_a.event_date, 22), "unavailable", "Inny koncert")

        skrzypce_a = db.query(EventPosition).filter_by(event_id=concert_a.id, title="Skrzypce tutti").one()
        _engagement(db, skrzypce_a, p["tomasz.skrzypce"], "sent", deadline=datetime.now(timezone.utc) + timedelta(days=5))
        _engagement(db, skrzypce_a, p["karolina.skrzypce"], "declined")
        wiolonczela_a = _position(db, concert_a, "Wiolonczela", "Wiolonczela", 2, 1100)
        piotr_a = _engagement(db, wiolonczela_a, p["piotr.wiolonczela"], "accepted")
        altowka_a = _position(db, concert_a, "Altówka", "Altówka", 2, 1000)
        # Termin odpowiedzi minął wczoraj — akceptacja zwróci 409.
        _engagement(db, altowka_a, p["ewa.altowka"], "sent", deadline=datetime.now(timezone.utc) - timedelta(days=1))
        oboj_a = _position(db, concert_a, "Obój I", "Obój", 1, 1000)
        krzysztof_a = _engagement(db, oboj_a, p["krzysztof.oboj"], "accepted")
        kotly_a = _position(db, concert_a, "Kotły", "Kotły", 1, 900)
        _engagement(db, kotly_a, p["michal.kotly"], "declined")
        db.flush()
        _contract(db, piotr_a, concert_a, "accepted")
        _contract(db, krzysztof_a, concert_a, "draft")

        # --- Koncert B (+7 dni 20:00): w pełni obsadzony kwartet ---
        concert_b = _event(db, filharmonia, "Kwartety Beethovena — koncert kameralny", today + timedelta(days=7), 20,
                           "Sala Kameralna NFM, Wrocław", "Beethoven — Kwartety op. 18 nr 1 i op. 59 nr 3", day_time(18, 0))
        kwartet = [
            ("Skrzypce I", "Skrzypce", "tomasz.skrzypce"),
            ("Altówka", "Altówka", "ewa.altowka"),
            ("Wiolonczela", "Wiolonczela", "piotr.wiolonczela"),
        ]
        for title, instrument, key in kwartet:
            position = _position(db, concert_b, title, instrument, 1, 1400)
            engagement = _engagement(db, position, p[key], "accepted")
            db.flush()
            _contract(db, engagement, concert_b, "accepted" if key != "ewa.altowka" else "sent")
        # Pozycja zamknięta: Anna dostała zaproszenie, ale miejsce jest już zajęte → 409.
        full_position = db.query(EventPosition).filter_by(event_id=concert_b.id, title="Skrzypce I").one()
        _engagement(db, full_position, anna, "sent", deadline=datetime.now(timezone.utc) + timedelta(days=3),
                    message="Zapytanie rezerwowe — pierwsza osoba, która potwierdzi.")
        _day_plan(db, concert_b, [
            ("Zbiórka", 17, 30, "Wejście artystów"),
            ("Próba akustyczna", 18, 0, "Sala Kameralna"),
            ("Koncert", 20, 0, "Sala Kameralna"),
        ])

        # --- Koncert C (+45 dni): otwarte wakaty do pokazu wyszukiwarki na żywo ---
        concert_c = _event(db, filharmonia, "Gala Noworoczna", today + timedelta(days=45), 18,
                           "Narodowe Forum Muzyki, Wrocław", "Strauss, Lehár, Kálmán — operetka i walce", day_time(15, 0))
        _position(db, concert_c, "Skrzypce I", "Skrzypce", 6, 1300, "Strój galowy.")
        _position(db, concert_c, "Flet solo", "Flet", 1, 1500)
        _position(db, concert_c, "Kontrabas", "Kontrabas", 2, 1100)
        sopran = _position(db, concert_c, "Sopran solo", "Sopran", 1, 3000, "Aria z operetki Wesoła wdówka.")
        skrzypce_c = db.query(EventPosition).filter_by(event_id=concert_c.id, title="Skrzypce I").one()
        _engagement(db, skrzypce_c, anna, "sent", deadline=datetime.now(timezone.utc) + timedelta(days=10),
                    message="Zapraszamy na Galę Noworoczną — prosimy o odpowiedź w aplikacji.")
        _engagement(db, sopran, p["zofia.sopran"], "sent", deadline=datetime.now(timezone.utc) + timedelta(days=10))
        for key in ("tomasz.skrzypce", "jakub.kontrabas", "magdalena.flet", "zofia.sopran", "adam.prywatny"):
            _slot(db, p[key], _utc(concert_c.event_date, 8), _utc(concert_c.event_date, 23), note="Dostępność demo")
        _day_plan(db, concert_c, [
            ("Wyjazd autokaru", 15, 0, "Parking NFM"),
            ("Próba generalna", 16, 0, "Sala Główna"),
            ("Gala", 18, 0, "Sala Główna"),
        ])

        # --- Koncert D (-10 dni): historia, zaakceptowane umowy ---
        concert_d = _event(db, filharmonia, "Koncert jesienny", today - timedelta(days=10), 19,
                           "Filharmonia — Sala Główna", "Brahms — Koncert skrzypcowy D-dur")
        skrzypce_d = _position(db, concert_d, "Skrzypce tutti", "Skrzypce", 2, 1100)
        wiolonczela_d = _position(db, concert_d, "Wiolonczela", "Wiolonczela", 1, 1100)
        for position, profile in ((skrzypce_d, anna), (wiolonczela_d, p["piotr.wiolonczela"])):
            engagement = _engagement(db, position, profile, "accepted")
            db.flush()
            _contract(db, engagement, concert_d, "accepted")

        # --- Opera (inna organizacja): konflikt terminu z koncertem A ---
        conflict = _event(db, opera, "Gościnny recital — Opera Kameralna", concert_a.event_date, concert_a.start_time.hour,
                          "Opera Kameralna, Poznań", "Recital pieśni — Moniuszko, Karłowicz")
        conflict_position = _position(db, conflict, "Skrzypce — recital", "Skrzypce", 1, 1500)
        _engagement(db, conflict_position, anna, "sent", deadline=datetime.now(timezone.utc) + timedelta(days=4),
                    message="Ten termin koliduje z koncertem w Filharmonii.")
        opera_event = _event(db, opera, "Wesele Figara — próba wznowieniowa", today + timedelta(days=21), 11,
                             "Opera Kameralna, Poznań", "Mozart — Wesele Figara (akt I–II)")
        opera_position = _position(db, opera_event, "Wiolonczela", "Wiolonczela", 1, 900)
        _engagement(db, opera_position, p["olga.wiolonczela"], "accepted")

        # --- Dane rozliczeniowe (Krzysztof celowo bez danych → 404 w panelu) ---
        _billing(db, main_user.id, "business", "Anna Kowalska Music", "8970000001",
                 "ul. Muzyczna 1, 50-001 Wrocław", "PL61109010140000071219812874")
        _billing(db, p["piotr.wiolonczela"].user_id, "individual", "Piotr Nowak", None,
                 "ul. Kasztanowa 12/4, 53-122 Wrocław", "PL27114020040000300201355387")

        # --- Powiadomienia i outbox push ---
        _get_or_create(db, DeviceToken, {"token": "demo-fcm-token-anna"}, user_id=main_user.id, platform="ios")
        _get_or_create(db, DeviceToken, {"token": "demo-fcm-token-tomasz"}, user_id=p["tomasz.skrzypce"].user_id, platform="android", active=False)
        _notification(db, main_user.id, "engagement", "Nowa propozycja angażu", "Gala Noworoczna: Skrzypce I",
                      delivery=("sent", 1, None))
        _notification(db, main_user.id, "engagement", "Nowa propozycja angażu", "Gościnny recital — Opera Kameralna: Skrzypce — recital",
                      delivery=("queued", 0, None))
        _notification(db, main_user.id, "engagement", "Nowa propozycja angażu", "Kwartety Beethovena — koncert kameralny: Skrzypce I",
                      delivery=("failed", 5, "messaging/registration-token-not-registered: Requested entity was not found."))
        _notification(db, main_user.id, "contract", "Umowa zaakceptowana", "Koncert jesienny: Skrzypce tutti", read=True,
                      delivery=("sent", 1, None))
        _notification(db, p["tomasz.skrzypce"].user_id, "engagement", "Nowa propozycja angażu", "Koncert symfoniczny — demo: Skrzypce tutti",
                      delivery=("failed", 5, "messaging/third-party-auth-error: APNs certificate invalid."))
        _notification(db, p["ewa.altowka"].user_id, "contract", "Umowa gotowa do akceptacji", "Kwartety Beethovena — koncert kameralny: Altówka",
                      delivery=("retry", 2, "messaging/unavailable: The service is currently unavailable."))

        # --- Backoffice: płatności, support, komunikaty ---
        for slug, entries in {
            "demo-filharmonia": [(-40, 499, "PAID", "Abonament — wrzesień"), (-10, 499, "PAID", "Abonament — październik"), (20, 499, "PENDING", "Abonament — listopad")],
            "opera-kameralna-poznan": [(-15, 699, "OVERDUE", "Abonament — październik"), (15, 699, "PENDING", "Abonament — listopad")],
            "orkiestra-kameralna-opole": [(-60, 299, "OVERDUE", "Abonament — sierpień"), (-30, 299, "OVERDUE", "Abonament — wrzesień")],
        }.items():
            for offset, amount, status, note in entries:
                _get_or_create(db, OrganizationPaymentSchedule, {"organization_id": orgs[slug].id, "note": note},
                               due_date=_utc(today + timedelta(days=offset), 0), amount=amount, status=status)
        _ticket(db, filharmonia, "Wykonawca nie dostaje powiadomień push", "NOTIFICATIONS", "HIGH", "IN_PROGRESS", superadmin, [
            ("MERCHANT", "Marta Produkcja", "Tomasz Lis twierdzi, że nie dostał powiadomienia o angażu."),
            ("SUPERADMIN", "Support Group Admin", "Widzimy błąd APNs po stronie urządzenia — prosimy o ponowne zalogowanie w aplikacji."),
        ])
        _ticket(db, opera, "Faktura za październik", "BILLING", "MEDIUM", "OPEN", None, [
            ("MERCHANT", "Jan Impresario", "Prosimy o korektę danych nabywcy na fakturze."),
        ])
        _ticket(db, orgs["teatr-muzyczny-krakow"], "Import kalendarza z Excela", "EVENTS", "LOW", "RESOLVED", superadmin, [
            ("MERCHANT", "Ola Scena", "Jak zaimportować listę spektakli?"),
            ("SUPERADMIN", "Support Group Admin", "Szablon importu jest w module Kalendarz → Import."),
        ])
        if not db.query(PlatformAnnouncement).filter_by(title="Nowy moduł: Obsada").first():
            db.add(PlatformAnnouncement(title="Nowy moduł: Obsada", content="Zapraszaj wykonawców i wysyłaj umowy z jednego ekranu.", banner_level="INFO"))
        if not db.query(PlatformAnnouncement).filter_by(title="Prace serwisowe").first():
            db.add(PlatformAnnouncement(title="Prace serwisowe", content="W nocy z soboty na niedzielę 2:00–3:00 możliwe krótkie przerwy.", banner_level="WARNING"))

        _seed_extended(db, today, anna, main_user, orgs, p, superadmin)

        db.commit()
        summary = {
            "organizations": db.query(Organization).count(),
            "performers": db.query(PerformerProfile).count(),
            "events_with_positions": db.query(EventPosition.event_id).distinct().count(),
            "engagements": db.query(Engagement).count(),
            "contracts": db.query(Contract).count(),
            "failed_push": db.query(NotificationDelivery).filter_by(status="failed").count(),
        }
        logger.info("Demo scenarios ready: %s", summary)
        return summary
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    print(json.dumps(seed_demo_scenarios(), ensure_ascii=False, indent=2))
