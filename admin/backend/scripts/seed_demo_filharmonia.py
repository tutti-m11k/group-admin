"""Dane demo filharmonii: instytucja, sekcje, kartoteka pracowników i konta dla 7 ról.

Skrypt jest idempotentny: tworzy tylko brakujące rekordy, rozpoznając je po slugu
organizacji, nazwach sekcji i e-mailach. Imiona i nazwiska są wygenerowane.
Uruchomienie w Dockerze:

    docker compose exec backend python scripts/seed_demo_filharmonia.py

Konta demo (hasło aplikacji DEMO_FILHARMONIA_USER_PASSWORD, panelu DEMO_FILHARMONIA_ADMIN_PASSWORD):
koncertmistrz@, kierownik.wiolonczel@, muzyk@ (tylko aplikacja) oraz dyrektor@,
dyrektor.artystyczny@, inspektor@, kadry@, biblioteka@ (aplikacja i panel), wszystkie
w domenie filharmonia.demo.groupadmin.pl.
"""

import json
import os
import sys
import unicodedata

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from database import SessionLocal  # noqa: E402
from models import Admin, User  # noqa: E402
from models.institution import InstitutionSection, StaffMember, StaffRole  # noqa: E402
from models.workforce import Organization, OrganizationMember  # noqa: E402
from utils.logger import logger  # noqa: E402
from utils.security import hash_admin_password, hash_password  # noqa: E402

ORG_SLUG = "filharmonia-demo"
ORG_NAME = "Filharmonia Demo"
ORG_CITY = "Warszawa"
INSTITUTION_CODE = os.getenv("DEMO_INSTITUTION_CODE", "FILH-001")
USER_PASSWORD = os.getenv("DEMO_FILHARMONIA_USER_PASSWORD", "demo-user-change-me")
ADMIN_PASSWORD = os.getenv("DEMO_FILHARMONIA_ADMIN_PASSWORD", "demo-admin-change-me")
EMAIL_DOMAIN = "filharmonia.demo.groupadmin.pl"

# nazwa, rodzaj, instrument główny, liczba muzyków, instrument dodatkowy ostatniej osoby
SECTIONS = [
    ("Skrzypce I", "orchestra", "Skrzypce", 10, None),
    ("Skrzypce II", "orchestra", "Skrzypce", 8, None),
    ("Altówki", "orchestra", "Altówka", 6, None),
    ("Wiolonczele", "orchestra", "Wiolonczela", 6, None),
    ("Kontrabasy", "orchestra", "Kontrabas", 4, None),
    ("Flety", "orchestra", "Flet", 3, "Piccolo"),
    ("Oboje", "orchestra", "Obój", 3, "Rożek angielski"),
    ("Klarnety", "orchestra", "Klarnet", 3, "Klarnet basowy"),
    ("Fagoty", "orchestra", "Fagot", 3, "Kontrafagot"),
    ("Waltornie", "orchestra", "Waltornia", 4, None),
    ("Trąbki", "orchestra", "Trąbka", 3, None),
    ("Puzony", "orchestra", "Puzon", 3, None),
    ("Tuba", "orchestra", "Tuba", 1, None),
    ("Perkusja", "orchestra", "Perkusja", 3, None),
    ("Harfa", "orchestra", "Harfa", 1, None),
    ("Dyrekcja", "office", None, 0, None),
    ("Inspektorat", "office", None, 0, None),
    ("Kadry", "office", None, 0, None),
    ("Biblioteka", "office", None, 0, None),
]

# login (przed @), imię, nazwisko, sekcja, pozycja w sekcji, role, konto panelu, rola w organizacji
PERSONAS = [
    ("koncertmistrz", "Katarzyna", "Wilk", "Skrzypce I", "concertmaster", ["musician", "section_leader"], False, None),
    ("kierownik.wiolonczel", "Piotr", "Sikora", "Wiolonczele", "principal", ["musician", "section_leader"], False, None),
    ("muzyk", "Ewa", "Baran", "Skrzypce I", "tutti", ["musician"], False, None),
    ("dyrektor", "Tomasz", "Król", "Dyrekcja", None, ["director"], True, "owner"),
    ("dyrektor.artystyczny", "Magdalena", "Lis", "Dyrekcja", None, ["artistic_director"], True, "member"),
    ("inspektor", "Marcin", "Dudek", "Inspektorat", None, ["inspector"], True, "member"),
    ("kadry", "Joanna", "Pawlak", "Kadry", None, ["hr"], True, "member"),
    ("biblioteka", "Adam", "Kubiak", "Biblioteka", None, ["librarian"], True, "member"),
]

