# Stan MVP i backlog produktu

## Co działa end-to-end

Gotowy jest pionowy scenariusz do pokazu:

1. organizator tworzy lub wybiera koncert;
2. dodaje pozycje w składzie z instrumentem, liczbą miejsc i stawką;
3. wyszukuje wykonawców po instrumencie, mieście, dostępności, typie i maksymalnej stawce;
4. wysyła angaż z terminem odpowiedzi i wiadomością;
5. wykonawca przyjmuje albo odrzuca propozycję w aplikacji mobilnej;
6. po przyjęciu widzi call sheet / plan dnia;
7. organizator generuje i wysyła umowę;
8. wykonawca akceptuje utrwaloną wersję umowy;
9. PDF zawiera ślad elektroniczny i sumę SHA-256;
10. wykonawca zapisuje zaszyfrowane dane rozliczeniowe i wersjonowane zgody;
11. po akceptacji angażu uprawniony organizator może audytowanie wyświetlić dane do rozliczenia;
12. operacje trafiają do audytu, a komunikaty do centrum powiadomień i outboxa push.

## Zaimplementowane moduły

### Wspólne API

- `Organization` i członkostwa z rolami `owner`, `manager`, `section_leader`, `finance`, `member`;
- profil wykonawcy: typ, instrumenty, bio, zdjęcie/portfolio URL, miasto, dojazd, minimalna stawka, kontakt i widoczność;
- sloty dostępności i filtrowanie wyszukiwarki po zakresie dat;
- pozycje obsady, limit miejsc oraz status obsadzenia;
- angaże `sent/accepted/declined/cancelled`, deadline odpowiedzi, stawka i wykrycie prostego konfliktu terminu;
- plan dnia z godziną, miejscem, notatką i kolejnością;
- umowy wersjonowane, wysyłka, akceptacja, hash treści, IP, czas i PDF;
- eksport zaakceptowanych angaży do ICS;
- eksport danych osobowych wykonawcy do przenośnego JSON z wpisem w audycie;
- szyfrowane aplikacyjnie dane rozliczeniowe wykonawcy (osoba fizyczna / działalność, NIP, adres i IBAN);
- wersjonowane zgody regulaminowe, prywatności i marketingowe z czasem udzielenia;
- podgląd danych rozliczeniowych ograniczony rolą organizacji i zaakceptowanym angażem, z wpisem audytowym;
- tokeny urządzeń, centrum powiadomień, status przeczytania, outbox i opcjonalny FCM;
- worker outboxa z exponential backoffem, limitem prób i stanem końcowym `failed`;
- operacyjny monitoring kolejki push oraz audytowane ręczne ponawianie wysyłek końcowo nieudanych;
- prywatny object storage dokumentów z lokalnym backendem demo i backendem S3-compatible;
- audit trail;
- migracje Alembic i idempotentny seed demo.

### Panel organizacji

- istniejący kalendarz, wydarzenia, CRM, mailing, pliki, rozliczenia i raporty;
- nowy ekran **Obsada** łączący organizację, koncert, wakaty, wyszukiwarkę, zaproszenia, angaże, plan dnia i umowy;
- audytowany podgląd danych rozliczeniowych wykonawcy przy zaakceptowanym angażu;
- sesja administratora w cookie `HttpOnly` oraz BFF ukrywający token przed kodem przeglądarki;
- wydarzenia, operacje masowe, import i PDF kalendarza ograniczone do organizacji administratora;
- CRM placówek, użytkownicy, mailing, komunikaty, materiały i rozliczenia izolowane po `organization_id` oraz roli członkostwa;
- zachowane toasty i istniejące wzorce komponentów.

### Mobile

- zakładka **Praca**;
- lista i obsługa angaży;
- podgląd planu dnia;
- kalendarz dostępności;
- edycja wizytówki i instrumentów;
- edycja prywatnych danych rozliczeniowych oraz zgód;
- centrum powiadomień;
- podgląd i akceptacja umowy;
- eksport danych konta do JSON dostępny z wizytówki;
- automatyczna rejestracja i odświeżanie tokenu FCM po zalogowaniu oraz jego dezaktywacja przy wylogowaniu lub usunięciu konta, z bezpiecznym fallbackiem bez Firebase;
- kompletna konfiguracja klienta Firebase dla Androida i iOS, w tym capability push, entitlements, background delivery i prezentacja powiadomień na pierwszym planie;

### Backoffice

- logowanie i odświeżanie sesji z tokenem przechowywanym po stronie serwera NextAuth;
- rejestr organizacji, statusy, kontakt i parametry rozliczeń;
- upload umów organizacji i harmonogram płatności;
- umowy organizacji przechowywane w prywatnym storage i pobierane wyłącznie przez autoryzowany endpoint;
- dashboard i health check;
- alert błędów push na dashboardzie, lista przyczyn oraz ponawianie pojedyncze i zbiorcze;
- support z rozmową, statusem, priorytetem i przypisaniem;
- komunikaty systemowe;
- role `SUPER_ADMIN`, `SUPPORT_AGENT`, `FINANCE`, reset hasła i dezaktywacja;
- wspólny audit;
- roboczy branding `Group Admin`; finalna nazwa produktu pozostaje do ustalenia;

