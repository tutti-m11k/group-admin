from __future__ import annotations
from datetime import date, time, datetime
from io import BytesIO

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from sqlalchemy.orm import Session

from models import Facility
from utils.helpers import normalize_facility_code
from utils.logger import logger
from .logic import create_event
from .schemas import EventCreate

SHEET_NAME = "Wydarzenia"

# Kolejność i nagłówki kolumn szablonu (kolejność ma znaczenie tylko dla wyglądu —
# import mapuje kolumny po nazwie nagłówka, więc przestawienie kolumn nie zepsuje wgrywania).
COLUMNS = [
    ("title", "Tytuł*"),
    ("role", "Typ* (koncert / edukacja)"),
    ("event_date", "Data* (RRRR-MM-DD)"),
    ("start_time", "Godzina* (GG:MM)"),
    ("location", "Lokalizacja (dla koncertu)"),
    ("facility_code", "Kod placówki (dla edukacji)"),
    ("link", "Link (opcjonalnie)"),
    ("description", "Opis / Program"),
    ("event_type", "Rodzaj (koncert, edukacja, próba sekcyjna, próba tutti, próba generalna)"),
    ("series", "Cykl"),
    ("place_kind", "Miejsce (sala / wyjazd)"),
    ("venue_name", "Nazwa miejsca (wyjazd)"),
    ("address", "Adres"),
    ("postal_code", "Kod pocztowy"),
    ("city", "Miasto"),
    ("end_time", "Godzina zakończenia (GG:MM)"),
    ("departure_time", "Godzina wyjazdu (GG:MM)"),
    ("dress_code", "Strój"),
    ("program", "Program (kompozytor – tytuł w każdej linii)"),
    ("external_id", "Identyfikator (opcjonalnie)"),
]

ROLE_ALIASES = {
    "koncert": "concert",
    "concert": "concert",
    "edukacja": "education",
    "edukacyjne": "education",
    "education": "education",
}

# Warianty nagłówków tolerowane przy imporcie (np. gdy ktoś usunie gwiazdkę/dopisek)
HEADER_ALIASES = {
    "tytuł": "title",
    "tytul": "title",
    "typ": "role",
    "typ (koncert / edukacja)": "role",
    "data": "event_date",
    "data (rrrr-mm-dd)": "event_date",
    "godzina": "start_time",
    "godzina (gg:mm)": "start_time",
    "lokalizacja": "location",
    "lokalizacja (dla koncertu)": "location",
    "kod placówki": "facility_code",
    "kod placowki": "facility_code",
    "kod placówki (dla edukacji)": "facility_code",
    "link": "link",
    "link (opcjonalnie)": "link",
    "opis": "description",
    "opis / program": "description",
    "rodzaj": "event_type",
    "rodzaj (koncert, edukacja, próba sekcyjna, próba tutti, próba generalna)": "event_type",
    "cykl": "series",
    "miejsce": "place_kind",
    "miejsce (sala / wyjazd)": "place_kind",
    "nazwa miejsca": "venue_name",
    "nazwa miejsca (wyjazd)": "venue_name",
    "adres": "address",
    "kod pocztowy": "postal_code",
    "kod": "postal_code",
    "miasto": "city",
    "godzina zakończenia": "end_time",
    "godzina zakonczenia": "end_time",
    "godzina zakończenia (gg:mm)": "end_time",
    "godzina wyjazdu": "departure_time",
    "godzina wyjazdu (gg:mm)": "departure_time",
    "strój": "dress_code",
    "stroj": "dress_code",
    "program (kompozytor – tytuł w każdej linii)": "program",
    "program utworów": "program",
    "identyfikator": "external_id",
    "identyfikator (opcjonalnie)": "external_id",
}

# Samo „program” zostaje opisem starych plików. Nowa kolumna ma dłuższy nagłówek.
HEADER_ALIASES["program"] = "description"

