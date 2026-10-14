# Group Admin — MVP zarządzania produkcją i angażami

Monorepo łączy trzy aplikacje i wspólne API:

- `backoffice/` — panel operatora platformy: organizacje, rozliczenia, support, komunikaty, RBAC i audit;
- `admin/frontend/` — panel organizacji: koncerty, wyszukiwanie wykonawców, obsada, angaże, plan dnia i umowy;
- `admin/backend/` — FastAPI, PostgreSQL, migracje, outbox powiadomień oraz domena organizacji i wykonawców;
- `mobile/` — Flutter dla wykonawcy: wizytówka, dostępność, angaże, plan dnia, umowy, dane rozliczeniowe, zgody, powiadomienia i eksport danych konta.

Aktualny stan, ograniczenia i następne kroki są opisane w [`docs/MVP_INVENTORY.md`](docs/MVP_INVENTORY.md).

## Start całego demo

```bash
cp .env.example .env
docker compose up --build
```

Usługi:

- panel organizacji: <http://localhost:3000>
- backoffice: <http://localhost:4100>
- API i Swagger: <http://localhost:8000/docs>
- PostgreSQL: `localhost:5433`

Konta demo:

| Rola | Login | Hasło |
|---|---|---|
| Organizator / backoffice | `demo.admin@groupadmin.pl` | `demo-admin-change-me` |
| Wykonawca mobile | `demo.user@groupadmin.pl` | `demo-user-change-me` |

`SEED_DEFAULTS=1` i `SEED_DEMO_MVP=1` tworzą brakujące dane bez kasowania istniejących rekordów. Seed zawiera Demo Filharmonię, profil skrzypaczki, dostępność, koncert za 14 dni, angaż, plan dnia, umowę i powiadomienie.

Porty hosta można zmienić zmiennymi `ADMIN_PORT`, `BACKEND_PORT`, `BACKOFFICE_PORT` i `DB_PORT`, np. gdy 3000/8000 są zajęte:

```bash
ADMIN_PORT=3100 BACKEND_PORT=8100 docker compose up -d --build
```

### Scenariusze testowe do pokazu

Bazowy seed ma jeden koncert i jeden angaż. Rozszerzone dane (11 wykonawców, 4 organizacje, 5 koncertów, angaże we wszystkich stanach, błędy push, płatności, support) dogrywa idempotentny skrypt:

```bash
docker compose exec backend python scripts/seed_demo_scenarios.py
```

Wykonawcy logują się w aplikacji mobilnej z kodem placówki `DEMO-001` i hasłem `demo-user-change-me`, a konta organizatorów hasłem `demo-admin-change-me`:

| Scenariusz | Gdzie | Jak pokazać |
|---|---|---|
| Przyjęcie angażu | mobile, `demo.user` | **Gala Noworoczna** → przyjmij |
| Konflikt terminu (409) | mobile, `demo.user` | **Gościnny recital — Opera Kameralna** → przyjmij; koliduje z koncertem symfonicznym |
| Obsada zamknięta (409) | mobile, `demo.user` | **Kwartety Beethovena**, Skrzypce I → przyjmij |
| Termin odpowiedzi minął (409) | mobile, `ewa.altowka@demo.groupadmin.pl` | Koncert symfoniczny, Altówka → przyjmij |
| Akceptacja umowy | mobile, `ewa.altowka@demo.groupadmin.pl` | umowa do Kwartetów Beethovena |
| Wyszukiwarka | panel → Obsada | Skrzypce + dostępność w dniu koncertu odfiltrowuje Karolinę (blokada), `max_rate=1200` odfiltrowuje flet, profil prywatny Adama nie jest widoczny |
| Dane rozliczeniowe | panel → Obsada | Piotr (wiolonczela) — podgląd z audytem; Krzysztof (obój) — brak danych (404) |
| RBAC | panel, `filharmonia.koncertmistrz@groupadmin.pl` | lider sekcji nie widzi danych rozliczeniowych (403) |
| Izolacja organizacji | panel, `opera.manager@groupadmin.pl` | widzi tylko Operę Kameralną |
| Błędy push i ponawianie | backoffice → dashboard | 2 końcowo nieudane wysyłki, status `DEGRADED` |
| Organizacje i płatności | backoffice | statusy active/trial/suspended, płatności PAID/PENDING/OVERDUE, 3 zgłoszenia support |

Aplikację mobilną na symulatorze iOS uruchomisz przez `flutter run --dart-define=API_BASE_URL=http://localhost:8100` (port zgodny z `BACKEND_PORT`).

## Przepływ pokazu

