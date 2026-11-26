"""Sezon demo filharmonii: sale, ustawienia uzupełniania, import migawki repertuaru, składy i nuty.

Idempotentne. Przechodzi przez ten sam zapis co panel (`import/apply`), więc próby,
program, wymagania i szkice składów powstają z ustawień sezonu, a nie z osobnej ścieżki.
Statusy składów i nuty demo dokłada `services.lineups.seed`. Seed Łukasza może wywołać:

    from services.calendar_management.seed import seed_events_and_lineups
    seed_events_and_lineups(db, organization)

Kalendarz z mock_config (`calendar=full` / „Sezon mock”) zapisuje `seed_mock_calendar`.
"""

from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy.orm import Session

from models import Event, Facility, Season
from models.event_template import EventTemplate
from models.institution import InstitutionSection, StaffMember
from models.lineups import LineupMember, LineupSection
from models.programs import EventProgramItem, EventSectionRequirement
from scripts.seed_demo_filharmonia import EMAIL_DOMAIN, SECTIONS
from services.event_template_service.schemas import rehearsals_to_json
from services.lineups.seed import GRAFIK_DEMO_SOURCE, section_staff, seed_lineups_and_sheets

from .seasons import create_season, get_season
from .season_fill import ImportRequest, ImportSettingsIn, apply_import, save_settings
from .sources.filharmonia_dolnoslaska import SOURCE, SOURCE_URL, load_snapshot

MOCK_CALENDAR_SOURCE = "mock_config"
MOCK_SEASON_NAME = "Sezon mock"

SEASON_NAME = "2026/2027"
SEASON_START = date(2026, 9, 1)
SEASON_END = date(2027, 6, 30)
HOME = "ul. Józefa Piłsudskiego 60"
HALLS = (
    ("FILH-SALA-STRAHLA", "Sala koncertowa im. Stefana Strahla"),
    ("FILH-SALA-KAMERALNA", "Sala kameralna"),
)
AWAY_ROOM = "Zdrojowy Teatr Animacji"
# Standardowy tydzień przy koncercie w piątek 19:00 — próby pon–pt 9–13.
REHEARSALS = [
    {"event_type": "section_rehearsal", "days_before": 4, "start_time": "09:00", "end_time": "13:00"},
    {"event_type": "section_rehearsal", "days_before": 3, "start_time": "09:00", "end_time": "13:00"},
    {"event_type": "tutti_rehearsal", "days_before": 2, "start_time": "09:00", "end_time": "13:00"},
    {"event_type": "tutti_rehearsal", "days_before": 1, "start_time": "09:00", "end_time": "13:00"},
    {"event_type": "dress_rehearsal", "days_before": 0, "start_time": "09:00", "end_time": "13:00"},
]

# Skład standardowej orkiestry symfonicznej (14/12/10/8/6 + dęte/blacha/perkusja/harfa).
STANDARD_ORCHESTRA = [
    ("Skrzypce I", 14),
    ("Skrzypce II", 12),
    ("Altówki", 10),
    ("Wiolonczele", 8),
    ("Kontrabasy", 6),
    ("Flety", 3),
    ("Oboje", 3),
    ("Klarnety", 3),
    ("Fagoty", 3),
    ("Waltornie", 4),
    ("Trąbki", 3),
    ("Puzony", 3),
    ("Tuba", 1),
    ("Perkusja", 3),
    ("Harfa", 1),
]
DRESS = {
    "frak": "frak / czarna długa",
    "czarny": "czarny",
    "poranek": "ciemny, swobodny",
}


def _requirements() -> list[dict]:
    return [{"section_name": name, "required_count": count} for name, count in STANDARD_ORCHESTRA]


def _series(name: str, *, event_type: str, dress: str, orchestra: bool = False, duration_min: int = 120) -> dict:
    rule = {
        "event_type": event_type,
        "dress_code": dress,
        "duration_min": duration_min,
        "uses_orchestra": orchestra,
        "rehearsals": REHEARSALS if orchestra else [],
        "requirements": _requirements() if orchestra else [],
    }
    return rule