EVENT_TYPE_ALIASES = {
    "koncert": "concert",
    "concert": "concert",
    "spektakl": "performance",
    "nagranie": "recording",
    "edukacja": "education",
    "edukacyjne": "education",
    "education": "education",
    "próba sekcyjna": "section_rehearsal",
    "proba sekcyjna": "section_rehearsal",
    "próba tutti": "tutti_rehearsal",
    "proba tutti": "tutti_rehearsal",
    "próba generalna": "dress_rehearsal",
    "proba generalna": "dress_rehearsal",
    "koncert kameralny": "chamber_concert",
    "festiwal": "festival",
    "gala": "gala",
    "koncert okolicznościowy": "gala",
    "koncert okolicznosciowy": "gala",
    "warsztaty": "masterclass",
    "kurs mistrzowski": "masterclass",
    "przesłuchanie": "audition",
    "przesluchanie": "audition",
    "casting": "audition",
    "zebranie": "meeting",
    "zebranie zespołu": "meeting",
    "zebranie zespolu": "meeting",
    "próba akustyczna": "soundcheck",
    "proba akustyczna": "soundcheck",
    "wyjazd": "travel",
    "przejazd": "travel",
}
PLACE_ALIASES = {
    "sala": "on_site",
    "na miejscu": "on_site",
    "on_site": "on_site",
    "wyjazd": "away",
    "away": "away",
}


def _strip_header(raw: str) -> str:
    return raw.replace("*", "").strip().lower()