1. Wejdź do panelu organizacji i otwórz moduł **Obsada**.
2. Wybierz koncert demonstracyjny, pokaż pozycję w składzie, wyszukiwarkę i plan dnia.
3. W aplikacji mobilnej zaloguj wykonawcę (kod organizacji `DEMO-001`) i pokaż zakładki **Dziś** (najbliższy koncert, plan dnia, umowa do podpisu), **Angaże**, **Dostępność**, **Profil** oraz dzwonek **Powiadomień**.
4. W wizytówce pokaż prywatne dane rozliczeniowe i zapis wersjonowanych zgód, a w panelu organizatora ich audytowany podgląd po akceptacji angażu.
5. Otwórz umowę, pokaż sumę kontrolną i elektroniczną akceptację.
6. W backoffice pokaż rejestr organizacji, płatności, support, komunikaty oraz audit.

## Konfiguracja push

Centrum powiadomień i outbox działają bez usług zewnętrznych. Aplikacja mobilna ma przekazaną konfigurację klienta projektu Firebase `shopstag-41ea8` dla `com.FullStag.GroupAdmin`; target iOS zawiera capability push, środowiskowe entitlements, tryb `remote-notification` oraz osadzony `GoogleService-Info.plist`. Token FCM jest rejestrowany automatycznie po zalogowaniu, odświeżany przez aplikację i dezaktywowany przy wylogowaniu lub usunięciu konta. Dla prawdziwych wysyłek FCM umieść konto serwisowe projektu `shopstag-41ea8` np. jako `admin/backend/secrets/firebase-service-account.json` (katalog jest ignorowany przez Git) i ustaw `FIREBASE_CREDENTIALS_PATH=/app/secrets/firebase-service-account.json`. Worker z retry i exponential backoffem uruchomisz przez `docker compose --profile push up`; kolejkę można też wywołać ręcznie endpointem `POST /admin/workforce/notifications/dispatch`. Dashboard backoffice pokazuje stan kolejki, końcowe błędy oraz pozwala ponowić pojedynczą lub wszystkie nieudane wysyłki.

## Prywatny storage dokumentów

Demo domyślnie zapisuje umowy organizacji i dokumenty rozliczeniowe w trwałym wolumenie `private_storage_data`. Produkcyjnie ustaw `OBJECT_STORAGE_BACKEND=s3` oraz `S3_BUCKET`, region i dane wybranego dostawcy. `S3_ENDPOINT_URL` pozwala użyć AWS S3, Cloudflare R2, MinIO lub innego API zgodnego z S3. Bucket powinien być prywatny — pliki są pobierane przez autoryzowane endpointy, bez publicznych URL. Środowiska AWS mogą korzystać z domyślnego łańcucha ról IAM zamiast statycznych kluczy.

## Weryfikacja

```bash
cd admin/backend && pytest -q
cd admin/frontend && npm ci && npm run build
cd backoffice && npm ci && npm run build
cd mobile && flutter analyze && flutter test
# E2E na symulatorze (API z seedem scenariuszy), zrzuty trafiają do mobile/build/screenshots
cd mobile && flutter drive --driver=test_driver/integration_test.dart --target=integration_test/demo_flow_test.dart --dart-define=API_BASE_URL=http://localhost:8100
docker compose config
```

Zweryfikowany stan: backend `201 passed` (także w kontenerze Docker), oba buildy Next.js poprawne, Flutter bez błędów analizy, z zaliczonym testem smoke i przejściem E2E wykonawcy demo na symulatorze iOS, a natywne buildy iOS bez podpisu oraz Android debug poprawne. Konfiguracja Compose również przechodzi walidację. Logowanie panelu organizacji zostało dodatkowo sprawdzone end-to-end: cookie `HttpOnly`, dostęp do sesji po zalogowaniu i `401` po wylogowaniu. Test dwóch organizacji potwierdza izolację kalendarza, CRM, użytkowników, mailingu, komunikatów, materiałów, rozliczeń i prywatnych danych wykonawców.

## Ważne

Akceptacja umowy w MVP zapisuje wersję, czas, osobę, IP i SHA-256 oraz generuje PDF. Dane rozliczeniowe wykonawcy są szyfrowane aplikacyjnie i udostępniane uprawnionemu organizatorowi dopiero po przyjęciu angażu; każde wyświetlenie trafia do audytu. Nie jest to jeszcze integracja z kwalifikowanym dostawcą e-podpisu. Przed użyciem produkcyjnym trzeba ustalić model prawny umów, treści dokumentów zgód, retencję i proces anonimizacji.

Na każdym środowisku ustaw osobny, długi i stabilny `PERSONAL_DATA_ENCRYPTION_KEY`. Utrata lub samowolna zmiana klucza uniemożliwi odczyt zapisanych danych rozliczeniowych; produkcyjna rotacja kluczy wymaga zaplanowanej migracji danych.
