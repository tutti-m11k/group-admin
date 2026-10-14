# Group Admin Backoffice

Panel operacyjny zespołu platformy, uruchamiany niezależnie od panelu organizacji.

## Moduły

- **Dashboard** — liczba i status organizacji, wartość angaży, oczekujące odpowiedzi, zgłoszenia i health check;
- **Organizacje i płatności** — rejestr tenantów, kontakt, status, umowy PDF, stawki i harmonogram płatności;
- **Centrum wsparcia** — lista ticketów, rozmowa, priorytet, status i przypisanie;
- **Ogłoszenia** — komunikaty globalne i targetowane;
- **Uprawnienia i audit** — role zespołu, reset hasła, dezaktywacja i dziennik działań.

Stary adres `/ai-credits` jest tylko przekierowaniem do dashboardu i nie występuje w nawigacji.

## Uruchomienie

Najprościej uruchomić cały projekt z katalogu głównego:

```bash
docker compose up --build
```

Sam panel:

```bash
cd backoffice
npm ci
API_URL=http://127.0.0.1:8000/api \
NEXTAUTH_URL=http://localhost:4100 \
NEXTAUTH_SECRET=local-secret \
npm run dev
```

Panel jest dostępny pod <http://localhost:4100>.

## Autoryzacja

NextAuth przechowuje token backendu wyłącznie w podpisanej sesji HttpOnly. Klient wywołuje lokalne `/api/*`, a route handler serwerowo dodaje nagłówek `Authorization` do zapytania FastAPI.

Role:

| Moduł | SUPER_ADMIN | SUPPORT_AGENT | FINANCE |
|---|:---:|:---:|:---:|
| Dashboard | tak | tak | tak |
| Organizacje | tak | tak | tak |
| Support | tak | tak | — |
| Ogłoszenia | tak | tak | — |
| RBAC i audit | tak | — | — |

Nazwa cookie musi pozostać zgodna w `core/config/auth.ts`, `core/api/api-proxy.ts` i `proxy.ts`.