FIRST_NAMES = [
    "Anna", "Piotr", "Katarzyna", "Tomasz", "Magdalena", "Marcin", "Agnieszka", "Paweł", "Joanna", "Michał",
    "Monika", "Krzysztof", "Aleksandra", "Jakub", "Natalia", "Bartosz", "Karolina", "Grzegorz", "Małgorzata",
    "Kamil", "Zofia", "Wojciech", "Julia", "Rafał", "Dorota", "Mateusz", "Beata", "Szymon", "Paulina",
    "Dariusz", "Iwona", "Maciej", "Weronika", "Jan", "Alicja", "Filip", "Barbara", "Adam", "Ewa", "Hubert",
]
LAST_NAMES = [
    "Nowak", "Wójcik", "Mazur", "Krawczyk", "Kaczmarek", "Zając", "Wróbel", "Walczak", "Michalak", "Szewczyk",
    "Pietrzak", "Marciniak", "Wieczorek", "Adamczyk", "Sobczak", "Kowalczyk", "Kołodziej", "Kurek", "Bąk",
    "Kasprzak", "Szulc", "Jaworek", "Majewicz", "Kozak", "Grabiec", "Stępień", "Urban", "Domagała", "Gil",
]


def _ascii(text: str) -> str:
    text = text.replace("ł", "l").replace("Ł", "L")
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()


def _email(local: str) -> str:
    return f"{local}@{EMAIL_DOMAIN}"


def _generated_people(count: int, taken: set[tuple[str, str]]):
    """Deterministyczna lista (imię, nazwisko) bez powtórzeń i bez osób z PERSONAS."""
    index = 0
    produced = 0
    while produced < count:
        first = FIRST_NAMES[index % len(FIRST_NAMES)]
        last = LAST_NAMES[(index * 7) % len(LAST_NAMES)]
        index += 1
        if (first, last) in taken:
            continue
        taken.add((first, last))
        produced += 1
        yield first, last


def _organization(db) -> Organization:
    organization = db.query(Organization).filter(Organization.slug == ORG_SLUG).first()
    if not organization:
        organization = Organization(name=ORG_NAME, slug=ORG_SLUG, status="active", city=ORG_CITY)
        db.add(organization)
        db.flush()
    if not organization.institution_code:
        taken = db.query(Organization.id).filter(Organization.institution_code == INSTITUTION_CODE).first()
        if taken:
            logger.warning("seed_demo_filharmonia: kod %s jest zajęty, instytucja zostaje bez kodu", INSTITUTION_CODE)
        else:
            organization.institution_code = INSTITUTION_CODE
    return organization


def _sections(db, organization) -> dict[str, InstitutionSection]:
    result = {}
    for order, (name, kind, _instrument, _count, _extra) in enumerate(SECTIONS, start=1):
        section = (
            db.query(InstitutionSection)
            .filter(InstitutionSection.organization_id == organization.id, InstitutionSection.name == name)
            .first()
        )
        if not section:
            section = InstitutionSection(organization_id=organization.id, name=name, kind=kind, sort_order=order * 10)
            db.add(section)
            db.flush()
        result[name] = section
    return result


def _staff(db, organization, section, first, last, email, *, job_type, position, instrument, extra, roles) -> StaffMember:
    staff = (
        db.query(StaffMember)
        .filter(StaffMember.organization_id == organization.id, StaffMember.email == email)
        .first()
    )
    if not staff:
        staff = StaffMember(
            organization_id=organization.id,
            first_name=first,
            last_name=last,
            email=email,
            phone=None,
            job_type=job_type,
            section_id=section.id,
            position_in_section=position,
            main_instrument=instrument,
            extra_instruments_json=json.dumps([extra], ensure_ascii=False) if extra else None,
            employment_type="employment",
            status="active",
        )
        db.add(staff)
        db.flush()
    else:
        # Persona może zmienić sekcję (np. muzyk@ → Skrzypce I) — dopnij kartotekę.
        staff.section_id = section.id
        staff.position_in_section = position
        if instrument:
            staff.main_instrument = instrument
        staff.job_type = job_type
    existing = {row.role for row in staff.roles}
    for role in roles:
        if role not in existing:
            db.add(StaffRole(staff_id=staff.id, role=role))
    return staff


