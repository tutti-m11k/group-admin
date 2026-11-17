# Filharmonia MVP: plan implementacji Mikołaja

Szczegółowy plan części „wydarzenie → skład” z [`2026-11-filharmonia-mvp.md`](2026-11-filharmonia-mvp.md). Daty etapów, kontrakty K1–K5 i strefy kodu obowiązują stamtąd; ten dokument rozpisuje je na modele, endpointy, ekrany i PR.

## Zakres

| Grupa | MVP | API | Panel | Aplikacja |
|---|---|---|---|---|
| Kalendarz i „Mój grafik” | 08–12 | sezon, pola wydarzenia, grafik, ICS | `/kalendarz` | zakładka Grafik |
| Uzupełnianie kalendarza sezonu | 08–10, 13 | import ze strony i z Excela, generator prób, braki | `/kalendarz` → „Uzupełnij kalendarz” | — |
| Program i wymagania składu | 13–15 | program, wymagania sekcji, wymagania nutowe | karta wydarzenia | szczegóły wydarzenia |
| Zgłaszanie składów | 16–18 | składy i statusy | nowy `/sklady` | zakładka Składy |
| Nuty dla składu | 25–26 | widoczność nut po składzie | `MaterialsPanel` | istniejący czytnik |
| Czat | 32–35 | kanały, wiadomości, moderacja | — | zakładka Czat |
| Push przy zmianach | 28 | wywołania `notify` (K4) | — | centrum powiadomień, odświeżenie grafiku |
| Książka kontaktów | 07 | gotowe `GET /users/institution/members` | — | Więcej → Kontakty |

Landing i backoffice są poza zakresem. Harmonogram obejmuje weekendy.

## Dane demo