def generate_import_template(db: Session, organization_ids: list[int] | None = None) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = SHEET_NAME

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="00BCD4", end_color="00BCD4", fill_type="solid")

    for col_idx, (_, label) in enumerate(COLUMNS, start=1):
        cell = ws.cell(row=1, column=col_idx, value=label)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(vertical="center", wrap_text=True)

    ws.row_dimensions[1].height = 32
    ws.freeze_panes = "A2"

    widths = [30, 22, 16, 14, 26, 20, 30, 40, 36, 24, 22, 28, 28, 16, 16, 22, 18, 22, 42, 28]
    for col_idx, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    # Przykładowy wiersz ułatwiający wypełnienie
    example_row = [
        "Koncert Edukacyjny - Barok",
        "koncert",
        date.today().isoformat(),
        "18:00",
        "Kino LOT, Jelenia Góra",
        "",
        "https://bilety.przyklad.pl/koncert",
        "Program: J.S. Bach, A. Vivaldi",
    ]
    for col_idx, value in enumerate(example_row, start=1):
        cell = ws.cell(row=2, column=col_idx, value=value)
        cell.font = Font(italic=True, color="999999")

    # Rozwijana lista dla kolumny "Typ"
    dv = DataValidation(type="list", formula1='"koncert,edukacja"', allow_blank=True, showErrorMessage=True)
    dv.error = "Wpisz 'koncert' lub 'edukacja'."
    dv.errorTitle = "Nieprawidłowy typ"
    ws.add_data_validation(dv)
    dv.add(f"B3:B500")

    # Arkusz pomocniczy z kodami placówek, żeby klient wiedział czego użyć w kolumnie "Kod placówki"
    facility_query = db.query(Facility)
    if organization_ids is not None:
        facility_query = facility_query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    facilities = facility_query.order_by(Facility.city, Facility.name).all()
    ws2 = wb.create_sheet("Placówki (kody)")
    for col_idx, label in enumerate(["Kod", "Nazwa", "Miasto"], start=1):
        cell = ws2.cell(row=1, column=col_idx, value=label)
        cell.font = header_font
        cell.fill = header_fill
    for row_idx, fac in enumerate(facilities, start=2):
        ws2.cell(row=row_idx, column=1, value=fac.code)
        ws2.cell(row=row_idx, column=2, value=fac.name)
        ws2.cell(row=row_idx, column=3, value=fac.city or "")
    ws2.column_dimensions["A"].width = 18
    ws2.column_dimensions["B"].width = 32
    ws2.column_dimensions["C"].width = 20

    buffer = BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def _parse_date_cell(value) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    for fmt in ("%Y-%m-%d", "%d.%m.%Y", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _parse_time_cell(value) -> time | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.time()
    if isinstance(value, time):
        return value
    text = str(value).strip()
    for fmt in ("%H:%M:%S", "%H:%M", "%H.%M"):
        try:
            return datetime.strptime(text, fmt).time()
        except ValueError:
            continue
    return None


def _cell_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


def parse_import_file(content: bytes, db: Session, organization_id: int | None = None) -> dict:
    try:
        wb = load_workbook(BytesIO(content), data_only=True)
    except Exception:
        return {"created": 0, "errors": [{"row": 0, "message": "Nie udało się odczytać pliku. Upewnij się, że to plik .xlsx."}]}

    ws = wb[SHEET_NAME] if SHEET_NAME in wb.sheetnames else wb.worksheets[0]

    header_row = next(ws.iter_rows(min_row=1, max_row=1), None)
    if not header_row:
        return {"created": 0, "errors": [{"row": 1, "message": "Arkusz jest pusty."}]}

    col_map: dict[str, int] = {}
    for cell in header_row:
        if cell.value is None:
            continue
        key = HEADER_ALIASES.get(_strip_header(str(cell.value)))
        if key:
            col_map[key] = cell.column

    required_cols = {"title", "role", "event_date", "start_time"}
    missing = required_cols - col_map.keys()
    if missing:
        return {
            "created": 0,
            "errors": [{"row": 1, "message": f"Brak wymaganych kolumn w nagłówku: {', '.join(sorted(missing))}. Pobierz aktualny szablon."}],
        }

    facility_query = db.query(Facility)
    if organization_id is not None:
        facility_query = facility_query.filter(Facility.organization_id == organization_id)
    facility_codes = {normalize_facility_code(f.code) for f in facility_query.all()}

    created = 0
    errors: list[dict] = []
    pending_events: list[EventCreate] = []

    for row in ws.iter_rows(min_row=2):
        row_num = row[0].row
        get = lambda key: row[col_map[key] - 1].value if key in col_map else None

        title = _cell_text(get("title"))
        role_raw = _cell_text(get("role")).lower()
        location = _cell_text(get("location")) or None
        facility_code_raw = _cell_text(get("facility_code")) or None
        link = _cell_text(get("link")) or None
        description = _cell_text(get("description")) or None

        # Pomiń całkowicie puste wiersze
        if not any([title, role_raw, get("event_date"), get("start_time"), location, facility_code_raw]):
            continue

        if not title:
            errors.append({"row": row_num, "message": "Brak tytułu wydarzenia."})
            continue

        role = ROLE_ALIASES.get(role_raw)
        if not role:
            errors.append({"row": row_num, "message": f"Nieprawidłowy typ '{role_raw}' — wpisz 'koncert' lub 'edukacja'."})
            continue

        event_date = _parse_date_cell(get("event_date"))
        if not event_date:
            errors.append({"row": row_num, "message": "Nieprawidłowa lub brakująca data (oczekiwano RRRR-MM-DD)."})
            continue

        start_time = _parse_time_cell(get("start_time"))
        if not start_time:
            errors.append({"row": row_num, "message": "Nieprawidłowa lub brakująca godzina (oczekiwano GG:MM)."})
            continue

        facility_code = normalize_facility_code(facility_code_raw)
        if role == "education":
            if not facility_code:
                errors.append({"row": row_num, "message": "Wydarzenie typu 'edukacja' wymaga kodu placówki."})
                continue
            if facility_code not in facility_codes:
                errors.append({"row": row_num, "message": f"Nieznany kod placówki: '{facility_code_raw}'."})
                continue

        try:
            pending_events.append(EventCreate(
                title=title,
                description=description,
                event_date=event_date,
                start_time=start_time,
                location=location,
                link=link,
                facility_code=facility_code if role == "education" else None,
                role=role,
                organization_id=organization_id,
            ))
        except Exception as e:
            errors.append({"row": row_num, "message": f"Nieprawidłowe dane: {e}"})

    for data in pending_events:
        create_event(data, db)
        created += 1

    logger.info("Excel import: created=%d errors=%d", created, len(errors))
    return {"created": created, "errors": errors}


def _program_lines(text: str) -> list[dict]:
    items = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        if " – " in line:
            composer, title = line.split(" – ", 1)
        elif " - " in line:
            composer, title = line.split(" - ", 1)
        else:
            composer, title = "", line
        items.append({"composer": composer.strip(), "title": title.strip()})
    return items


def read_import_rows(content: bytes) -> dict:
    """Czyta szablon sezonu do podglądu importu. Nie tworzy wydarzeń."""
    try:
        wb = load_workbook(BytesIO(content), data_only=True)
    except Exception:
        return {"rows": [], "errors": [{"row": 0, "message": "Nie udało się odczytać pliku. Upewnij się, że to plik .xlsx."}]}

    ws = wb[SHEET_NAME] if SHEET_NAME in wb.sheetnames else wb.worksheets[0]
    header_row = next(ws.iter_rows(min_row=1, max_row=1), None)
    if not header_row:
        return {"rows": [], "errors": [{"row": 1, "message": "Arkusz jest pusty."}]}

    col_map: dict[str, int] = {}
    for cell in header_row:
        if cell.value is None:
            continue
        key = HEADER_ALIASES.get(_strip_header(str(cell.value)))
        if key:
            col_map[key] = cell.column

    rows = []
    errors = []
    for row in ws.iter_rows(min_row=2):
        row_num = row[0].row
        get = lambda key: row[col_map[key] - 1].value if key in col_map else None
        title = _cell_text(get("title"))
        if not any(_cell_text(get(key)) or get(key) for key in ("title", "event_date", "start_time", "role", "event_type")):
            continue
        event_date = _parse_date_cell(get("event_date"))
        start_time = _parse_time_cell(get("start_time"))
        if not title or not event_date or not start_time:
            errors.append({"row": row_num, "message": "Wiersz wymaga tytułu, daty i godziny rozpoczęcia."})
            continue
        event_type = EVENT_TYPE_ALIASES.get(_cell_text(get("event_type")).lower())
        if get("event_type") and not event_type:
            errors.append({"row": row_num, "message": f"Nieznany rodzaj „{_cell_text(get('event_type'))}”."})
            continue
        if not event_type:
            event_type = ROLE_ALIASES.get(_cell_text(get("role")).lower())
        place_kind = PLACE_ALIASES.get(_cell_text(get("place_kind")).lower()) or None
        start_text = start_time.strftime("%H:%M")
        external_id = _cell_text(get("external_id")) or f"excel:{event_date.isoformat()}:{start_text}:{title}"
        end_time = _parse_time_cell(get("end_time"))
        departure = _parse_time_cell(get("departure_time"))
        rows.append(
            {
                "external_id": external_id,
                "title": title,
                "event_date": event_date.isoformat(),
                "start_time": start_text,
                "end_time": end_time.strftime("%H:%M") if end_time else None,
                "event_type": event_type,
                "series": _cell_text(get("series")) or None,
                "place_kind": place_kind,
                "facility_code": _cell_text(get("facility_code")) or None,
                "venue_name": _cell_text(get("venue_name")) or None,
                "address": _cell_text(get("address")) or None,
                "postal_code": _cell_text(get("postal_code")) or None,
                "city": _cell_text(get("city")) or None,
                "departure_time": departure.strftime("%H:%M") if departure else None,
                "dress_code": _cell_text(get("dress_code")) or None,
                "description": _cell_text(get("description")) or None,
                "program": _program_lines(_cell_text(get("program"))),
            }
        )
    return {"rows": rows, "errors": errors}