def _member(db, organization, *, user_id=None, admin_id=None, role="member") -> None:
    query = db.query(OrganizationMember).filter(OrganizationMember.organization_id == organization.id)
    query = query.filter(OrganizationMember.user_id == user_id) if user_id else query.filter(OrganizationMember.admin_id == admin_id)
    if not query.first():
        db.add(OrganizationMember(organization_id=organization.id, user_id=user_id, admin_id=admin_id, role=role))


def _phone(number: int) -> str:
    return f"+48 600 {number // 1000:03d} {number % 1000:03d}"


def seed_demo_filharmonia() -> dict:
    db = SessionLocal()
    try:
        organization = _organization(db)
        sections = _sections(db, organization)
        taken = {(first, last) for _login, first, last, *_rest in PERSONAS}
        persona_by_section: dict[str, list[tuple]] = {}
        for persona in PERSONAS:
            persona_by_section.setdefault(persona[3], []).append(persona)

        phone_counter = 1
        accounts = []
        for name, kind, instrument, count, extra in SECTIONS:
            section = sections[name]
            personas = persona_by_section.get(name, [])
            for login, first, last, _section, position, roles, has_panel, org_role in personas:
                email = _email(login)
                staff = _staff(
                    db, organization, section, first, last, email,
                    job_type="musician" if kind == "orchestra" else "office",
                    position=position, instrument=instrument, extra=None, roles=roles,
                )
                if not staff.phone:
                    staff.phone = _phone(phone_counter)
                phone_counter += 1
                user = db.query(User).filter(User.email == email).first()
                if not user:
                    user = User(email=email, hashed_password=hash_password(USER_PASSWORD), facility_code=None, role="wykonawca")
                    db.add(user)
                    db.flush()
                staff.user_id = user.id
                _member(db, organization, user_id=user.id)
                if has_panel:
                    admin = db.query(Admin).filter(Admin.email == email).first()
                    if not admin:
                        admin = Admin(
                            email=email, hashed_password=hash_admin_password(ADMIN_PASSWORD),
                            name=f"{first} {last}", role="worker",
                        )
                        db.add(admin)
                        db.flush()
                    staff.admin_id = admin.id
                    _member(db, organization, admin_id=admin.id, role=org_role or "member")
                accounts.append({"email": email, "roles": roles, "panel": has_panel})

            generated = list(_generated_people(max(count - len(personas), 0), taken))
            for offset, (first, last) in enumerate(generated):
                seat = len(personas) + offset
                if kind != "orchestra":
                    break
                if name == "Skrzypce I":
                    position = {0: "concertmaster", 1: "assistant_concertmaster"}.get(seat, "tutti")
                else:
                    position = "principal" if seat == 0 else "tutti"
                roles = ["musician", "section_leader"] if seat == 0 else ["musician"]
                is_last = seat == count - 1
                email = _email(f"{_ascii(first)}.{_ascii(last)}")
                staff = _staff(
                    db, organization, section, first, last, email,
                    job_type="musician", position=position, instrument=instrument,
                    extra=extra if is_last else None, roles=roles,
                )
                if not staff.phone:
                    staff.phone = _phone(phone_counter)
                phone_counter += 1

        db.commit()
        summary = {
            "organization_id": organization.id,
            "institution_code": organization.institution_code,
            "sections": db.query(InstitutionSection).filter(InstitutionSection.organization_id == organization.id).count(),
            "staff": db.query(StaffMember).filter(StaffMember.organization_id == organization.id).count(),
            "accounts": accounts,
        }
        logger.info("seed_demo_filharmonia: %s", {key: value for key, value in summary.items() if key != "accounts"})
        return summary
    finally:
        db.close()


if __name__ == "__main__":
    result = seed_demo_filharmonia()
    print(json.dumps({key: value for key, value in result.items() if key != "accounts"}, ensure_ascii=False))
    for account in result["accounts"]:
        print(f"{account['email']:<55} role={','.join(account['roles']):<28} panel={'tak' if account['panel'] else 'nie'}")