Repertuar pochodzi z [repertuaru Filharmonii Dolnośląskiej](https://filharmoniadolnoslaska.pl/repertuar).

- **Parser** jest pierwszym źródłem narzędzia „Uzupełnij kalendarz”: `admin/backend/services/calendar_management/sources/filharmonia_dolnoslaska.py`.
- **Migawka do seedu** leży w `sources/data/filharmonia_dolnoslaska.json`. Seed nie zależy od internetu i przechodzi przez tę samą usługę importu co panel.

Zawartość migawki:

- 41 wydarzeń, od 6.11.2026 do 26.02.2027, każde z `external_id` (identyfikator wpisu ze strony + data, bo poranki o 10:00 i 12:00 dzielą jeden wpis);
- 9 z orkiestrą symfoniczną, z programem (kompozytor, utwór) i wykonawcami;
- dwie sale na miejscu: Sala koncertowa im. Stefana Strahla i Sala kameralna, ul. Józefa Piłsudskiego 60, 58-500 Jelenia Góra;
- 4 wydarzenia wyjazdowe w Zdrojowym Teatrze Animacji, Park Zdrojowy 1, 58-560 Jelenia Góra.

Odświeżenie migawki: `cd admin/backend && python -m services.calendar_management.sources.filharmonia_dolnoslaska`.

Strona nie podaje prób, stroju ani godziny zakończenia. Seed uzupełnia je tymi samymi ustawieniami sezonu, które w panelu ustawia administracja:

- koniec wydarzenia: start + 2 h;
- przed każdym koncertem z orkiestrą: próba sekcyjna i tutti dwa dni wcześniej oraz próba generalna w dniu koncertu, 10:00–13:00;
- strój:
  - symfoniczny i chóralny: „frak / czarna długa”;
  - kameralny i wyjazdowy: „czarny”;
  - poranki: „ciemny, swobodny”.

Wymagania składu i przykładowe składy dostają tylko wydarzenia z orkiestrą.

## Reguły produktowe

**Sezon.**
- Sezon należy do jednej instytucji (`seasons.organization_id`). Każda instytucja ustala własne sezony: nazwę, daty (np. wrzesień–czerwiec albo styczeń–grudzień) i ustawienia uzupełniania kalendarza. Nie widzi sezonów, wydarzeń, sal ani ustawień innych instytucji, a reguły nie porównują się z innymi instytucjami.
- Wydarzenia filharmonii należą do sezonu (`draft` albo `published`).
- Nazwę i daty sezonu wpisuje i zmienia administracja w panelu: owner/manager, `director`, `inspector`.
- Sezony tej samej instytucji nie mogą się nakładać. Wydarzenie musi mieścić się w datach swojego sezonu.
- Zawężenie dat, po którym jakieś wydarzenie wypada poza sezon, zwraca `422` z listą tych wydarzeń.
- Inspektor układa sezon. Publikuje go inspektor, dyrektor artystyczny albo dyrektor.
- Publikacja wysyła powiadomienie do wszystkich pracowników.
- Wydarzenia sezonu w szkicu nie są widoczne w aplikacji.

**Nowe wydarzenia w sezonie.**
- Wydarzenia można dodawać do sezonu w każdym statusie, także po publikacji.
- W opublikowanym sezonie nowe wydarzenie musi być kompletne już przy zapisie (typ, godzina końca, miejsce).
- Od razu jest widoczne w kalendarzu panelu.
- Kierownicy sekcji dostają powiadomienie „trzeba zgłosić skład” przy zapisie wymagań tego wydarzenia, bo wymagania powstają po utworzeniu wydarzenia.
- W grafiku muzyka wydarzenie pojawia się po publikacji składu jego sekcji.

**Skład.** Każda sekcja z wymaganiem ma własny skład. Powstaje w statusie `draft` przy zapisie wymagania sekcji. Statusy:

```
draft → submitted → approved → published
          ↑______________|  (zwrot do poprawy z notatką)
```

- Kierownik sekcji edytuje i zgłasza skład swojej sekcji. Inspektor albo dyrektor zatwierdza i publikuje.
- Muzyk widzi wydarzenie w grafiku, ma dostęp do nut i trafia do kanału składu dopiero, gdy jego sekcja ma status `published` w opublikowanym sezonie.

**Zmiany po publikacji.** Inspektor edytuje wydarzenie w tym samym formularzu, bez ponownej publikacji sezonu. Zmiana daty, godzin, miejsca, adresu albo stroju robi dwie rzeczy naraz.

Aktualizuje kalendarz wszędzie:
- **kalendarz panelu** pokazuje nowe dane od razu;
- **„Mój grafik” w aplikacji** odświeża się po pushu albo przy powrocie do aplikacji. Wydarzenie ma oznaczenie „Zmienione” i poprzednią wartość przy zmienionym polu;
- **subskrypcja ICS** dostaje to samo `UID` i wyższe `SEQUENCE`, więc telefon nadpisuje wpis zamiast tworzyć drugi:
  - Apple odświeża subskrypcję według `REFRESH-INTERVAL`, ustawionego na 1 h;
  - Google odświeża ją co kilka do kilkunastu godzin i nie da się tego przyspieszyć;
  - na pokazie zmianę demonstrujemy w aplikacji.

Wysyła push do opublikowanego składu z opisem zmian, np. „Próba tutti 3.12: start 10:00 → 11:00”.

Zmiana osób w składzie przechodzi ponownie przez zgłoszenie i publikację.

Odwołanie wydarzenia ustawia `status = cancelled` (bez kasowania):
- w grafiku wydarzenie zostaje przekreślone;
- ICS dostaje `STATUS:CANCELLED`;
- skład dostaje push.

**Miejsce.**
- `on_site`: wymagana sala instytucji (`facility_code`). Adres bierze się z karty sali.
- `away`: nazwę miejsca, adres, kod pocztowy, miasto i godzinę wyjazdu wpisuje ręcznie osoba uprawniona do edycji wydarzeń. Wszystkie pola poza kodem pocztowym są wymagane. Kierownik sekcji i muzyk widzą je tylko do odczytu.
- Godzina zakończenia jest wymagana w wydarzeniach sezonu i musi być późniejsza niż start.

**Typy wydarzeń.**

| `event_type` | Nazwa | `role` (pole istniejące) |
|---|---|---|
| `section_rehearsal` | próba sekcyjna | `rehearsal` |
| `tutti_rehearsal` | próba tutti | `rehearsal` |
| `dress_rehearsal` | próba generalna | `rehearsal` |
| `concert` | koncert | `concert` |
| `performance` | spektakl | `concert` |
| `recording` | nagranie | `concert` |
| `education` | koncert edukacyjny (wydarzenia sprzed sezonu) | `education` |

`role` liczy backend z `event_type`. Próby dostają nową wartość `rehearsal`. Pulpit, `/obsada` i `/rozliczenia` filtrują po `role === 'concert'`, więc same pomijają próby, bez zmian w plikach Łukasza.

`series` (tekst, opcjonalnie) przechowuje cykl ze strony filharmonii, np. „Koncert symfoniczny”, „Niedzielny poranek muzyczny”. Służy do filtra i opisu.

**Uprawnienia.**
- Role pochodzą z K1.
- Owner/manager organizacji i rola `director` mają dostęp do wszystkiego.
- Sprawdzanie ról obowiązuje tylko dla wydarzeń z `season_id`. Wydarzenia bez sezonu, czyli innych organizacji i sprzed sezonu, zostają przy dotychczasowym sprawdzaniu członkostwa.

| Działanie | Kto (oprócz owner/manager i `director`) |
|---|---|
| Nazwa i daty sezonu | `inspector` |
| Uzupełnianie kalendarza (import, generator prób, braki, ustawienia sezonu) | `inspector` |
| Wydarzenia sezonu (także adres wyjazdu), dodawanie do opublikowanego sezonu, odwołanie | `inspector` |
| Publikacja sezonu | `inspector`, `artistic_director` |
| Program, wymagania składu | `inspector`, `artistic_director` |
| Wymagania nutowe, nuty | `librarian`, `inspector` |
| Edycja i zgłoszenie składu | `section_leader` swojej sekcji, `inspector` |
| Zatwierdzenie, zwrot, publikacja składu | `inspector` |
| Podgląd sezonu i składów | `artistic_director`, `hr`, `librarian` |
| Moderacja czatu | `inspector` wszędzie, `section_leader` w kanale swojej sekcji i składu, twórca czatu grupowego w swoim czacie |

W seedzie `dyrektor@` jest właścicielem organizacji, a `inspektor@`, `dyrektor.artystyczny@`, `kadry@` i `biblioteka@` mają w panelu rolę `member`. Kierownicy sekcji (`koncertmistrz@`, `kierownik.wiolonczel@`) mają tylko konto w aplikacji, więc zgłaszają składy w aplikacji.

## Narzędzie: uzupełnianie kalendarza sezonu

Administracja instytucji wypełnia swój sezon w jednym kreatorze, zamiast wpisywać kilkadziesiąt wydarzeń i prób ręcznie. Kreator działa wyłącznie na sezonie i salach tej instytucji. Ustawienia (źródło, mapowania, reguły prób, domyślne stroje) zapisuje w `seasons.import_settings`, więc kolejny import i kolejny sezon zaczynają od nich.

Kreator otwiera się z `/kalendarz` przyciskiem „Uzupełnij kalendarz”.

**Krok 1. Źródło.** Do wyboru:
- **Strona instytucji:**
  - adres repertuaru zapisany w ustawieniach sezonu;
  - obsługiwane są tylko strony, dla których istnieje parser w `services/calendar_management/sources/`; w MVP jest jeden, dla Filharmonii Dolnośląskiej;
  - adres spoza listy hostów parsera zwraca `422` z podpowiedzią „użyj Excela”, więc serwer nie pobiera dowolnych adresów;
  - kolejna instytucja to nowy plik parsera z funkcjami `parse(html)` i `fetch(url)`, zwracającymi wiersze w tym samym formacie.
- **Excel:** istniejący import i szablon dostają nowe kolumny: typ, cykl, sala albo wyjazd, adres, kod, miasto, godzina końca, strój, program. To uniwersalna ścieżka dla instytucji bez parsera.
- **Wiele terminów ręcznie:** istniejące okno „Dodaj wiele terminów” z nowymi polami.

**Krok 2. Podgląd i mapowanie.** Nic nie jest jeszcze zapisane. Każdy wiersz ma status:

| Status | Co dalej |
|---|---|
| nowe | zostanie dodane |
| zmienione | pokazuje różnice pole po polu, zostanie zaktualizowane |
| bez zmian | pominięte |
| poza datami sezonu | pominięte, z podpowiedzią zmiany dat sezonu |
| wymaga uzupełnienia | blokuje zapis wiersza do czasu uzupełnienia |
| zniknęło ze źródła | jest w sezonie, a nie ma go już w źródle; do ręcznego odwołania |

„Wymaga uzupełnienia” oznacza nieznaną salę albo wyjazd bez adresu.

Mapowania, zapamiętywane w ustawieniach sezonu:
- **sala ze źródła** → sala instytucji albo wyjazd; adres wyjazdu wpisuje tu osoba uprawniona;
- **cykl ze źródła** → `event_type`, np. „Koncert symfoniczny” → `concert`, „Niedzielny poranek muzyczny” → `education`;
- **cykl** → domyślny strój i długość wydarzenia (godzina końca = start + długość);
- **cykl** → czy wydarzenie angażuje orkiestrę; tylko wtedy powstają próby i wymagania składu.

**Krok 3. Próby.** Reguły dla cyklu, np. dla „Koncert symfoniczny”:

| Próba | Dzień | Godziny |
|---|---|---|
| sekcyjna | D−2 | 10:00–13:00 |
| tutti | D−1 | 10:00–13:00 |
| generalna | D | 10:00–13:00 |

- Podgląd pokazuje wygenerowane próby przy każdym koncercie, z możliwością odznaczenia pojedynczych.
- Próby wiążą się z koncertem (`parent_event_id`), więc przy ponownym imporcie nie dublują się.
- Przesunięcie koncertu w źródle nie przesuwa prób automatycznie, tylko oznacza je w podglądzie jako „do sprawdzenia”.

**Krok 4. Zapis.**
- Zapis tworzy i aktualizuje wydarzenia w jednej transakcji i zwraca podsumowanie: dodane, zaktualizowane, pominięte, do sprawdzenia.
- Ponowny import rozpoznaje wydarzenia po `external_source` + `external_id` (unikalne w obrębie instytucji).
- Program ze źródła zapisuje się w `event_program_items`, a wykonawcy w opisie wydarzenia.
- W opublikowanym sezonie aktualizacja przechodzi tę samą ścieżkę co ręczna edycja: `event_changes`, `revision`, push do składu.
- Import nigdy sam nie odwołuje ani nie usuwa wydarzeń.

**Braki.** Zakładka kreatora i lista przy „Publikuj sezon” pokazują wydarzenia sezonu bez godziny końca, stroju, sali lub adresu wyjazdu oraz koncerty z orkiestrą bez wymagań składu. Pozwalają uzupełnić je zbiorczo: zaznaczenie wielu wydarzeń, wspólne pole, zapis.

## Model danych i migracje

Numeracja odpowiada kolejności powstawania. Każda migracja łańcuchuje się na poprzedniej, a `20261117_m1` na `20261117_l1`.

| Migracja | PR | Tabele / kolumny | MVP |
|---|---|---|---|
| `20261117_m1` | 1 | `seasons` (`organization_id`, `name`, `starts_on`, `ends_on`, `status`, `published_at`, `published_by_staff_id`, `import_settings` JSON); w `events`: `season_id`, `event_type`, `series`, `status`, `external_source`, `external_id` (unikalne `organization_id`+`external_source`+`external_id`), `parent_event_id` (próba → koncert), `place_kind`, `venue_name`, `address`, `postal_code`, `city`, `end_time`, `dress_code`, `revision`, `updated_at`; `event_changes` (`event_id`, `changed_at`, `changed_by_staff_id`, `fields`: pole → stara i nowa wartość) | 08–10, 28 |
| `20261117_m2` | 4 | `event_program_items` (`event_id`, `position`, `composer`, `title`, `duration_min`, `notes`); `event_section_requirements` (`event_id`, `section_id`, `required_count`, `notes`, unikalne `event_id`+`section_id`) | 13–14 |
| `20261117_m3` | 7 | `lineup_sections` (`event_id`, `section_id`, `status`, `note`, `submitted_by_staff_id`, `submitted_at`, `approved_by_staff_id`, `approved_at`, `published_at`); `lineup_members` (`lineup_section_id`, `staff_id`, `seat`) | 16–18 |
| `20261117_m4` | 10 | `event_sheet_requirements` (`program_item_id`, `section_id`, `parts_count`, `notes`, `status: missing / ready`); w `production_materials`: `section_id`, `program_item_id` | 15, 25 |
| `20261117_m5` | 14 | `chat_channels` (`organization_id`, `kind: section / event / group`, `section_id`, `event_id`, `name`, `created_by_staff_id`, `archived_at`); `chat_group_members` (`channel_id`, `staff_id`); `chat_read_state` (`channel_id`, `staff_id`, `last_read_message_id`, `muted`, `last_pushed_at`); `chat_messages` (`channel_id`, `author_staff_id`, `body`, `created_at`, `hidden_at`, `hidden_by_staff_id`) | 32–35 |
| `20261117_m6` | 16 | `schedule_feed_tokens` (`staff_id`, `token_hash`, `created_at`, `revoked_at`) | 12 |

`revision` rośnie przy każdej zmianie po publikacji i jest `SEQUENCE` w ICS.

`event_changes` służy tylko oznaczeniu „Zmienione” w kalendarzu i grafiku. Historia zmian Łukasza (MVP-36) zapisuje zmiany osobno.

Gdzie leży kod modeli:
- `Season` i nowe kolumny w `models/event.py`;
- program i wymagania w `models/programs.py`;
- składy i token ICS w `models/lineups.py`;
- czat w `models/chat.py`.

Zgodność wstecz:
- Migracja ustawia `event_type = concert` dla `role = concert` i `education` dla `role = education`.
- Wydarzenia bez `season_id` działają jak dotąd. Nowe walidacje i role obowiązują tylko w sezonie.
- `events.program` (tekst) zostaje jako skrót do czasu wypełnienia `event_program_items`.

## API

### Kalendarz i sezon (`services/calendar_management/`)

**Sezony.**
- `GET /admin/seasons?organization_id=`, `POST /admin/seasons`, `PATCH /admin/seasons/{id}`. Walidacja dat: koniec po początku, brak nakładania z innym sezonem instytucji, wszystkie wydarzenia w nowym zakresie.
- `POST /admin/seasons/{id}/publish`:
  - tylko dla szkicu;
  - wymaga kompletnych wydarzeń (typ, godzina końca, miejsce); przy brakach zwraca `422` z ich listą;
  - po publikacji `notify({"all": True})` z linkiem do grafiku.

**Wydarzenia.**
- Istniejące `POST /admin/add-event`, `PUT /admin/events/{id}` i `GET /admin/events` dostają nowe pola i walidację miejsca. `GET /admin/events` dostaje filtr `season_id`.
- Przy `season_id` sprawdzane są role z tabeli uprawnień. Pozostali dostają `403`.
- `PUT /admin/events/{id}` w opublikowanym sezonie robi wszystko w jednej transakcji:
  1. porównuje pola przed i po zapisie;
  2. zapisuje nowe wartości w `events`, więc panel, grafik i ICS czytają już nowe dane;
  3. dopisuje `event_changes` i podbija `revision`;
  4. wysyła `notify` do opublikowanego składu z listą zmian (MVP-28).
- `POST /admin/events/{id}/cancel` zastępuje `DELETE` w opublikowanym sezonie: `status = cancelled`, wpis w `event_changes`, podbicie `revision`, push.
- Szablony wydarzeń dostają nowe pola dopiero po demo. Import Excel dostaje je w narzędziu uzupełniania kalendarza.

**Uzupełnianie kalendarza** (`services/calendar_management/season_fill.py`, parsery w `sources/`):
- `GET` / `PUT /admin/seasons/{id}/import-settings`: źródło, mapowania sal i cykli, reguły prób, domyślne stroje i długości.
- `POST /admin/seasons/{id}/import/preview`: `{"source": "website"}` albo plik Excel albo wiersze ręczne. Zwraca wiersze ze statusem, różnicami i wygenerowanymi próbami. Nic nie zapisuje.
- `POST /admin/seasons/{id}/import/apply`: te same dane, wybrane wiersze i odznaczone próby. Zapisuje w jednej transakcji i zwraca podsumowanie.
- `GET /admin/seasons/{id}/gaps`: wydarzenia z brakami.
- `PATCH /admin/seasons/{id}/events`: zbiorcze ustawienie pól na wybranych wydarzeniach, przez tę samą walidację i ścieżkę zmian co `PUT /admin/events/{id}`.
- Pobieranie strony: tylko `https`, tylko hosty parsera, limit 5 MB i 30 s.

### Program i wymagania (`services/programs/`)

- `GET` / `PUT /admin/events/{id}/program`: lista utworów w kolejności.
- `GET` / `PUT /admin/events/{id}/requirements`: liczba osób na sekcję.
  - Zapis tworzy brakujące składy `draft`.
  - W opublikowanym sezonie powiadamia kierowników nowych sekcji.
- `GET` / `PUT /admin/events/{id}/sheet-requirements`: partie na utwór i sekcję. Bibliotekarz oznacza `ready`.
- `seed_events_and_lineups(db, org)`: idempotentna. Tworzy sale i sezon „2026/2027” z ustawieniami uzupełniania, a potem wywołuje `import/apply` z migawką `sources/data/filharmonia_dolnoslaska.json`.
  - W PR 5 tworzy wydarzenia z próbami, program i wymagania.
  - W PR 11 dokłada składy i nuty.

### Składy (`services/lineups/`)

Panel:
- `GET /admin/lineups/events/{id}`: wszystkie sekcje z wymaganiem, statusem, osobami i flagą nieobecności z K2;
- `PUT /admin/lineups/events/{id}/sections/{section_id}`: lista `staff_id` (tylko `draft`);
- `POST .../submit`, `POST .../approve`, `POST .../return` z notatką, `POST .../publish`;
- `GET /admin/lineups/seasons/{id}/overview`: macierz wydarzenia × sekcje ze statusami.

Aplikacja:
- `GET /users/lineups/mine`: wydarzenia, w których kierownik musi zgłosić skład swojej sekcji;
- `GET` / `PUT /users/lineups/events/{id}/sections/{section_id}` i `POST .../submit`.

Powiadomienia (przez `staff_ids`, bez czekania na `event_id` w K4):

| Zdarzenie | Odbiorcy | Link |
|---|---|---|
| zgłoszenie składu | inspektorzy | — |
| zwrot do poprawy | kierownik sekcji | `groupadmin://lineups/{event_id}` |
| publikacja składu | skład | `groupadmin://schedule/{event_id}` |

Nieobecny muzyk w składzie nie blokuje zgłoszenia ani publikacji. Panel pokazuje ostrzeżenie, a brak liczy tabela obsady Łukasza. Przedział nieobecności dla K2 to start i koniec wydarzenia w strefie `Europe/Warsaw`.

### Kontrakt K3 (`services/lineups/api.py`)

Zaślepka do 23.11, całość do 30.11:

- `events_in_range(db, org_id, start, end) -> list[EventSummary]`. Proponowane rozszerzenie (do uzgodnienia z Łukaszem przed pierwszym użyciem): `EventSummary = {id, title, event_type, status, starts_at, ends_at, place_kind, venue, address, city, season_id}`. Czasy są w `Europe/Warsaw`.
- `event_lineup(db, event_id) -> dict[section_id, LineupSection]`, gdzie `LineupSection = {status, required, staff_ids}`.
- `published_staff_ids(db, event_id) -> list[int]`, żeby Łukasz podpiął `{"event_id": n}` w `notify` jedną linią.

### Nuty (`services/workforce/materials.py`)

- Upload w panelu przyjmuje `section_id` (sekcja z K1) i opcjonalnie `program_item_id`. Tekstowe `target_section` zostaje dla obsady freelance.
- Widoczność dla pracownika etatowego: materiał wydarzenia jest widoczny, gdy `current_staff` jest w opublikowanym składzie tej sekcji (albo materiał nie ma sekcji). Ścieżka przez `Engagement` zostaje bez zmian dla freelancerów.
- MVP-26: test, że muzyk spoza składu albo z innej sekcji dostaje `404` na liście i przy pobraniu pliku.

### Grafik i ICS (`services/lineups/`)

**`GET /users/schedule?from=&to=`** zwraca wydarzenia opublikowanego sezonu, w których `current_staff` jest w opublikowanym składzie:
- typ, cykl, status, start, koniec;
- miejsce, adres, godzinę wyjazdu, strój;
- `revision` i `last_change` (ostatni wpis z `event_changes`: kiedy i które pola, ze starą wartością).

**`GET /users/schedule/{event_id}`** zwraca to samo plus program, nuty mojej sekcji i pełną listę zmian po publikacji.

**`POST /users/schedule/feed-token`** tworzy albo wymienia token i zwraca adres `webcal://`.

**`GET /calendar/{token}.ics`** działa bez logowania, tylko do odczytu, w nowym publicznym routerze:
- każde wydarzenie ma stałe `UID`, `SEQUENCE = revision` i `LAST-MODIFIED = updated_at`;
- czasy z `TZID=Europe/Warsaw` i blokiem `VTIMEZONE`; obecny eksport angaży wysyła czas bez strefy;
- `REFRESH-INTERVAL;VALUE=DURATION:PT1H` i `X-PUBLISHED-TTL:PT1H`;
- w opisie: strój, adres, godzina wyjazdu;
- wydarzenia odwołane mają `STATUS:CANCELLED`.

Istniejący `/users/workforce/calendar.ics` (angaże) zostaje bez zmian.

### Czat (`services/chat/`)

**Członkostwo bez synchronizacji.** Kanały automatyczne (MVP-32) nie przechowują listy członków. Członkostwo liczy jedna funkcja `channel_member_ids(db, channel)` przy każdym odczycie:

| Kanał | Członkowie | Moderatorzy |
|---|---|---|
| sekcji | obecni pracownicy z `StaffMember.section_id` tej sekcji | kierownicy sekcji, inspektorzy, dyrektor |
| składu | osoby z opublikowanych składów wydarzenia | kierownicy tych sekcji, inspektorzy, dyrektor |
| grupowy (MVP-33) | wiersze `chat_group_members` | twórca, inspektorzy, dyrektor |

Skutki:
- Przeniesienie muzyka w kartotece do innej sekcji od razu daje dostęp do kanału nowej sekcji z historią i zabiera stary.
- Zdjęcie ze składu zabiera kanał składu.
- Łukasz nie musi wywoływać niczego przy zmianie kartoteki.
- `chat_read_state` powstaje leniwie przy pierwszym odczycie i trzyma tylko stan czytania, wyciszenie i czas ostatniego pusha.

**Kanały.**
- Kanał sekcji powstaje przy pierwszym odczycie listy kanałów albo w seedzie.
- Kanał składu powstaje przy pierwszej publikacji składu wydarzenia i jest archiwizowany 7 dni po wydarzeniu.

**Endpointy.**
- `GET /users/chat/channels`: kanały z liczbą nieprzeczytanych.
- `POST /users/chat/channels`: nowy czat grupowy z wybranymi `staff_ids`.
- `GET /users/chat/channels/{id}/messages?after_id=`: odpytywanie co 5 s.
- `POST /users/chat/channels/{id}/messages`.
- `POST /users/chat/channels/{id}/read`.
- `PATCH /users/chat/channels/{id}` z `{"muted": bool}`.
- `POST /users/chat/messages/{id}/hide`: moderacja (MVP-35). Ukryta wiadomość zostaje w bazie z autorem i moderatorem, w aplikacji jest widoczna jako „Wiadomość ukryta przez moderatora”.

**Push z czatu (MVP-34).** Opcjonalnie wyłączony albo z debounce:
- `CHAT_PUSH_MODE=off | debounce`, domyślnie `debounce`. Przy `off` czat nie wysyła pushy wcale.
- Okres debounce to `CHAT_PUSH_DEBOUNCE_SECONDS`, domyślnie 120.
- Członek dostaje push, jeśli ma nieprzeczytane wiadomości, nie wyciszył kanału i od jego `last_pushed_at` minął okres debounce. Treść: „Wiolonczele: 3 nowe wiadomości”.
- Autor nie dostaje pusha o własnej wiadomości.
- Powiadomienia mają `kind = "chat_message"` i link `groupadmin://chat/{channel_id}`. Centrum powiadomień ma je pomijać.

## Linki w powiadomieniach

`notify` przyjmuje `link` od wywołującego, a worker wysyła go w `data.link`. Format linków ustalamy z Łukaszem:

| Link | Ekran |
|---|---|
| `groupadmin://schedule/{event_id}` | szczegóły wydarzenia w Grafiku |
| `groupadmin://lineups/{event_id}` | skład do zgłoszenia lub poprawy |
| `groupadmin://chat/{channel_id}` | wątek czatu |

Push o zmianie wydarzenia ma `kind = "event_changed"` albo `"event_cancelled"`. Aplikacja na pierwszym planie odświeża wtedy grafik bez otwierania ekranu.

## Panel organizacji (`admin/frontend`)

| Miejsce | Zmiany |
|---|---|
| `kalendarz/page.tsx` | wybór sezonu, nazwa i daty sezonu do edycji przez administrację, status, „Publikuj sezon” z listą braków, „Dodaj wydarzenie” także w opublikowanym sezonie, filtr cyklu, kolor po `event_type`, oznaczenie odwołanych i zmienionych |
| `components/calendar/EventModal.tsx` | typ, cykl, na miejscu / wyjazd (sala albo ręcznie wpisane nazwa, adres, kod, miasto, godzina wyjazdu), godzina końca, strój; dla ról bez prawa edycji tylko podgląd; w opublikowanym sezonie przed zapisem podsumowanie „Te zmiany dostanie skład: …” |
| nowy `components/calendar/SeasonFillWizard.tsx` | kreator „Uzupełnij kalendarz”: źródło, podgląd z różnicami i mapowaniem, próby, zapis, zakładka Braki ze zbiorczą edycją; korzysta z `ImportEventsModal` i `BulkEventsModal` |
| `components/calendar/ImportEventsModal.tsx`, `BulkEventsModal.tsx` | nowe kolumny i pola sezonu |
| `components/calendar/` nowa karta wydarzenia | zakładki Szczegóły, Program, Wymagania składu, Wymagania nutowe, Składy (podgląd statusów), Historia zmian |
| nowy `sklady/page.tsx` | macierz sezonu (wydarzenia × sekcje), edytor składu sekcji z listą z `section_members` i flagą nieobecności, przyciski według roli |
| `obsada/MaterialsPanel.tsx` | wybór sekcji z K1 i utworu z programu zamiast wolnego tekstu |
| `types/calendar.ts`, nowe `types/lineups.ts` | typy nowych pól i odpowiedzi |

## Aplikacja (`mobile/lib`)

Nawigacja zależy od `GET /users/institution/me`. Odpowiedź `404` oznacza konto bez kartoteki, czyli freelancera.

**Pracownik instytucji**:

| Zakładka | Kto |
|---|---|
| Grafik | wszyscy |
| Składy | `section_leader`, `inspector`, `director` |
| Czat | wszyscy |
| Nieobecności | wszyscy (ekran Łukasza) |
| Więcej | wszyscy |

Więcej zawiera Kontakty, Profil i Ustawienia. Jeśli pracownik ma też angaże freelance, są tam dodatkowo Angaże i Dostępność.

**Freelancer bez kartoteki** zachowuje obecne zakładki Dziś, Angaże, Dostępność i Profil.

| Plik / katalog | Zawartość |
|---|---|
| `main.dart` | `FirebaseMessaging.onMessage` (odświeżenie grafiku i czatu na pierwszym planie), `onMessageOpenedApp` i `getInitialMessage` (otwarcie ekranu z `data.link`); dziś aplikacja tylko rejestruje token |
| `core/services/deep_links.dart` | obsługa `groupadmin://schedule`, `lineups`, `chat` obok istniejącego `invite` |
| `features/dashboard/screens/dashboard_screen.dart` | wybór zestawu zakładek |
| nowe `core/services/institution_service.dart` | `GET /users/institution/me`, role, cache, `404` → freelancer |
| nowe `features/schedule/` | lista dzień / tydzień, szczegóły wydarzenia (miejsce z adresem i mapą, wyjazd, strój, program, nuty), „Dodaj do kalendarza”; odświeżenie po pushu i przy powrocie do aplikacji; „Zmienione” z poprzednią wartością, odwołane przekreślone |
| nowe `features/lineups/` | lista wydarzeń do obsadzenia, wybór osób z sekcji z oznaczeniem nieobecnych, zgłoszenie, status i notatka zwrotu |
| nowe `features/chat/` | lista kanałów z nieprzeczytanymi, wątek z odpytywaniem, nowy czat grupowy, wyciszenie kanału, ukrywanie wiadomości dla moderatorów |
| nowe `features/contacts/` | wyszukiwarka po nazwisku i sekcji, telefon i e-mail z akcją połączenia |
| `features/sheet_music/` | źródło listy nut z grafiku dla pracownika etatowego |
| `features/workforce/screens/today_screen.dart` | najbliższa pozycja z grafiku dla pracownika |

## Pliki wspólne

Zmiany po jednej linii, z ponownym przeczytaniem pliku tuż przed edycją:

| Plik | Linie |
|---|---|
| `admin/backend/main.py` | `include_router`: programy, składy (panel i aplikacja), czat, publiczny kalendarz ICS |
| `admin/backend/models/__init__.py` | importy `programs`, `lineups`, `chat` |
| `admin/frontend/src/utils/api.ts` | metody `seasons`, `programs`, `lineups` na końcu swojej sekcji |
| `admin/frontend/src/app/(dashboard)/layout.tsx` | pozycja menu „Składy” |

## Kolejność prac i PR

Gałąź etapu 1: `mikolaj/etap-1`. Na każdy kolejny etap zakładam nową gałąź od świeżego `main`. Zaślepki kontraktów idą osobnymi małymi PR.

### Etap 1: wt 17.11 – pn 23.11

| Termin | PR | Zawartość |
|---|---|---|
| śr 18.11 | 1. Sezon i pola wydarzenia | `m1`, `Season` z walidacją dat, nowe pola, `event_type` → `role`, walidacja miejsca, role tylko dla wydarzeń sezonu, publikacja sezonu z powiadomieniem, testy |
| czw 19.11 – pt 20.11 | 2. Szkielet aplikacji (termin dla Łukasza: pt 20.11) | `InstitutionService`, dwa zestawy zakładek, puste ekrany Grafik / Składy / Czat / Nieobecności / Więcej, obsługa pushy na pierwszym planie i linków z powiadomień |
| pt 20.11 – sob 21.11 | 3. Panel kalendarza | sezon z datami, publikacja, „Dodaj wydarzenie” w opublikowanym sezonie, formularz wydarzenia, cykl, kolory |
| sob 21.11 – nd 22.11 | 4. Program i wymagania | `m2`, `services/programs/`, karta wydarzenia z zakładkami |
| nd 22.11 – pn 23.11 | 5. Uzupełnianie kalendarza: API i seed | `season_fill.py`: ustawienia sezonu, podgląd i zapis, parser Filharmonii Dolnośląskiej, nowe kolumny Excela, generator prób, braki; `seed_events_and_lineups` przez `import/apply` z migawki |
| pn 23.11 | 6. Zaślepka K3 | `services/lineups/api.py` z docelowymi sygnaturami, osobny PR do `main` |

Punkt kontrolny pn 23.11, na danych z repertuaru wgranych seedem przez usługę importu:
- „Hollywood Concerto” (13.11) ma typ, salę, strój, program i wymagania dla każdej sekcji;
- „Pamiętasz, była jesień” (19.11) jest wydarzeniem wyjazdowym z adresem i godziną wyjazdu.

### Etap 2: wt 24.11 – pn 30.11

| Termin | PR | Zawartość |
|---|---|---|
| wt 24.11 – czw 26.11 | 7. Składy w API i zmiany po publikacji | `m3`, statusy, uprawnienia, składy `draft` przy zapisie wymagań, powiadomienia, K2 w edytorze, pełne K3; porównanie pól i push przy zmianie wydarzenia (MVP-28) |
| czw 26.11 – pt 27.11 | 8. Składy w panelu | `/sklady`, macierz sezonu, edytor sekcji |
| sob 28.11 | 9. Składy w aplikacji | zakładka Składy dla kierownika |
| nd 29.11 | 10. Nuty dla składu | `m4`, wymagania nutowe, widoczność po składzie, test MVP-26 |
| pn 30.11 | 11. Seed i kontakty | składy w różnych statusach i nuty w `seed_events_and_lineups`; zakładka Kontakty (MVP-07) |

Punkt kontrolny pn 30.11:
- kierownik zgłasza skład w aplikacji i widzi nieobecnych;
- inspektor zatwierdza i publikuje w panelu;
- muzyk ze składu otwiera nuty;
- zmiana godziny próby wysyła push do składu.

### Etap 3: wt 1.12 – pn 7.12

| Termin | PR | Zawartość |
|---|---|---|
| wt 1.12 | 12. Uzupełnianie kalendarza w panelu | kreator `SeasonFillWizard` (źródło, podgląd z różnicami i mapowaniem, próby, zapis), zakładka Braki ze zbiorczą edycją, nowe pola w `ImportEventsModal` i `BulkEventsModal` |
| śr 2.12 – czw 3.12 | 13. Mój grafik | `GET /users/schedule`, szczegóły z „Zmienione”, zakładka Grafik, odświeżenie po pushu, ekran Dziś |
| czw 3.12 – sob 5.12 | 14. Czat | `m5`, członkostwo liczone, kanały automatyczne, czat grupowy, wiadomości z odpytywaniem, push z debounce, wyciszenie |
| nd 6.12 – pn 7.12 | bufor | poprawki z testów na telefonach z INF-2 |

Punkt kontrolny pn 7.12:
- inspektor w kreatorze pobiera repertuar ze strony, a ponowny import pokazuje tylko różnice i nie dubluje wydarzeń ani prób;
- muzyk widzi swój grafik, a zmiana z panelu pojawia się w nim po pushu;
- muzycy piszą w kanale sekcji i składu;
- powiadomienie przychodzi na drugi telefon najwyżej raz na 2 minuty na kanał.

### Etap 4: wt 8.12 – pt 11.12

| Termin | PR | Zawartość |
|---|---|---|
| wt 8.12 | 15. Odwołanie wydarzenia | `POST /admin/events/{id}/cancel`, przekreślenie w grafiku i panelu, push |
| wt 8.12 – śr 9.12 | 16. ICS | `m6`, token, `.ics` ze strefą, `SEQUENCE` i `STATUS:CANCELLED`, przycisk w Grafiku |
| śr 9.12 | 17. Moderacja | ukrywanie wiadomości według tabeli moderatorów |
| czw 10.12 – pt 11.12 | próba generalna | scenariusz z Opisu MVP na danych demo |

## Testy

Uruchomienie: `cd admin/backend && TEST_DB_PATH=/tmp/ga-test-mikolaj.db pytest -q`.

**`tests/test_seasons.py`**
- **Daty sezonu:** koniec po początku; nakładanie sezonów tej samej instytucji → `422`, a sezon innej instytucji w tych samych datach przechodzi; zawężenie dat z wydarzeniem poza zakresem → `422`; wydarzenie poza datami sezonu → `422`.
- **Walidacja miejsca:** wyjazd bez adresu, miasta albo godziny wyjazdu → `422`; na miejscu bez sali → `422`; koniec przed startem → `422`.
- **Uprawnienia:**
  - kierownik sekcji, `hr` i `librarian` nie zmienią wydarzenia ani adresu wyjazdu (`403`);
  - publikacja przez `inspector`, `artistic_director` i `director` działa;
  - publikacja przez `hr` i `librarian` → `403`;
  - wydarzenie innej organizacji bez sezonu edytuje zwykły członek organizacji, jak dotąd.
- **Typy:** próby dostają `role = rehearsal` i nie wracają z filtrem `role = concert`.
- **Publikacja:** z brakami → `422`; powiadomienie do wszystkich pracowników.

**`tests/test_season_fill.py`**
- **Parser:** na zapisanym HTML strony zwraca 41 wydarzeń z unikalnym `external_id`, program i wykonawców (bez sieci).
- **Podgląd:** nic nie zapisuje; statusy nowe, zmienione, bez zmian, poza datami sezonu, wymaga uzupełnienia, zniknęło ze źródła.
- **Zapis:**
  - ponowny import tej samej migawki nie tworzy duplikatów wydarzeń ani prób;
  - zmiana godziny w źródle aktualizuje wydarzenie, a w opublikowanym sezonie dopisuje `event_changes` i wysyła push;
  - import nigdy nie odwołuje wydarzeń.
- **Ustawienia:** mapowanie nieznanej sali na wyjazd wymaga adresu; reguły prób i stroje z ustawień sezonu.
- **Bezpieczeństwo:** adres spoza hostów parsera → `422` bez pobierania; zbiorcza edycja braków przechodzi walidację miejsca.
- **Izolacja:**
  - druga instytucja nie widzi sezonu, ustawień ani podglądu pierwszej;
  - ten sam `external_id` w dwóch instytucjach nie koliduje;
  - mapowanie na salę innej instytucji → `422`.

**`tests/test_programs.py`**
- program, wymagania sekcji, wymagania nutowe;
- uprawnienia `artistic_director` i `librarian`;
- zapis wymagań tworzy składy `draft` i powiadamia kierowników w opublikowanym sezonie;
- seed jest idempotentny.

**`tests/test_lineups.py`**
- przejścia statusów; kierownik tylko swojej sekcji; nieobecny w składzie; powiadomienia przy zgłoszeniu i publikacji; K3;
- grafik tylko z opublikowanego sezonu i składu;
- ICS z tokenem i po jego wymianie;
- po zmianie godziny lub adresu: nowe dane w grafiku i ICS (to samo `UID`, wyższe `SEQUENCE`), wpis w `event_changes` i push do składu;
- odwołanie (`STATUS:CANCELLED`);
- widoczność nut (MVP-26).

**`tests/test_chat.py`**
- **Członkostwo:**
  - przeniesienie do innej sekcji zmienia dostęp do kanałów bez żadnej synchronizacji;
  - kanał składu po publikacji i po zdjęciu ze składu;
  - brak dostępu spoza kanału.
- **Push:**
  - debounce: druga wiadomość w ciągu 120 s nie wysyła pusha;
  - `CHAT_PUSH_MODE=off` i wyciszenie kanału;
  - autor bez pusha.
- **Moderacja i izolacja:** ukrywanie tylko przez moderatora; izolacja dwóch instytucji.

Panel: `npm run lint` i `npm run build` w `admin/frontend`. Aplikacja: `flutter analyze` i ręczny przebieg na dwóch telefonach z kontami demo `kierownik.wiolonczel@` i `muzyk@`.

## Zależności od Łukasza

| Od Łukasza | Stan | Do czego |
|---|---|---|
| K1: sekcje, kartoteka, role, `current_staff` | gotowe 17.11 | wszystko |
| K2: `absent_staff_ids` | zaślepka gotowa, całość śr 26.11 | edytor składu |
| K4: `notify` | gotowe; `event_id` podpina Łukasz po K3 | powiadomienia; do tego czasu używam `staff_ids` |
| Seed demo filharmonii | gotowe 17.11 | wywołanie `seed_events_and_lineups` potrzebne już do 23.11, nie od etapu 2 |
| INF-2: wersje testowe aplikacji | etap 3 | testy na telefonach |
| Ekran Nieobecności | etap 2 | puste miejsce w nawigacji z PR 2 |

## Do uzgodnienia z Łukaszem

- Rozszerzenie `EventSummary` w K3 (koniec, miejsce, adres, miasto, sezon, strefa `Europe/Warsaw`) i nowa funkcja `published_staff_ids`.
- Format linków w powiadomieniach (`groupadmin://schedule|lineups|chat/{id}`).
- Pomijanie `kind = "chat_message"` w centrum powiadomień (`notifications_screen.dart`).
- Wywołanie `seed_events_and_lineups` w jego seedzie przed punktem kontrolnym 23.11.
- Nazwa funkcji zapisu historii (MVP-36). Wywołuję ją w `PUT /admin/events/{id}` i `POST /admin/events/{id}/cancel`, bo historia zapisuje zmiany niezależnie od `event_changes`.
