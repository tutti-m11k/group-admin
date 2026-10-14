# Roadmapa 2026-10: onboarding organizacji, umowy, muzycy bez organizacji, nuty

Dokument koordynacyjny dla czterech równoległych sesji (Backoffice, Admin, Mobile, Landing).
Koordynator: sesja `group-admin-c8`. Zmiany w tym pliku wprowadza tylko koordynator.

Docelowy lejek:

```
Landing: rejestracja org (trial) → Backoffice: lead/trial widoczny → umowa B2B z szablonu
→ mail z linkiem → akceptacja online (forma dokumentowa) → generator kalendarza płatności
→ org aktywna → zaprasza muzyków → muzyk (konto bez org) akceptuje → angaże, umowy, nuty
```

Decyzje właściciela produktu (2026-10-14):

- landing jako osobna aplikacja `landing/`;
- umowy B2B: forma dokumentowa (akceptacja z audytem: hash, IP, czas, user-agent); e-podpis później, po konsultacji prawnej;
- organizacja z landingu startuje od razu w statusie `TRIAL` (bez ręcznej akceptacji);
- repozytorium git: od 2026-10-14 `git@github.com:fullstag/group-admin.git` (prywatne), gałąź `main`.

## Zasady pracy

0. **Git**: sesje NIE robią commitów, pushy, zmian gałęzi ani `git stash/reset/checkout`. Commity robi koordynator po weryfikacji raportu. `git status` i `git diff` są dozwolone i zalecane przed raportem. Nowe pliki generowane/lokalne dopisz do `.gitignore` i zgłoś w raporcie.

1. **Edytuj tylko pliki ze swojej strefy własności** (tabela niżej). Plik wspólny edytuj minimalnie, tuż przed edycją przeczytaj go ponownie, nie przeformatowuj, nie przenoś kodu innych.
2. **Nowe modele w nowych plikach** `admin/backend/models/<feature>.py` (+ jedna linia importu w `models/__init__.py`). Nie dopisuj nowych klas do `models/workforce.py`.
3. **Nowe routery w nowych katalogach** `admin/backend/services/<feature>/` (+ jedna linia `include_router` w `main.py`).
4. **Migracje Alembic**: od 2026-10-14 gałęzie etapów 1–2 są scalone w `20261014_merge01` (sprawdzone na kopii bazy demo w PostgreSQL). **Nowe migracje mają `down_revision = "20261014_merge01"`** i prefiks sesji z kolejnym numerem. Zasada historyczna dla etapów 1–2: każda sesja tworzyła migracje z przydzielonym prefiksem `revision`, a pierwsza z nich ma `down_revision = "20261002_03"`. Kolejne migracje tej samej sesji łańcuchują się na jej własnej poprzedniej. Kilka headów jest zamierzone, merge zrobi koordynator. Lokalnie używaj `alembic upgrade heads`.
   - Backoffice: `20261014_bo<N>`, Admin: `20261014_ad<N>`, Mobile: `20261014_mo<N>`, Landing: `20261014_la<N>`.
5. **Testy backendu zawsze z własną bazą**: `cd admin/backend && TEST_DB_PATH=/tmp/ga-test-<sesja>.db pytest -q` (sesje: `bo`, `ad`, `mo`, `la`). Bez tego testy innych sesji kasują Ci bazę.
6. **Docker**: nie przebudowuj i nie restartuj kontenerów `group_admin` (3100/8100). Nie dotykaj kontenerów shop (3000/8000). Do ręcznych testów odpalaj własne procesy na własnych portach: backend `uvicorn` na 81xx, frontend `next dev` na portach z tabeli.
7. Po zakończeniu zadania wyślij koordynatorowi (`group-admin-c8`) raport: zmienione/nowe pliki, migracje, endpointy, wynik testów (komenda + liczba passed/failed), znane braki.

