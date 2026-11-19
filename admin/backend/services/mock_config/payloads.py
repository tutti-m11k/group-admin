"""Dane pod sześć stanów kalendarza i obsady. Daty są wokół dzisiejszego dnia."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from functools import lru_cache
from random import Random

SEASON_ID = 9100
ORG_FALLBACK = 1

CALENDAR_MODES = ("real", "empty", "full", "error")
STAFFING_MODES = ("real", "empty", "full", "extras")


def admin_organization(authorization: str) -> int | None:
    """Organizacja zalogowanego admina albo None, gdy token jest nieważny (tak jak `get_current_admin`)."""
    token = authorization[7:].strip() if authorization.lower().startswith("bearer ") else ""
    if not token:
        return None
    from jose import JWTError, jwt

    from config import ADMIN_SECRET_KEY, ALGORITHM
    from database import SessionLocal
    from models.admin import Admin
    from models.workforce import OrganizationMember
    from utils.token_blacklist import is_token_blacklisted

    try:
        if is_token_blacklisted(token):
            return None
        email = jwt.decode(token, ADMIN_SECRET_KEY, algorithms=[ALGORITHM]).get("sub")
    except JWTError:
        return None
    if not email:
        return None
    db = SessionLocal()
    try:
        admin = db.query(Admin).filter(Admin.email == email).first()
        if admin is None or not getattr(admin, "is_active", True):
            return None
        member = (
            db.query(OrganizationMember)
            .filter(OrganizationMember.admin_id == admin.id, OrganizationMember.is_active.is_(True))
            .order_by(OrganizationMember.organization_id)
            .first()
        )
        return member.organization_id if member else ORG_FALLBACK
    finally:
        db.close()


def season_bounds(today: date | None = None) -> tuple[date, date]:
    today = today or date.today()
    start_year = today.year if today.month >= 9 else today.year - 1
    return date(start_year, 9, 1), date(start_year + 1, 6, 30)


def calendar_body(mode: str, org_id: int) -> tuple[int, object]:
    if mode == "error":
        return 500, {"detail": "Nie udało się wczytać kalendarza. Pozostałe ekrany działają."}
    if mode == "empty":
        return 200, []
    starts_on, ends_on = season_bounds()
    events = _events(org_id)
    return 200, {
        "seasons": [
            {
                "id": SEASON_ID,
                "organization_id": org_id,
                "name": "Sezon mock",
                "starts_on": starts_on.isoformat(),
                "ends_on": ends_on.isoformat(),
                "status": "published",
                "published_at": datetime.now().isoformat(timespec="seconds"),
                "published_by_staff_id": None,
                "event_count": len(events),
            }
        ],
        "events": events,
    }


def _events(org_id: int) -> list[dict]:
    return _season_events(org_id, date.today())


def _event_row(event_id: int) -> dict | None:
    return _events_by_id(date.today()).get(event_id)


@lru_cache(maxsize=4)
def _events_by_id(today: date) -> dict[int, dict]:
    return {row["id"]: row for row in _season_events(ORG_FALLBACK, today)}


@lru_cache(maxsize=8)
def _season_events(org_id: int, today: date) -> list[dict]:
    """Sezon liczony raz na dzień i organizację; wiersze traktujemy jako tylko do odczytu."""
    starts_on, ends_on = season_bounds(today)
    monday = starts_on - timedelta(days=starts_on.weekday())
    rows: list[dict] = []
    week = 0
    while monday <= ends_on:
        friday = monday + timedelta(days=4)
        if starts_on <= friday <= ends_on:
            main_id = 10000 + week * 10 + 5
            title, event_type, place, venue, city = _main_event(week)
            rehearsals = [
                (10000 + week * 10 + 1, 1, "10:00:00", "13:00:00" if week % 2 == 0 else "11:30:00", "section_rehearsal", "Próba sekcyjna — smyczki"),
                (10000 + week * 10 + 2, 2, "10:00:00", "11:30:00", "section_rehearsal", "Próba sekcyjna — dęte drewniane"),
                (20000 + week * 10 + 0, 2, "11:30:00", "13:00:00", "section_rehearsal", "Próba sekcyjna — dęte blaszane"),
                (10000 + week * 10 + 3, 3, "10:00:00", "13:00:00", "tutti_rehearsal", "Próba tutti"),
                (10000 + week * 10 + 4, 4, "10:00:00", "13:00:00", "dress_rehearsal", "Próba generalna"),
            ]
            if week % 2 == 1:
                rehearsals.append((20000 + week * 10 + 9, 1, "11:30:00", "13:00:00", "section_rehearsal", "Próba sekcyjna — perkusja"))
            for rehearsal_id, offset, rehearsal_start, rehearsal_end, rehearsal_type, rehearsal_title in rehearsals:
                day = monday + timedelta(days=offset)
                if starts_on <= day <= ends_on:
                    rows.append(
                        _event(
                            rehearsal_id,
                            org_id,
                            rehearsal_title,
                            day,
                            rehearsal_start,
                            rehearsal_end,
                            rehearsal_type,
                            "rehearsal",
                            "Sala koncertowa im. Stefana Strahla",
                            parent_event_id=main_id,
                        )
                    )
            rows.append(
                _event(
                    main_id,
                    org_id,
                    title,
                    friday,
                    "19:00:00",
                    "21:00:00",
                    event_type,
                    "concert",
                    venue,
                    place_kind=place,
                    city=city,
                    departure_time="17:00:00" if place == "away" else None,
                )
            )

            saturday = monday + timedelta(days=5)
            if starts_on <= saturday <= ends_on:
                tour_title, tour_venue, tour_address, tour_postal, tour_city, departs_at = _away_concert(week)
                arrives_at = (datetime.combine(saturday, time(18)) - timedelta(hours=1, minutes=30)).time().isoformat()
                rows.append(
                    _event(
                        20000 + week * 10 + 1,
                        org_id,
                        f"Przejazd — {tour_city}",
                        saturday,
                        departs_at,
                        arrives_at,
                        "travel",
                        "rehearsal",
                        "Parking przy filharmonii",
                        place_kind="away",
                        city=tour_city,
                        departure_time=departs_at,
                        address=tour_address,
                        postal_code=tour_postal,
                    )
                )
                rows.append(
                    _event(
                        20000 + week * 10 + 2,
                        org_id,
                        f"Próba akustyczna — {tour_venue}",
                        saturday,
                        "16:45:00",
                        "17:30:00",
                        "soundcheck",
                        "rehearsal",
                        tour_venue,
                        place_kind="away",
                        city=tour_city,
                        departure_time=departs_at,
                        address=tour_address,
                        postal_code=tour_postal,
                        parent_event_id=10000 + week * 10 + 8,
                    )
                )
                rows.append(
                    _event(
                        10000 + week * 10 + 8,
                        org_id,
                        tour_title,
                        saturday,
                        "18:00:00",
                        "20:00:00",
                        "concert",
                        "concert",
                        tour_venue,
                        place_kind="away",
                        city=tour_city,
                        departure_time=departs_at,
                        address=tour_address,
                        postal_code=tour_postal,
                        series="Koncerty wyjazdowe",
                    )
                )

            # Co drugi tydzień dwie krótkie audycje dla dzieci w małej sali.
            if week % 2 == 0:
                wednesday = monday + timedelta(days=2)
                for slot, starts_at in enumerate(("09:00:00", "11:00:00"), start=6):
                    if starts_on <= wednesday <= ends_on:
                        rows.append(
                            _event(
                                10000 + week * 10 + slot,
                                org_id,
                                "Audycja dla dzieci — Poznaj orkiestrę",
                                wednesday,
                                starts_at,
                                (datetime.combine(wednesday, time.fromisoformat(starts_at)) + timedelta(hours=1)).time().isoformat(),
                                "education",
                                "education",
                                "Mała sala kameralna",
                                facility_code="FILH-MALA-SALA",
                            )
                        )
            rows.extend(
                row for row in _occasional_events(org_id, week, monday) if starts_on <= date.fromisoformat(row["event_date"]) <= ends_on
            )
        monday += timedelta(days=7)
        week += 1
    return sorted(rows, key=lambda row: (row["event_date"], row["start_time"], row["id"]))


def _main_event(week: int) -> tuple[str, str, str, str, str]:
    repertoire = (
        ("Koncert symfoniczny — Beethoven", "concert", "on_site", "Sala koncertowa im. Stefana Strahla", "Jelenia Góra"),
        ("Koncert kameralny — Mozart", "concert", "on_site", "Sala koncertowa im. Stefana Strahla", "Jelenia Góra"),
        ("Wystąpienie gościnne — Muzyka filmowa", "performance", "away", "Teatr Zdrojowy", "Cieplice"),
        ("Koncert rodzinny — Bajki muzyką pisane", "concert", "on_site", "Sala koncertowa im. Stefana Strahla", "Jelenia Góra"),
        ("Koncert symfoniczny — Mahler", "concert", "on_site", "Sala koncertowa im. Stefana Strahla", "Jelenia Góra"),
        ("Wystąpienie plenerowe — Klasyka w parku", "performance", "away", "Park Zdrojowy", "Jelenia Góra"),
    )
    return repertoire[week % len(repertoire)]


def _occasional_events(org_id: int, week: int, monday: date) -> list[dict]:
    """Rzadsze typy w stałym rytmie tygodni, żeby kalendarz nie był przeładowany."""
    small_hall = {"facility_code": "FILH-MALA-SALA"}
    rows = []
    if week % 4 == 0:
        rows.append(_event(20000 + week * 10 + 3, org_id, "Zebranie zespołu", monday, "10:00:00", "11:30:00", "meeting", "rehearsal", "Mała sala kameralna", **small_hall))
    if week % 6 == 5:
        rows.append(_event(20000 + week * 10 + 4, org_id, "Przesłuchanie do sekcji smyczków", monday, "10:00:00", "14:00:00", "audition", "rehearsal", "Sala koncertowa im. Stefana Strahla"))
    if week % 4 == 2:
        rows.append(
            _event(20000 + week * 10 + 5, org_id, "Warsztaty — kurs mistrzowski skrzypiec", monday, "16:00:00", "19:00:00", "masterclass", "education", "Mała sala kameralna", series="Kursy mistrzowskie", **small_hall)
        )
    if week % 8 == 3:
        rows.append(
            _event(20000 + week * 10 + 6, org_id, "Gala — koncert noworoczny" if monday.month in (12, 1) else "Gala jubileuszowa", monday + timedelta(days=3), "19:00:00", "21:30:00", "gala", "concert", "Sala koncertowa im. Stefana Strahla", series="Gale")
        )
    sunday = monday + timedelta(days=6)
    if week % 3 == 1:
        rows.append(
            _event(20000 + week * 10 + 7, org_id, "Koncert kameralny — kwartet smyczkowy", sunday, "17:00:00", "18:30:00", "chamber_concert", "concert", "Mała sala kameralna", series="Niedziele kameralne", **small_hall)
        )
    if week % 10 == 6:
        rows.append(
            _event(20000 + week * 10 + 8, org_id, "Festiwal Muzyki Dawnej — koncert finałowy", sunday, "12:00:00", "14:00:00", "festival", "concert", "Park Zdrojowy", place_kind="away", city="Jelenia Góra", departure_time="11:00:00", series="Festiwal Muzyki Dawnej")
        )
    return rows


def _away_concert(week: int) -> tuple[str, str, str, str, str, str]:
    tour = (
        ("Koncert wyjazdowy — Wrocław", "Narodowe Forum Muzyki", "pl. Wolności 1", "50-071", "Wrocław", "14:30:00"),
        ("Koncert wyjazdowy — Legnica", "Teatr im. Heleny Modrzejewskiej", "Rynek 39", "59-220", "Legnica", "15:30:00"),
        ("Koncert wyjazdowy — Wałbrzych", "Filharmonia Sudecka", "ul. Słowackiego 4", "58-300", "Wałbrzych", "16:00:00"),
        ("Koncert wyjazdowy — Bolesławiec", "Bolesławiecki Ośrodek Kultury", "ul. Stanisława Augusta 1", "59-700", "Bolesławiec", "16:00:00"),
        ("Koncert wyjazdowy — Zielona Góra", "Filharmonia Zielonogórska", "ul. Mikołaja Kopernika 1", "65-063", "Zielona Góra", "13:30:00"),
    )
    return tour[week % len(tour)]


def _event(
    event_id: int,
    org_id: int,
    title: str,
    day: date,
    starts_at: str,
    ends_at: str,
    event_type: str,
    role: str,
    venue: str,
    *,
    parent_event_id: int | None = None,
    place_kind: str = "on_site",
    city: str = "Jelenia Góra",
    departure_time: str | None = None,
    facility_code: str | None = None,
    address: str | None = None,
    postal_code: str | None = None,
    series: str | None = None,
) -> dict:
    on_site = place_kind == "on_site"
    return {
        "id": event_id,
        "title": title,
        "description": None,
        "event_date": day.isoformat(),
        "start_time": starts_at,
        "end_time": ends_at,
        "departure_time": departure_time,
        "location": venue,
        "link": None,
        "facility_code": facility_code or ("FILH-SALA-STRAHLA" if on_site else None),
        "role": role,
        "program": None,
        "topic_template_id": None,
        "event_template_id": None,
        "organization_id": org_id,
        "season_id": SEASON_ID,
        "event_type": event_type,
        "series": series or ("Audycje szkolne" if role == "education" else ("Repertuar piątkowy" if role == "concert" else None)),
        "status": "scheduled",
        "parent_event_id": parent_event_id,
        "place_kind": place_kind,
        "venue_name": venue,
        "address": address or ("ul. Józefa Piłsudskiego 60" if on_site else "Park Zdrojowy 1"),
        "postal_code": postal_code or ("58-500" if on_site else "58-560"),
        "city": city,
        "dress_code": "frak / czarna długa" if role == "concert" else ("kolorowy strój koncertowy" if role == "education" else "czarny"),
        "revision": 0,
        "updated_at": None,
    }


def staffing_body_for(mode: str, resource: str, event_id: int, org_id: int):
    if mode == "empty":
        return []
    profile = "full" if mode == "full" else _staffing_profile(event_id)
    if resource == "positions":
        return _positions(event_id, org_id, profile)
    if resource == "engagements":
        return _engagements(event_id, profile)
    if resource == "day-plan":
        return _day_plan(event_id, org_id)
    if resource == "hotels":
        return _hotels(event_id, org_id)
    return []


def _stamp() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def _staffing_profile(event_id: int) -> str:
    """Pozornie losowy, stabilny profil: pełny, z brakiem albo pełny z doangażem."""
    return Random(event_id).choice(("full", "missing", "extras"))


def _positions(event_id: int, org_id: int, profile: str) -> list[dict]:
    event = _event_row(event_id)
    if event and event["role"] == "education":
        chairs = [
            ("Skrzypce", "skrzypce", 2, 2, 300),
            ("Fortepian", "fortepian", 1, 1, 350),
            ("Prowadzący", "edukator muzyczny", 1, 1, 350),
        ]
    else:
        chairs = [
            ("Skrzypce I", "skrzypce", 4, 4, 400),
            ("Skrzypce II", "skrzypce", 3, 3, 400),
            ("Wiolonczele", "wiolonczela", 2, 2, 400),
            ("Flet", "flet", 1, 1, 450),
            ("Trąbka", "trąbka", 1, 1, 500),
        ]
    if profile == "missing":
        title, instrument, quantity, _, fee = chairs[-1]
        chairs[-1] = (title, instrument, quantity, max(0, quantity - 1), fee)
    rows = []
    for index, (title, instrument, quantity, accepted, fee) in enumerate(chairs, start=1):
        rows.append(
            {
                "id": event_id * 10 + index,
                "event_id": event_id,
                "organization_id": org_id,
                "title": title,
                "instrument": instrument,
                "quantity": quantity,
                "fee": fee,
                "currency": "PLN",
                "status": "open",
                "notes": "Brakuje muzyka." if accepted < quantity else None,
                "created_at": _stamp(),
                "accepted_count": accepted,
            }
        )
    return rows


def _engagement(event_id: int, index: int, position_id: int, title: str, instrument: str, name: str, status: str) -> dict:
    deadline = (datetime.now() + timedelta(days=2)).replace(microsecond=0).isoformat()
    event = _event_row(event_id)
    return {
        "id": event_id * 100 + index,
        "event_position_id": position_id,
        "performer_id": 8000 + index,
        "status": status,
        "fee": 400,
        "currency": "PLN",
        "response_deadline": deadline if status == "sent" else None,
        "message": "Doangaż" if name.startswith("Doangaż") else None,
        "responded_at": _stamp() if status == "accepted" else None,
        "created_at": _stamp(),
        "event_id": event_id,
        "event_title": event["title"] if event else "Koncert",
        "event_date": event["event_date"] if event else date.today().isoformat(),
        "position_title": title,
        "instrument": instrument,
        "performer_name": name,
        "employment_type": None if name.startswith("Doangaż") else "employment",
        "event_start_time": event["start_time"] if event else "19:00:00",
        "event_location": event["location"] if event else "Sala koncertowa",
        "organization_name": "Filharmonia",
        "contract_id": None,
        "contract_status": None,
    }


def _engagements(event_id: int, profile: str) -> list[dict]:
    positions = _positions(event_id, ORG_FALLBACK, profile)
    names = (
        "Anna Nowak", "Piotr Wójcik", "Ewa Baran", "Jan Mazur", "Maria Król", "Karol Zając", "Alicja Krawiec",
        "Michał Wieczorek", "Katarzyna Wilk", "Piotr Sikora", "Magda Jasińska", "Łukasz Ostrowski", "Iga Czarnecka",
    )
    people: list[tuple[int, str, str, str, str]] = []
    person_index = 0
    for position in positions:
        for _ in range(position["accepted_count"]):
            name = names[person_index % len(names)]
            if profile == "extras" and position is positions[-1]:
                name = f"Doangaż — {name}"
            people.append((position["id"], position["title"], position["instrument"], name, "accepted"))
            person_index += 1
    return [_engagement(event_id, index, position, title, instrument, name, status) for index, (position, title, instrument, name, status) in enumerate(people, start=1)]


def _day_plan(event_id: int, org_id: int) -> list[dict]:
    event = _event_row(event_id)
    day = event["event_date"] if event else date.today().isoformat()
    is_education = bool(event and event["role"] == "education")
    if event and event["role"] == "concert" and event["place_kind"] == "away" and event["departure_time"]:
        start = datetime.fromisoformat(f"{day}T{event['start_time']}")
        return [
            {
                "id": event_id * 100 + 90 + order,
                "event_id": event_id,
                "organization_id": org_id,
                "title": title,
                "starts_at": starts.isoformat(),
                "ends_at": ends.isoformat(),
                "location": location,
                "notes": notes,
                "sort_order": order,
            }
            for order, (title, starts, ends, location, notes) in enumerate(
                (
                    ("Wyjazd autokarem", datetime.fromisoformat(f"{day}T{event['departure_time']}"), start - timedelta(hours=1, minutes=30), "Parking przy filharmonii", f"Przejazd do: {event['city']}"),
                    ("Próba akustyczna", start - timedelta(hours=1, minutes=15), start - timedelta(minutes=30), event["location"], None),
                    ("Koncert", start, datetime.fromisoformat(f"{day}T{event['end_time']}"), event["location"], None),
                    ("Powrót autokarem", datetime.fromisoformat(f"{day}T{event['end_time']}") + timedelta(minutes=45), datetime.fromisoformat(f"{day}T{event['end_time']}") + timedelta(minutes=45), event["location"], "Zbiórka przy wejściu dla artystów"),
                ),
                start=1,
            )
        ]
    return [
        {
            "id": event_id * 100 + 91,
            "event_id": event_id,
            "organization_id": org_id,
            "title": "Przygotowanie sali" if is_education else "Próba generalna",
            "starts_at": f"{day}T08:00:00" if is_education else f"{day}T10:00:00",
            "ends_at": f"{day}T08:45:00" if is_education else f"{day}T13:00:00",
            "location": "Mała sala kameralna" if is_education else "Sala koncertowa",
            "notes": None,
            "sort_order": 1,
        },
        {
            "id": event_id * 100 + 92,
            "event_id": event_id,
            "organization_id": org_id,
            "title": "Audycja dla dzieci" if is_education else "Koncert",
            "starts_at": f"{day}T{event['start_time'] if event else '19:00:00'}",
            "ends_at": f"{day}T{event['end_time'] if event else '21:00:00'}",
            "location": event["location"] if event else "Sala koncertowa",
            "notes": None,
            "sort_order": 2,
        },
    ]


def _hotels(event_id: int, org_id: int) -> list[dict]:
    return [
        {
            "id": 9501,
            "event_id": event_id,
            "organization_id": org_id,
            "hotel_name": "Hotel Cieplice",
            "city": "Jelenia Góra",
            "confirmation_nr": "MOCK-17",
            "contact_email": "recepcja@hotel.example",
            "rooms_booked": 2,
            "room_rate_eur": 80,
            "free_cancellation_deadline": (datetime.now() + timedelta(days=5)).replace(microsecond=0).isoformat(),
        }
    ]


# Zapisani muzycy i edukatorzy, do których inspektor dzwoni po doangaż.
EXTRAS_ROSTER = (
    ("Zofia", "Kalinowska", "musician", "Jelenia Góra", 380, ("skrzypce", "altówka")),
    ("Bartosz", "Lewandowski", "musician", "Wrocław", 420, ("skrzypce",)),
    ("Helena", "Grabowska", "musician", "Wałbrzych", 400, ("skrzypce",)),
    ("Tomasz", "Wróbel", "musician", "Legnica", 400, ("wiolonczela",)),
    ("Natalia", "Sowa", "musician", "Jelenia Góra", 390, ("wiolonczela", "kontrabas")),
    ("Igor", "Michalak", "musician", "Wrocław", 450, ("flet", "piccolo")),
    ("Marta", "Dąbrowska", "musician", "Świdnica", 430, ("flet",)),
    ("Marek", "Lis", "musician", "Wrocław", 500, ("trąbka",)),
    ("Paweł", "Kowalczyk", "musician", "Jelenia Góra", 480, ("trąbka", "kornet")),
    ("Agnieszka", "Pietrzak", "musician", "Jelenia Góra", 350, ("fortepian",)),
    ("Kamil", "Szymański", "musician", "Wałbrzych", 360, ("fortepian", "klawesyn")),
    ("Joanna", "Mróz", "musician", "Jelenia Góra", 320, ("edukator muzyczny", "fortepian")),
    ("Dawid", "Nowicki", "musician", "Wrocław", 340, ("edukator muzyczny", "perkusja")),
    ("Ola", "Bielecka", "musician", "Bolesławiec", 300, ("edukator muzyczny", "śpiew")),
)


def extras_roster(instrument: str | None = None, max_rate: float | None = None) -> list[dict]:
    wanted = (instrument or "").strip().lower()
    stamp = _stamp()
    rows = []
    for index, (first, last, kind, home, rate, instruments) in enumerate(EXTRAS_ROSTER, start=1):
        if wanted and not any(wanted in name for name in instruments):
            continue
        if max_rate is not None and rate > max_rate:
            continue
        rows.append(
            {
                "id": 8100 + index,
                "user_id": 8600 + index,
                "stage_name": None,
                "first_name": first,
                "last_name": last,
                "performer_type": kind,
                "bio": "Zapisany do doangaży.",
                "city": home,
                "country": "Polska",
                "travel_radius_km": 120,
                "min_rate": rate,
                "currency": "PLN",
                "phone": None,
                "photo_url": None,
                "portfolio_url": None,
                "visibility": "public",
                "instruments": [
                    {"id": 8800 + index * 10 + order, "name": name, "proficiency": "professional", "is_primary": order == 0}
                    for order, name in enumerate(instruments)
                ],
                "created_at": stamp,
                "updated_at": stamp,
            }
        )
    return rows


def mock_engagement(position_id: int, performer_id: int, fee: float | None) -> dict:
    event_id = position_id // 10
    position = next((row for row in _positions(event_id, ORG_FALLBACK, "full") if row["id"] == position_id), None)
    person = next((row for row in extras_roster() if row["id"] == performer_id), None)
    name = f"Doangaż — {person['first_name']} {person['last_name']}" if person else "Doangaż"
    row = _engagement(
        event_id,
        90 + performer_id % 10,
        position_id,
        position["title"] if position else "Pozycja",
        position["instrument"] if position else None,
        name,
        "sent",
    )
    row["performer_id"] = performer_id
    row["fee"] = fee if fee is not None else row["fee"]
    return row