## Świadome ograniczenia MVP

Te rzeczy nie blokują prezentacji, ale blokują produkcyjny pilotaż:

### Bezpieczeństwo i tenancy

- operacyjne endpointy workforce, kalendarza, CRM, użytkowników, materiałów, mailingu, komunikatów i rozliczeń sprawdzają członkostwo organizacji;
- oba panele przechowują sesje w cookie `HttpOnly`; nadal trzeba dopracować rotację kluczy, centralne unieważnianie sesji i politykę cookies dla domen produkcyjnych;
- CORS jest listą statyczną, a nie konfiguracją per środowisko;
- jest przekrojowy test dwóch organizacji dla głównych modułów operacyjnych; katalogi treści edukacyjnych pozostają współdzielone na poziomie platformy.

### Umowy i RODO

- akceptacja kliknięciem jest audytowalna, ale nie zastępuje podpisu kwalifikowanego ani zaawansowanego;
- brak negocjacji wersji umowy i kontrasygnaty organizacji;
- dane rozliczeniowe są szyfrowane, a zgody wersjonowane, ale finalne treści prawne, polityka retencji i proces anonimizacji wymagają jeszcze uzgodnienia; eksport danych obejmuje oba nowe moduły;
- prywatny storage obsługuje S3-compatible, ale środowisko produkcyjne nadal wymaga utworzenia prywatnego bucketu, polityki dostępu, lifecycle i backupu;

### Dostępność i kalendarze

- konflikt angaży jest wykrywany dla tej samej daty i godziny startu, nie dla pełnych przedziałów z próbami i transportem;
- jest eksport ICS, ale nie ma dwukierunkowej synchronizacji Google/Apple/Microsoft;
- daty są zapisywane ze strefą, lecz organizacja nie ma jeszcze własnej strefy IANA i reguł lokalizacji.

### Komunikacja i operacje

- FCM wymaga credentials prawdziwego projektu; worker można uruchomić profilem Compose `push`;
- brak preferencji kanałów, e-mail fallbacku oraz zewnętrznego kanału alertów (e-mail/Slack); alerty operacyjne i ponawianie są dostępne w backoffice;
- brak monitoringu błędów, metryk, alertów, backupów i procedury restore;
- support jest dostępny w backoffice API, ale panel organizacji nie ma jeszcze formularza „utwórz zgłoszenie”.

### Testy i dystrybucja

- są testy API pełnego scenariusza i testy build/analyze, ale nie ma automatycznego E2E klikającego Next.js + Flutter;
- brak CI dla całego monorepo i automatycznych buildów TestFlight/Play Internal Testing;
- przed sklepami mobilnymi trzeba przygotować finalne ikony i metadane, potwierdzić politykę prywatności, skonfigurować podpisy wydaniowe oraz podłączyć APNs i konto serwisowe do projektu Firebase `shopstag-41ea8`.

## Następna kolejność prac

### P0 przed pierwszym pilotem

1. Uzgodnić finalne treści i wersje zgód, retencję danych oraz prawnie poprawny proces anonimizacji konta.
2. Utworzyć produkcyjny prywatny bucket S3-compatible i ustawić politykę lifecycle/backup.
3. Skonfigurować prawdziwy projekt Firebase oraz opcjonalny zewnętrzny kanał alertów dla końcowo nieudanych wysyłek.

### P1 produktowe

- zaproszenia administratorów i muzyków do organizacji przez e-mail;
- pełne przedziały konfliktów z próbą, transportem i buforem;
- szablony składów i masowe zapraszanie;
- zastępstwa: automatyczna lista dostępnych osób po odrzuceniu;
- potwierdzenie przeczytania planu dnia i check-in obecności;
- transport, nocleg, diety, wydatki i rozliczenie wykonania;
- komunikator wydarzenia oraz kanały sekcji;
- publiczna wizytówka portfolio;
- integracja dostawcy e-podpisu po decyzji prawnej.

## Decyzje biznesowe do podjęcia

- czy stroną umowy jest organizacja, platforma czy pośrednik;
- czy wykonawca może działać jako osoba fizyczna i działalność jednocześnie;
- czy stawka jest negocjowana w aplikacji;
- czy dostępność pokazuje konkretne sloty, czy wyłącznie wynik „dostępny”;
- czy platforma pobiera abonament, prowizję od angażu, czy oba;
- jaki poziom podpisu elektronicznego jest wymagany dla docelowych umów.