| Sesja | Strefa własności (backend) | Strefa własności (frontend) | Port dev |
|---|---|---|---|
| Backoffice | `services/platform/`, `services/billing/`, nowe `services/document_templates/`, `models/document_templates.py` | `backoffice/` | 4101 |
| Admin | `services/workforce/` (zaproszenia, materiały), nowe `models/invitations.py` | `admin/frontend/` | 3101 |
| Mobile | `services/user_auth/`, `models/user.py` | `mobile/` | — |
| Landing | nowe `services/public_signup/`, kolumny trial w `Organization` (tylko przez migrację `la`) | nowe `landing/` | 3200 |

## Kontrakty API między sesjami

### A. Zaproszenia do organizacji (właściciel: Admin, konsument: Mobile)

Model `OrganizationInvitation` (`organization_invitations`): `id`, `organization_id`, `email` (nullable), `user_id` (nullable, gdy zapraszamy istniejący profil), `token` (unikalny, losowy, w bazie hash), `role` (domyślnie `member`), `status` `pending|accepted|declined|revoked|expired`, `message`, `invited_by_admin_id`, `expires_at` (domyślnie +14 dni), `created_at`, `responded_at`.

Admin (`/admin/workforce`, wymaga roli owner/manager w organizacji):

- `POST /admin/workforce/organizations/{org_id}/invitations` body `{email?, performer_user_id?, role?, message?}` → `InvitationOut`; wysyła mail z linkiem `groupadmin://invite/{token}` + fallback https;
- `GET /admin/workforce/organizations/{org_id}/invitations?status=` → `InvitationOut[]`;
- `POST /admin/workforce/organizations/{org_id}/invitations/{id}/revoke`.

Wykonawca (`/users/workforce`, token użytkownika):

- `GET /users/workforce/invitations` → zaproszenia `pending` dopasowane po `user_id` **lub** e-mailu konta;
- `POST /users/workforce/invitations/{id}/accept` → tworzy `OrganizationMember(user_id, role)`; `.../decline`;
- `POST /users/workforce/invitations/redeem` body `{token}` → przypina zaproszenie do konta i zwraca `InvitationOut` (akceptacja osobnym wywołaniem).

`InvitationOut`: `{id, organization: {id, name, city}, role, status, message, expires_at, created_at}`.

### B. Rejestracja muzyka bez organizacji (właściciel: Mobile)

- `User.facility_code` staje się nullable (migracja `20261014_mo1`); istniejące konta bez zmian;
- `POST /users/registration-code` i `POST /users/register`: `facility_code` opcjonalne. Jeśli podane, zachowanie jak dotąd (zgodność wsteczna), a jeśli nie, konto wykonawcy bez placówki;
- logowanie bez kodu placówki; kod pozostaje opcjonalnym polem „mam kod organizacji”;
- przegląd miejsc, które zakładają `facility_code` (`get_current_user`, user_portal, seedy), tak aby `None` niczego nie wywracało.

### C. Rejestracja organizacji z landingu (właściciel: Landing)

- `POST /public/organization-signup` body `{organization_name, contact_name, email, phone?, city?, password, accepted_terms_version, website?(honeypot)}`; rate limit + honeypot;
- tworzy `Organization(status="TRIAL", trial_ends_at=now+14d, signup_source="landing")`, konto `Admin` i `OrganizationMember(role="owner")`; wysyła mail powitalny z linkiem do panelu;
- migracja `20261014_la1`: `organizations.trial_ends_at`, `organizations.signup_source`;
- błędy: 409 przy zajętym e-mailu, 422 walidacja. Nie ujawniamy, czy e-mail istnieje, w innych miejscach niż ten formularz.

### D. Szablony i wysyłka umów (właściciel: Backoffice, etap 2; konsumenci: Admin 2a, Landing)

Opis przed implementacją, szczegóły Backoffice potwierdzi raportem:

- `DocumentTemplate`: `scope` `platform|organization`, `organization_id?`, `kind` `b2b_service|performer_engagement`, `name`, `version`, `body_markdown` ze zmiennymi `{{organization.name}}`, `variables_schema` (JSON), `is_active`;
- `IssuedDocument`: snapshot wyrenderowanej treści + `content_hash` SHA-256, `status` `draft|sent|viewed|accepted|rejected|expired`, hash tokenu dostępu, `accepted_at/by_name/by_ip/user_agent`, klucz PDF w prywatnym storage;
- silnik (`services/document_templates/engine.py`) ma API wywoływalne z innych modułów (`render`, `issue`, `accept`, `reject`, `build_pdf`), bo Admin 2a użyje go dla `scope=organization` ze swojego routera;
- zmienne: wartości są escapowane, a nieznana lub pusta wymagana zmienna blokuje wysyłkę (422 z listą brakujących);
- token dostępu: losowy, w bazie tylko hash, ważny 30 dni; link `${LANDING_BASE_URL}/umowa/{token}`.

Publiczne API (konsument: Landing, strona `/umowa/[token]`):

- `GET /public/documents/{token}` → `PublicDocumentOut`; pierwsze wywołanie ustawia `viewed`; 404 nieznany token, 410 wygasły lub unieważniony;
- `POST /public/documents/{token}/accept` body `{full_name, position?, confirm: true}` → `PublicDocumentOut` ze `status="accepted"`; zapisuje czas, IP, user-agent i hash; 409, gdy dokument nie jest już `sent/viewed`;
- `POST /public/documents/{token}/reject` body `{reason?}` → `PublicDocumentOut`;
- `GET /public/documents/{token}/pdf` → PDF (tylko po akceptacji; inaczej 409).

`PublicDocumentOut`: `{title, body_html (HTML zsanityzowany po stronie serwera), content_hash, status, issuer: {name}, recipient: {name, email}, issued_at, expires_at, accepted_at, accepted_by_name, pdf_available}`.

### E. Nuty i PDF (właściciel backendu: Admin, konsument: Mobile)

Istnieją modele `ProductionMaterial` / `MaterialAnnotation` i `GET/POST/DELETE /admin/workforce/materials`.

- wykonawca: `GET /users/workforce/materials?event_id=` → materiały wydarzeń, w których ma **zaakceptowany** angaż, z `is_public_to_cast=true` i `target_section` pustym albo zgodnym z jego pozycją;
- `GET /users/workforce/materials/{id}/file` → PDF `inline`, `ETag`, bez publicznych URL; próba dostępu bez angażu zwraca 404;
- `MaterialOut` wykonawcy: `{id, event_id, title, material_type, target_section, page_count?, updated_at, file_etag}`.

### F. Publiczny podgląd zaproszenia (właściciel: Admin, konsument: Landing `/zaproszenie/[token]`)

- `GET /public/invitations/{token}` → `200 {organization: {name, city}, role, status, message, expires_at}`; `status` może być `pending|accepted|declined|revoked|expired` (strona pokazuje odpowiedni komunikat); 404 dla nieznanego tokenu; rate limit per IP; bez e-maila i danych zapraszanego;
- strona `/zaproszenie/[token]`: nazwa organizacji, wiadomość, przycisk „Otwórz w aplikacji” (`groupadmin://invite/{token}`), linki do sklepów (placeholdery) i informacja „zarejestruj się w aplikacji na adres, na który przyszło zaproszenie”.

## Etapy

**Etap 1 (start 2026-10-14, równolegle):**

- Backoffice: generator kalendarza płatności;
- Admin: zaproszenia (A) backend + UI; endpointy wykonawcy dla nut (E) + UI uploadu nut per koncert/sekcja;
- Mobile: rejestracja bez organizacji (B) + ekran zaproszeń (A, na podstawie kontraktu) + szkielet czytnika PDF;
- Landing: aplikacja `landing/` + rejestracja organizacji (C).

**Etap 2:** szablony umów (D) w Backoffice → Admin 2a (szablony organizacji dla muzyków) → Landing `/umowa/[token]` → Mobile: czytnik nut z offline i pedałem, potem adnotacje (na nutach testowych od właściciela).

**Backlog zgłoszony przez koordynatora (do decyzji):** KSeF i bramka płatności, sprzątanie modułów po aplikacji edukacyjnej (quiz/minigame/leaderboard/lesson, Facility vs Organization), rachunki muzyków do umów o dzieło/zlecenie, znak wodny i wygasanie dostępu do nut, SPF/DKIM i szablony maili, plany abonamentowe i limity, CI + E2E.
