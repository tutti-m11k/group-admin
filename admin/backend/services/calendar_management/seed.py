"""Sezon demo filharmonii: sale, ustawienia uzupełniania, import migawki repertuaru, składy i nuty.

Idempotentne. Przechodzi przez ten sam zapis co panel (`import/apply`), więc próby,
program, wymagania i szkice składów powstają z ustawień sezonu, a nie z osobnej ścieżki.
Statusy składów i nuty demo dokłada `services.lineups.seed`. Seed Łukasza może wywołać:

    from services.calendar_management.seed import seed_events_and_lineups
    seed_events_and_lineups(db, organization)
"""

from datetime import date

from sqlalchemy.orm import Session

from models import Facility
from scripts.seed_demo_filharmonia import SECTIONS
from services.lineups.seed import seed_lineups_and_sheets

from .seasons import create_season, get_season
from .season_fill import ImportRequest, ImportSettingsIn, apply_import, save_settings
from .sources.filharmonia_dolnoslaska import SOURCE, SOURCE_URL, load_snapshot

SEASON_NAME = "2026/2027"
SEASON_START = date(2026, 9, 1)
SEASON_END = date(2027, 6, 30)
HOME = "ul. Józefa Piłsudskiego 60"
HALLS = (
    ("FILH-SALA-STRAHLA", "Sala koncertowa im. Stefana Strahla"),
    ("FILH-SALA-KAMERALNA", "Sala kameralna"),
)
AWAY_ROOM = "Zdrojowy Teatr Animacji"
REHEARSALS = [
    {"event_type": "section_rehearsal", "days_before": 2, "start_time": "10:00", "end_time": "13:00"},
    {"event_type": "tutti_rehearsal", "days_before": 1, "start_time": "10:00", "end_time": "13:00"},
    {"event_type": "dress_rehearsal", "days_before": 0, "start_time": "10:00", "end_time": "13:00"},
]
DRESS = {
    "frak": "frak / czarna długa",
    "czarny": "czarny",
    "poranek": "ciemny, swobodny",
}


def _requirements() -> list[dict]:
    return [
        {"section_name": name, "required_count": count}
        for name, kind, _instrument, count, _extra in SECTIONS
        if kind == "orchestra" and count
    ]


def _series(name: str, *, event_type: str, dress: str, orchestra: bool = False) -> dict:
    rule = {
        "event_type": event_type,
        "dress_code": dress,
        "duration_min": 120,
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


def seed_events_and_lineups(db: Session, org) -> dict:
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
    db.commit()
    return {"season_id": season.id, "facilities": halls, **summary, **lineups}