def demo_settings(hall_codes: dict[str, str]) -> dict:
    rooms = {
        name: {"place_kind": "on_site", "facility_code": hall_codes[name]}
        for _code, name in HALLS
    }
    rooms[AWAY_ROOM] = {
        "place_kind": "away",
        "venue_name": AWAY_ROOM,
        "address": "Park Zdrojowy 1",
        "postal_code": "58-560",
        "city": "Jelenia Góra",
        "departure_time": "17:00",
    }
    dress = DRESS
    series = {
        "Standardowy tydzień orkiestry": _series(
            "Standardowy tydzień orkiestry",
            event_type="concert",
            dress=dress["frak"],
            orchestra=True,
            duration_min=120,
        ),
        "Koncert symfoniczny": _series("Koncert symfoniczny", event_type="concert", dress=dress["frak"], orchestra=True),
        "Koncert chóralny": _series("Koncert chóralny", event_type="concert", dress=dress["frak"]),
        "Koncert kameralny": _series("Koncert kameralny", event_type="concert", dress=dress["czarny"]),
        "Zdrojowe Czwartki z Filharmonią": _series("Zdrojowe Czwartki z Filharmonią", event_type="concert", dress=dress["czarny"]),
        "Niedzielny poranek muzyczny": _series("Niedzielny poranek muzyczny", event_type="education", dress=dress["poranek"]),
    }
    for name in (
        "Koncert Gordonowski",
        "Koncert jazzowy",
        "Koncert nadzwyczajny",
        "Koncert szkoły muzycznej",
        "Wydarzenie inne",
    ):
        series[name] = _series(name, event_type="concert", dress=dress["czarny"])
    return {
        "source_url": SOURCE_URL,
        "rehearsal_room": HALLS[0][1],
        "rooms": rooms,
        "series": series,
    }


def _hall(db: Session, org_id: int, code: str, name: str) -> Facility:
    facility = db.query(Facility).filter(Facility.organization_id == org_id, Facility.name == name).first()
    if facility:
        return facility
    if db.query(Facility.id).filter(Facility.code == code).first():
        code = f"{code}-{org_id}"
    facility = Facility(
        code=code,
        name=name,
        city="Jelenia Góra",
        address=HOME,
        email=f"{code.lower()}@filharmonia.demo.groupadmin.pl",
        organization_id=org_id,
    )
    db.add(facility)
    db.flush()
    return facility


def _season(db: Session, org_id: int):
    from models import Season

    existing = (
        db.query(Season).filter(Season.organization_id == org_id, Season.name == SEASON_NAME).first()
    )
    if existing:
        return existing
    return create_season(db, org_id, SEASON_NAME, SEASON_START, SEASON_END)


def _ensure_standard_week_template(db: Session) -> EventTemplate:
    """Szablon wydarzenia z próbami pon–pt — osobno od cyklu sezonu (import settings)."""
    name = "Standardowy tydzień orkiestry"
    existing = db.query(EventTemplate).filter(EventTemplate.name == name).first()
    rehearsals_json = rehearsals_to_json(REHEARSALS)
    if existing:
        if not existing.rehearsals_json:
            existing.rehearsals_json = rehearsals_json
        if existing.role != "concert":
            existing.role = "concert"
        if not existing.default_start_time:
            existing.default_start_time = time(19, 0)
        db.flush()
        return existing
    template = EventTemplate(
        name=name,
        role="concert",
        title="Koncert symfoniczny",
        description="Pon–pt próby 9–13 względem daty koncertu; koncert zwykle piątek 19:00.",
        default_start_time=time(19, 0),
        rehearsals_json=rehearsals_json,
        active=True,
    )
    db.add(template)
    db.flush()
    return template


def seed_events_and_lineups(db: Session, org) -> dict:
    _ensure_standard_week_template(db)
    halls = {name: _hall(db, org.id, code, name).code for code, name in HALLS}
    season = _season(db, org.id)
    save_settings(db, season, ImportSettingsIn(**demo_settings(halls)))
    summary = apply_import(
        db,
        get_season(db, season.id),
        None,
        ImportRequest(source="rows", origin=SOURCE, rows=load_snapshot()),
    )
    lineups = seed_lineups_and_sheets(db, get_season(db, season.id))
    # Grafik w app wymaga opublikowanego sezonu (bez pełnej walidacji luk publish_season).
    season = get_season(db, season.id)
    if season.status != "published":
        season.status = "published"
        season.published_at = datetime.now(timezone.utc)
    grafik = seed_grafik_demo(db, org, season=season, halls=halls)
    db.commit()
    return {"season_id": season.id, "facilities": halls, **summary, **lineups, **grafik}


def _next_friday_on_or_after(day: date) -> date:
    return day + timedelta(days=(4 - day.weekday()) % 7)


def _clock(value: str) -> time:
    return time.fromisoformat(value)


