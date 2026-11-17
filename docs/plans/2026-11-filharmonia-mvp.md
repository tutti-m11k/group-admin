# Filharmonia MVP: podział prac na etapy

Plan prac dwóch osób (Mikołaj, Łukasz) do prezentacji w filharmonii w połowie grudnia 2026. Każdy etap kończy się punktem kontrolnym: obie części trafiają do `main`, wdrażamy je na serwer QA/demo i razem sprawdzamy wspólny scenariusz.

- Zakres i stan funkcji: arkusz [Roadmapa MVP, v1, v2](https://docs.google.com/spreadsheets/d/1LuVWBo1suoL7GPK4QHsaH_z5Go4xnFaiE2QoXSlxSHA/edit). Numery `MVP-xx` odnoszą się do karty MVP.
- Opis funkcji i scenariusz pokazu: [Opis MVP aplikacji dla orkiestry](https://docs.google.com/document/d/1LnGlxgjQkbng8bT4ia9-Dvkg9y5HG4MWrt5kg91AaKY/edit).
- Przepływy: [tablica Miro](https://miro.com/app/board/uXjVENUZGJY=/).

## Ustalenia z 17.11.2026

- Prezentacja w połowie grudnia. Próba generalna 10–11.12, bufor 14–15.12.
- Listy sekcji, działów i stanowisk przygotowujemy sami dla demo filharmonii.
- Pracownicy używają prywatnych telefonów. Umowa powierzenia przetwarzania danych jest potrzebna przed wdrożeniem produkcyjnym, nie przed pokazem.
- Bez SMS: zaproszenia i odzyskiwanie hasła tylko e-mailem (MVP-06). Telefon w kartotece służy wyłącznie do kontaktu.
- Czat jest dla wszystkich bez ograniczeń. Oficjalne informacje idą komunikatami i powiadomieniami, nie czatem.
- QA i demo działają na jednym serwerze Contabo (sekcja „Serwer QA/demo”).

## Podział odpowiedzialności

| Mikołaj: wydarzenie → skład | MVP | Łukasz: ludzie → komunikacja | MVP |
|---|---|---|---|
| Kalendarz i „Mój grafik” | 08–12 | Instytucja, sekcje, role, kartoteka, import, konta | 01–06 |
| Program i wymagania składu | 13–15 | Nieobecności | 19–21 |
| Zgłaszanie składów | 16–18 | Komunikaty i powiadomienia | 27, 29–31 |
| Nuty dla składu | 25–26 | Tabela obsady, braki, doangaż | 22–24 |
| Czat | 32–35 | Historia zmian, dane demo | 36–37 |
| Push przy zmianach (wywołania K4) | 28 | Serwer QA/demo, wersje testowe aplikacji | INF-1–3 |
| Książka kontaktów | 07 | | |

Mikołaj ma 19 funkcji, Łukasz 18 funkcji i infrastrukturę. Książka kontaktów (MVP-07) przeszła do Mikołaja, żeby wyrównać obciążenie po dodaniu serwera.

## Etapy

### Etap 1: fundament (wt 17.11 – pn 23.11)

| Osoba | Funkcje | Dostarcza innym |
|---|---|---|
| Łukasz | MVP-01 kod instytucji, MVP-02 sekcje i działy, MVP-03 role, MVP-04 kartoteka, MVP-37 seed demo (sekcje, pracownicy, konta dla 7 ról), INF-1 serwer QA/demo | K1 do czw 19.11; zaślepki K2 i K4 do pt 20.11 |
| Mikołaj | MVP-08 typy wydarzeń, MVP-09 na miejscu i wyjazdowe, MVP-10 strój, MVP-13 program, MVP-14 wymagania składu, szkielet nawigacji w aplikacji | szkielet nawigacji do pt 20.11; zaślepka K3 do wt 24.11 |

Punkt kontrolny pn 23.11, na serwerze QA: demo filharmonia ma sekcje, role i pracowników, a koncert w panelu ma typ, salę, strój, program i wymagania dla każdej sekcji.

### Etap 2: składy, nieobecności, komunikaty (wt 24.11 – pn 30.11)

| Osoba | Funkcje | Dostarcza innym |
|---|---|---|
| Mikołaj | MVP-16 zgłoszenie składu, MVP-17 statusy, MVP-18 zatwierdzanie, MVP-15 wymagania nutowe, MVP-25 nuty dla składu, sprawdzenie MVP-26 | pełne K3 do pn 30.11; `seed_events_and_lineups` do seedu demo |
| Łukasz | MVP-19 zgłoszenie nieobecności, MVP-20 prywatność rodzaju, MVP-21 rejestr, MVP-29 komunikaty do grup, MVP-30 komunikat obowiązkowy, sprawdzenie MVP-27 i MVP-31 | pełne K2 do śr 26.11; K4 z odbiorcami do pt 27.11 |

Punkt kontrolny pn 30.11: muzyk zgłasza nieobecność, kierownik widzi ją przy zgłaszaniu składu, inspektor zatwierdza i publikuje skład, skład widzi nuty, a komunikat obowiązkowy do składu zbiera potwierdzenia.

### Etap 3: braki, doangaż, czat, grafik (wt 1.12 – pn 7.12)

| Osoba | Funkcje |
|---|---|
| Mikołaj | MVP-32 kanały automatyczne, MVP-33 nowy czat, MVP-34 wiadomości z push, MVP-11 „Mój grafik” |
| Łukasz | MVP-22 tabela obsady, MVP-23 automatyczne braki, MVP-24 doangaż z braku, MVP-05 import z Excela, INF-2 wersje testowe aplikacji |

Punkt kontrolny pn 7.12: nieobecność w zatwierdzonym składzie tworzy brak w tabeli obsady, inspektor zaprasza muzyka z zewnątrz, a brak znika po przyjęciu zaproszenia. Muzycy piszą w kanale sekcji i składu, a muzyk widzi swój grafik. Wszystko działa na telefonach z wersji testowej, podłączonych do serwera QA.

Czat ma tylko tydzień, więc w MVP wiadomości odświeżają się co kilka sekund i przychodzi push. Połączenie na żywo (WebSocket) przechodzi do v1.

### Etap 4: domknięcie i próba (wt 8.12 – pt 11.12)

| Osoba | Funkcje |
|---|---|
| Mikołaj | MVP-35 moderacja, MVP-12 eksport grafiku do kalendarza, MVP-28 push przy zmianie godziny, sali lub składu, MVP-07 książka kontaktów |
| Łukasz | MVP-06 aktywacja kont e-mailem, MVP-36 historia zmian, domknięcie MVP-37, INF-3 zamrożenie demo |
| Razem, czw–pt 10–11.12 | próba generalna według scenariusza z Opisu MVP, poprawki |

Punkt kontrolny pt 11.12: cały scenariusz prezentacji przechodzi na danych demo, na laptopie i dwóch telefonach, bez ręcznych poprawek w bazie.

## Kontrakty między nami

Zasada: najpierw na `main` trafia zaślepka z docelową sygnaturą (osobny mały PR), potem implementacja. Druga osoba pisze kod od razu przeciw zaślepce. Nazwy poniżej są propozycją; można je zmienić, jeśli obie strony się zgodzą przed pierwszym użyciem.

Kluczem pracownika we wszystkich kontraktach jest `staff_id` (rekord kartoteki `institution_staff`), nie `user_id`. Kadry dodają pracowników przed aktywacją kont, więc część osób nie ma jeszcze konta w aplikacji. Konto podpina się do kartoteki później (`user_id` dla aplikacji, `admin_id` dla panelu).

### K1. Sekcje, role, pracownicy (Łukasz → Mikołaj): GOTOWE 17.11

- Modele: `models/institution.py` (`InstitutionSection`, `StaffMember`, `StaffRole`), kolumna `organizations.institution_code`, migracja `20261117_l1`.
- Role orkiestry: `musician`, `section_leader`, `inspector`, `director`, `artistic_director`, `hr`, `librarian`. Jedna osoba może mieć kilka ról. Obecne `owner`, `manager` organizacji dają pełny dostęp do instytucji w panelu.
- `services/institution/api.py`:
  - `list_sections(db, org_id) -> list[SectionOut]`, gdzie `SectionOut = {id, name, kind: "orchestra" | "office", sort_order, staff_count, leader_staff_ids}`;
  - `section_members(db, org_id, section_id=None, include_inactive=False) -> list[MemberOut]`, gdzie `MemberOut = {staff_id, user_id, admin_id, first_name, last_name, full_name, email, phone, job_type, section_id, section_name, position_in_section, main_instrument, extra_instruments, employment_type, status, photo_url, roles}`;
  - `staff_for_user(db, user_id)`, `staff_for_admin(db, admin_id, org_id)`, `staff_roles(staff)`, `user_roles(db, org_id, user_id)`, `user_ids_for_staff(db, org_id, staff_ids)`;
  - w panelu `require_admin_roles(db, admin, org_id, {"inspector", ...})`;
  - w aplikacji zależności FastAPI `current_staff` i `require_staff_roles("section_leader", ...)`, które zwracają `StaffMember` zalogowanego pracownika.
- REST panelu (prefiks `/admin/institution/organizations/{org_id}`): `GET`/`PATCH` (kod instytucji), `GET /me` (moje role), `GET`/`POST /sections`, `PATCH`/`DELETE /sections/{id}`, `GET`/`POST /staff`, `GET`/`PATCH /staff/{id}`, `PUT /staff/{id}/accounts` (podpięcie kont, tylko właściciel lub manager).
- REST aplikacji: `GET /users/institution/me` (instytucja, moja kartoteka, role), `GET /users/institution/sections`, `GET /users/institution/members?section_id=` (kontakty bez danych kadrowych).
- Seed: `admin/backend/scripts/seed_demo_filharmonia.py` (K5).

### K2. Nieobecności (Łukasz → Mikołaj): zaślepka GOTOWA 17.11, całość śr 26.11

- `services/absences/api.py`: `absent_staff_ids(db, org_id, start, end, section_id=None) -> set[int]`. Zaślepka zwraca pusty zbiór.
- Zwraca tylko, kto jest nieobecny. Rodzaj nieobecności nigdy nie wychodzi poza moduł kadr.

### K3. Wydarzenia i składy (Mikołaj → Łukasz), zaślepka wt 24.11, całość pn 30.11

- `services/lineups/api.py`:
  - `events_in_range(db, org_id, start, end) -> list[EventSummary]`, gdzie `EventSummary = {id, title, event_type, starts_at, venue}`;
  - `event_lineup(db, event_id) -> dict[section_id, LineupSection]`, gdzie `LineupSection = {status: "draft" | "submitted" | "approved" | "published", required, staff_ids}`.
- Braki liczymy przy odczycie: wymagane minus osoby ze składu bez nieobecnych (K2) minus przyjęte doangaże. Nie ma osobnej tabeli braków do synchronizacji.

### K4. Powiadomienia do odbiorców (Łukasz → Mikołaj): GOTOWE 17.11 poza `event_id`

- `services/notify/api.py`: `notify(db, org_id, audience, kind, title, body, link=None) -> list[Notification]`. Funkcja nie robi commita: powiadomienia zapisują się razem ze zmianą wywołującego.
- `audience` ma dokładnie jeden klucz: `{"staff_ids": [...]}`, `{"user_ids": [...]}`, `{"section_id": n}`, `{"event_id": n}` (opublikowany skład, przez K3) albo `{"all": True}`. Osoby bez konta w aplikacji są pomijane.
- `event_id` do czasu K3 zwraca pustą listę i loguje ostrzeżenie. Łukasz podłącza go po dostarczeniu K3.
- Mikołaj wywołuje `notify` przy zgłoszeniu i publikacji składu, przy zmianie godziny lub sali (MVP-28) i przy nowej wiadomości w czacie.

### K5. Seed demo (Łukasz, z częścią Mikołaja)

- `admin/backend/scripts/seed_demo_filharmonia.py` należy do Łukasza i jest idempotentny, tak jak `seed_demo_scenarios.py`. Gotowe 17.11: „Filharmonia Demo” z kodem `FILH-001`, 15 sekcji orkiestry (61 muzyków z pozycjami i instrumentami dodatkowymi), 4 działy biura i konta demo w domenie `filharmonia.demo.groupadmin.pl`: `koncertmistrz@`, `kierownik.wiolonczel@`, `muzyk@` (aplikacja) oraz `dyrektor@`, `dyrektor.artystyczny@`, `inspektor@`, `kadry@`, `biblioteka@` (aplikacja i panel). Hasła jak w pozostałych seedach demo. Uruchomienie: `docker compose exec backend python scripts/seed_demo_filharmonia.py`.
- W etapie 2 Mikołaj dostarcza `seed_events_and_lineups(db, org)` w swoim module (wydarzenia, program, wymagania, przykładowe składy, nuty), a seed Łukasza ją wywołuje.

## Strefy kodu

Każdy edytuje tylko swoją strefę. Plik wspólny edytujemy minimalnie: jedna linia na nowy moduł, ponowne przeczytanie pliku tuż przed edycją, bez przeformatowania.

| Obszar | Mikołaj | Łukasz |
|---|---|---|
| Backend, nowe moduły | `services/programs/`, `services/lineups/`, `services/chat/` | `services/institution/`, `services/absences/`, `services/notify/`, `services/org_announcements/`, `services/staffing/` |
| Backend, istniejące | `services/calendar_management/`, `services/workforce/materials.py`, `models/event.py` | `services/workforce/router.py` (angaże, umowy, powiadomienia), `services/workforce/invitations.py`, `services/user_auth/` |
| Modele | `models/programs.py`, `models/lineups.py`, `models/chat.py` | `models/institution.py`, `models/absences.py`, `models/org_announcements.py`, `models/staffing.py` |
| Panel `admin/frontend/src/app/(dashboard)/` | `kalendarz/`, nowy `sklady/`, `obsada/MaterialsPanel.tsx` | `pracownicy/`, `uzytkownicy/`, `obsada/page.tsx`, `obsada/InvitationsPanel.tsx`, nowe `nieobecnosci/`, `komunikaty/`, `tabela-obsady/` |
| Aplikacja `mobile/lib/` | nawigacja i zakładki (`main.dart`), nowe `features/schedule/`, `features/lineups/`, `features/chat/`, `features/contacts/`, istniejące `features/sheet_music/`, `features/workforce/screens/today_screen.dart` | nowe `features/absences/`, `features/announcements/` (okno komunikatu obowiązkowego), istniejące `features/auth/`, `features/invitations/`, `features/workforce/screens/notifications_screen.dart` |
| Testy | `tests/test_programs.py`, `tests/test_lineups.py`, `tests/test_chat.py` | `tests/test_institution.py`, `tests/test_absences.py`, `tests/test_announcements.py`, `tests/test_staffing.py` |
| Infrastruktura | | konfiguracja serwera, `docker-compose.yml`, `.env.example`, wersje testowe aplikacji |

Pliki wspólne: `admin/backend/models/__init__.py` (jedna linia importu), `admin/backend/main.py` (jedna linia `include_router`), `admin/frontend/src/utils/api.ts` (nowe metody na końcu sekcji swojego modułu). Nawigacja aplikacji należy do Mikołaja: szkielet z zakładkami Grafik, Składy (dla kierowników), Czat, Nieobecności i Więcej powstaje do 20.11, a Łukasz podpina ekrany pod gotowe miejsca.

## Git, migracje i testy

- Każdy pracuje na gałęzi etapu (`mikolaj/etap-1`, `lukasz/etap-1`) i wystawia PR do `main`. Zaślepki kontraktów wchodzą do `main` wcześniej, osobnymi małymi PR.
- Na punkcie kontrolnym obie gałęzie wchodzą do `main`, `main` idzie na serwer QA, a gałąź następnego etapu startuje od świeżego `main`.
- Migracje Alembic: prefiksy `20261117_l<N>` (Łukasz) i `20261117_m<N>` (Mikołaj).
  - `20261117_l1` (sekcje, role, kartoteka) ma `down_revision = "20261014_merge01"`.
  - Pierwsza migracja Mikołaja ma `down_revision = "20261117_l1"`, bo wymagania składu wskazują na sekcje.
  - Dalej każdy łańcuchuje na swojej poprzedniej migracji. Dwa heady scala migracja merge, którą Łukasz robi na punkcie kontrolnym.
- Testy backendu na własnej bazie: `cd admin/backend && TEST_DB_PATH=/tmp/ga-test-<imię>.db pytest -q`.
- Jeśli ktoś pracuje kilkoma sesjami Claude w jednym katalogu, obowiązują dodatkowo zasady z `2026-10-roadmap.md` (sesje nie commitują, tylko koordynator).

## Serwer QA/demo (Contabo)

Jeden serwer służy do testów i do pokazu.

- Plan: Cloud VPS 4 (4 vCPU, 8 GB RAM, 100 GB SSD, 200 Mbit/s), €4,40 miesięcznie z VAT przy umowie na 24 miesiące (stan strony z 17.11.2026). Przy umowie miesięcznej dochodzi jednorazowa opłata startowa, której kwoty strona nie podaje. Cloud VPS 6 (6 vCPU, 12 GB RAM) kosztuje €6,00 i nie ma opłaty startowej, więc przy krótkiej umowie może wyjść podobnie. Warto sprawdzić to w koszyku przed zamówieniem.
- 8 GB RAM wystarcza na jeden komplet z `docker-compose.yml`: PostgreSQL, API, panel organizacji, backoffice i worker push.

**INF-1, etap 1 (Łukasz).** Uruchomienie serwera:
- serwer z Dockerem i wdrożeniem `main` jedną komendą;
- domena z HTTPS: iOS domyślnie blokuje połączenia bez HTTPS, a powiadomienia i logowanie i tak tego wymagają;
- konto serwisowe Firebase i klucz APNs, żeby push działał na telefonach;
- codzienna kopia bazy.

**INF-2, etap 3 (Łukasz).** Wersje testowe aplikacji:
- TestFlight dla iOS i wersja wewnętrzna na Androida;
- obie budowane z `API_BASE_URL` wskazującym na serwer;
- instalacja na telefonach do pokazu.

**INF-3, etap 4 (Łukasz).** Zamrożenie demo:
- od próby generalnej 11.12 na serwer trafiają tylko uzgodnione poprawki;
- przed prezentacją baza wraca do stanu z seedu demo filharmonii;
- jeśli po 11.12 trzeba dalej testować, drugi komplet usług (osobna baza i subdomena) mieści się na tym samym serwerze.