def _publish_violin_lineup(db: Session, event: Event, violins: InstitutionSection, *, include_muzyk: bool) -> None:
    """Opublikowany skład Skrzypce I — z muzyk@ albo bez (szary koncert w grafiku)."""
    muzyk = (
        db.query(StaffMember)
        .filter(StaffMember.organization_id == event.organization_id, StaffMember.email == f"muzyk@{EMAIL_DOMAIN}")
        .first()
    )
    required = 8
    existing_req = (
        db.query(EventSectionRequirement)
        .filter(EventSectionRequirement.event_id == event.id, EventSectionRequirement.section_id == violins.id)
        .first()
    )
    if existing_req is None:
        db.add(EventSectionRequirement(event_id=event.id, section_id=violins.id, required_count=required))
    else:
        existing_req.required_count = required

    lineup = (
        db.query(LineupSection)
        .filter(LineupSection.event_id == event.id, LineupSection.section_id == violins.id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if lineup is None:
        lineup = LineupSection(event_id=event.id, section_id=violins.id, status="published", published_at=now)
        db.add(lineup)
        db.flush()
    else:
        lineup.members.clear()
        db.flush()

    staff = section_staff(db, violins.id)
    if include_muzyk and muzyk is not None:
        # Persona demo zawsze w składzie „gra”, nawet poza pierwszą ósemką pozycji.
        chosen = [muzyk] + [row for row in staff if row.id != muzyk.id][: required - 1]
    else:
        chosen = [row for row in staff if muzyk is None or row.id != muzyk.id][:required]

    for seat, person in enumerate(chosen, start=1):
        db.add(LineupMember(lineup_section_id=lineup.id, staff_id=person.id, seat=seat))
    lineup.status = "published"
    lineup.published_at = lineup.published_at or now


def _add_rehearsals(db: Session, concert: Event, specs: list[dict], *, place: dict, external_prefix: str) -> list[Event]:
    created = []
    for index, spec in enumerate(specs):
        day = concert.event_date - timedelta(days=spec["days_before"])
        child = Event(
            title=spec.get("title") or f"Próba — {concert.title}",
            event_date=day,
            start_time=_clock(spec["start_time"]),
            end_time=_clock(spec["end_time"]),
            role="rehearsal",
            event_type=spec["event_type"],
            parent_event_id=concert.id,
            organization_id=concert.organization_id,
            season_id=concert.season_id,
            status="scheduled",
            external_source=GRAFIK_DEMO_SOURCE,
            external_id=f"{external_prefix}-r{index}",
            dress_code=None,
            **place,
        )
        db.add(child)
        created.append(child)
    db.flush()
    return created


def seed_grafik_demo(db: Session, org, *, season: Season | None = None, halls: dict[str, str] | None = None) -> dict:
    """Trzy bloki w grafiku muzyka: tydzień orkiestry, cykl bez gry, wyjazd.

    1) pon–pt próby + koncert piątek 19:00 (gra)
    2) 2 próby + koncert (nie gra — szary)
    3) 3 dni prób + koncert wyjazdowy (gra)
    """
    season = season or _season(db, org.id)
    if season.status != "published":
        season.status = "published"
        season.published_at = datetime.now(timezone.utc)

    if halls is None:
        halls = {name: _hall(db, org.id, code, name).code for code, name in HALLS}

    violins = (
        db.query(InstitutionSection)
        .filter(InstitutionSection.organization_id == org.id, InstitutionSection.name == "Skrzypce I")
        .one()
    )
    home = {
        "place_kind": "on_site",
        "facility_code": halls[HALLS[0][1]],
        "venue_name": HALLS[0][1],
        "city": "Jelenia Góra",
        "address": HOME,
    }
    away = {
        "place_kind": "away",
        "facility_code": None,
        "venue_name": AWAY_ROOM,
        "address": "Park Zdrojowy 1",
        "postal_code": "58-560",
        "city": "Jelenia Góra",
        "departure_time": _clock("17:00"),
    }
    rehearsal_place = {
        "place_kind": "on_site",
        "facility_code": halls[HALLS[0][1]],
        "venue_name": HALLS[0][1],
        "city": "Jelenia Góra",
        "address": HOME,
    }

    # Kasuj poprzedni blok grafik_demo (idempotentnie).
    db.query(Event).filter(
        Event.organization_id == org.id,
        Event.external_source == GRAFIK_DEMO_SOURCE,
    ).delete(synchronize_session=False)
    db.flush()

    # Start od najbliższego piątku ≥ dziś+3 (żeby tydzień pon–pt był w przyszłości).
    friday_a = _next_friday_on_or_after(date.today() + timedelta(days=3))
    friday_b = friday_a + timedelta(days=7)
    friday_c = friday_b + timedelta(days=7)

    blocks = []

    # 1) Standardowy tydzień: REHEARSALS pon–pt + koncert pt 19:00
    concert_a = Event(
        title="Tydzień orkiestry — koncert piątkowy",
        event_date=friday_a,
        start_time=_clock("19:00"),
        end_time=_clock("21:00"),
        role="concert",
        event_type="concert",
        series="Standardowy tydzień orkiestry",
        organization_id=org.id,
        season_id=season.id,
        status="scheduled",
        external_source=GRAFIK_DEMO_SOURCE,
        external_id="block-a-concert",
        dress_code=DRESS["frak"],
        **home,
    )
    db.add(concert_a)
    db.flush()
    db.add(EventProgramItem(event_id=concert_a.id, position=0, composer="Beethoven", title="VII symfonia"))
    _add_rehearsals(db, concert_a, REHEARSALS, place=rehearsal_place, external_prefix="block-a")
    _publish_violin_lineup(db, concert_a, violins, include_muzyk=True)
    blocks.append({"id": concert_a.id, "participation": "playing", "kind": "week"})

    # 2) Cykl bez gry: 2 próby + koncert
    concert_b = Event(
        title="Koncert kameralny",
        event_date=friday_b,
        start_time=_clock("19:00"),
        end_time=_clock("21:00"),
        role="concert",
        event_type="concert",
        series="Koncert kameralny",
        organization_id=org.id,
        season_id=season.id,
        status="scheduled",
        external_source=GRAFIK_DEMO_SOURCE,
        external_id="block-b-concert",
        dress_code=DRESS["czarny"],
        **home,
    )
    db.add(concert_b)
    db.flush()
    db.add(EventProgramItem(event_id=concert_b.id, position=0, composer="Mozart", title="Eine kleine Nachtmusik"))
    _add_rehearsals(
        db,
        concert_b,
        [
            {"event_type": "tutti_rehearsal", "days_before": 2, "start_time": "09:00", "end_time": "13:00"},
            {"event_type": "dress_rehearsal", "days_before": 1, "start_time": "09:00", "end_time": "13:00"},
        ],
        place=rehearsal_place,
        external_prefix="block-b",
    )
    _publish_violin_lineup(db, concert_b, violins, include_muzyk=False)
    blocks.append({"id": concert_b.id, "participation": "other", "kind": "skip"})

    # 3) 3 dni prób + koncert wyjazdowy
    concert_c = Event(
        title="Koncert wyjazdowy — Zdrojowy Teatr Animacji",
        event_date=friday_c,
        start_time=_clock("19:00"),
        end_time=_clock("21:00"),
        role="concert",
        event_type="concert",
        series="Zdrojowe Czwartki z Filharmonią",
        organization_id=org.id,
        season_id=season.id,
        status="scheduled",
        external_source=GRAFIK_DEMO_SOURCE,
        external_id="block-c-concert",
        dress_code=DRESS["czarny"],
        **away,
    )
    db.add(concert_c)
    db.flush()
    db.add(EventProgramItem(event_id=concert_c.id, position=0, composer="Dvořák", title="IX symfonia „Z Nowego Świata”"))
    _add_rehearsals(
        db,
        concert_c,
        [
            {"event_type": "section_rehearsal", "days_before": 3, "start_time": "09:00", "end_time": "13:00"},
            {"event_type": "tutti_rehearsal", "days_before": 2, "start_time": "09:00", "end_time": "13:00"},
            {"event_type": "dress_rehearsal", "days_before": 1, "start_time": "09:00", "end_time": "13:00"},
        ],
        place=rehearsal_place,
        external_prefix="block-c",
    )
    _publish_violin_lineup(db, concert_c, violins, include_muzyk=True)
    blocks.append({"id": concert_c.id, "participation": "playing", "kind": "away"})

    db.flush()
    return {"grafik_demo_blocks": blocks, "grafik_demo_fridays": [friday_a.isoformat(), friday_b.isoformat(), friday_c.isoformat()]}


def _parse_clock(value: str | None) -> time | None:
    if not value:
        return None
    return time.fromisoformat(value)


def _mock_season(db: Session, org_id: int, starts_on: date, ends_on: date) -> Season:
    """Sezon „Sezon mock” albo istniejący nakładający się — bez drugiego sezonu na te same daty."""
    named = (
        db.query(Season)
        .filter(Season.organization_id == org_id, Season.name == MOCK_SEASON_NAME)
        .first()
    )
    if named:
        named.starts_on = starts_on
        named.ends_on = ends_on
        if named.status != "published":
            named.status = "published"
            named.published_at = named.published_at or datetime.now(timezone.utc)
        db.flush()
        return named

    overlapping = (
        db.query(Season)
        .filter(
            Season.organization_id == org_id,
            Season.starts_on <= ends_on,
            Season.ends_on >= starts_on,
        )
        .order_by(Season.id)
        .first()
    )
    if overlapping:
        overlapping.name = MOCK_SEASON_NAME
        overlapping.starts_on = starts_on
        overlapping.ends_on = ends_on
        if overlapping.status != "published":
            overlapping.status = "published"
            overlapping.published_at = overlapping.published_at or datetime.now(timezone.utc)
        db.flush()
        return overlapping

    season = Season(
        organization_id=org_id,
        name=MOCK_SEASON_NAME,
        starts_on=starts_on,
        ends_on=ends_on,
        status="published",
        published_at=datetime.now(timezone.utc),
    )
    db.add(season)
    db.flush()
    return season


def seed_mock_calendar(db: Session, org) -> dict:
    """Zapisuje sale i wydarzenia z mock_config (calendar=full) do Postgres — idempotentnie."""
    from services.mock_config.payloads import MOCK_HALLS, HALL_ADDRESS, HALL_CITY, season_bounds, _season_events

    _ensure_standard_week_template(db)
    starts_on, ends_on = season_bounds()
    halls = {}
    for code, name, note in MOCK_HALLS:
        facility = _hall(db, org.id, code, name)
        if note and not facility.notes:
            facility.notes = note
        if not facility.city:
            facility.city = HALL_CITY
        if not facility.address:
            facility.address = HALL_ADDRESS
        if not facility.region:
            facility.region = "dolnośląskie"
        halls[code] = facility.code

    season = _mock_season(db, org.id, starts_on, ends_on)
    rows = _season_events(org.id, date.today())

    existing = {
        event.external_id: event
        for event in db.query(Event)
        .filter(
            Event.organization_id == org.id,
            Event.external_source == MOCK_CALENDAR_SOURCE,
            Event.external_id.isnot(None),
        )
        .all()
    }
    wanted_ids = {str(row["id"]) for row in rows}
    for external_id, event in list(existing.items()):
        if external_id not in wanted_ids:
            db.delete(event)
            existing.pop(external_id, None)
    db.flush()

    id_map: dict[int, int] = {}
    for row in rows:
        external_id = str(row["id"])
        facility_code = row.get("facility_code")
        if facility_code:
            facility_code = halls.get(facility_code, facility_code)
        payload = {
            "title": row["title"],
            "description": row.get("description"),
            "event_date": date.fromisoformat(row["event_date"]),
            "start_time": _parse_clock(row["start_time"]),
            "end_time": _parse_clock(row.get("end_time")),
            "departure_time": _parse_clock(row.get("departure_time")),
            "location": row.get("location"),
            "link": row.get("link"),
            "facility_code": facility_code,
            "role": row["role"],
            "program": row.get("program"),
            "organization_id": org.id,
            "season_id": season.id,
            "event_type": row.get("event_type"),
            "series": row.get("series"),
            "status": row.get("status") or "scheduled",
            "external_source": MOCK_CALENDAR_SOURCE,
            "external_id": external_id,
            "place_kind": row.get("place_kind"),
            "venue_name": row.get("venue_name"),
            "address": row.get("address"),
            "postal_code": row.get("postal_code"),
            "city": row.get("city"),
            "dress_code": row.get("dress_code"),
            "revision": row.get("revision") or 0,
            "parent_event_id": None,
        }
        event = existing.get(external_id)
        if event:
            for key, value in payload.items():
                setattr(event, key, value)
        else:
            event = Event(**payload)
            db.add(event)
            existing[external_id] = event
        db.flush()
        id_map[row["id"]] = event.id

    for row in rows:
        parent_mock_id = row.get("parent_event_id")
        event = existing[str(row["id"])]
        event.parent_event_id = id_map.get(parent_mock_id) if parent_mock_id else None

    db.commit()
    event_count = db.query(Event.id).filter(Event.season_id == season.id).count()
    return {
        "season_id": season.id,
        "season_name": season.name,
        "starts_on": season.starts_on.isoformat(),
        "ends_on": season.ends_on.isoformat(),
        "facilities": halls,
        "mock_events": len(rows),
        "season_event_count": event_count,
    }
