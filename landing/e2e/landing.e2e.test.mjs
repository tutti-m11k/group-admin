// E2E landingu na mocku dev (app/api/dev-mock). Uruchamianie: npm run test:e2e
// Testy działają na poziomie HTTP i wysyłają formularze tak jak przeglądarka bez JS
// (ukryte pola server actions + multipart), więc sprawdzają też progressive enhancement.
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";

const BASE = (process.env.E2E_BASE_URL || "http://localhost:3201").replace(/\/$/, "");
const TIMEOUT = 60_000;

async function get(path, headers = {}) {
  const response = await fetch(BASE + path, { headers, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT) });
  const isText = /text|json|xml/.test(response.headers.get("content-type") || "");
  return { status: response.status, headers: response.headers, body: isText ? normalize(await response.text()) : await response.arrayBuffer() };
}

// React rozdziela sąsiednie fragmenty tekstu komentarzem <!-- --> (np. "– <!-- -->14 dni").
function normalize(html) {
  return html.replace(/<!-- -->/g, "");
}

// Krótkie komunikaty zamiast wypisywania całego HTML strony przy błędzie.
function has(body, pattern) {
  assert.ok(pattern.test(body), `oczekiwano w treści: ${pattern}`);
}

function hasNot(body, pattern) {
  assert.ok(!pattern.test(body), `nieoczekiwane w treści: ${pattern}`);
}

function decodeEntities(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Wysyła n-ty formularz strony z jego ukrytymi polami server action, jak przeglądarka bez JS. */
async function submitForm(path, formIndex, fields, { page } = {}) {
  const html = page ?? (await get(path)).body;
  const forms = [...html.matchAll(/<form[^>]*>([\s\S]*?)<\/form>/g)].map((match) => match[1]);
  assert.ok(forms[formIndex], `brak formularza #${formIndex} na ${path}`);
  const body = new FormData();
  for (const [, name, value] of forms[formIndex].matchAll(/<input type="hidden" name="([^"]*)"(?: value="([^"]*)")?\/>/g)) {
    body.append(name, decodeEntities(value ?? ""));
  }
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  const response = await fetch(BASE + path, {
    method: "POST",
    body,
    headers: { Origin: BASE, "X-Forwarded-For": "203.0.113.99", "User-Agent": "landing-e2e" },
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  return { status: response.status, location: response.headers.get("location"), body: normalize(await response.text()) };
}

function assertPrivateTokenPage(response) {
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  // W `next dev` Next.js nadpisuje Cache-Control stron na "no-cache, must-revalidate";
  // w buildzie produkcyjnym jest "private, no-store, max-age=0" (next.config.ts). Ważne: nigdy "public".
  assert.match(response.headers.get("cache-control") || "", /no-store|no-cache/);
  assert.doesNotMatch(response.headers.get("cache-control") || "", /public/);
  has(response.body, /<meta name="robots" content="noindex, nofollow/);
  has(response.body, /<meta name="referrer" content="no-referrer"/);
}

before(async () => {
  const response = await fetch(`${BASE}/api/dev-mock/__reset`, { method: "POST" });
  assert.equal(response.status, 200, "mock dev niedostępny (API_BASE_URL musi wskazywać /api/dev-mock)");
});

describe("strony publiczne i SEO", () => {
  test("strona główna", async () => {
    const page = await get("/");
    assert.equal(page.status, 200);
    has(page.body, /Obsada, angaże i nuty w jednym miejscu/);
    has(page.body, /Załóż konto organizacji – 14 dni za darmo/);
    has(page.body, /<meta property="og:image"/);
    has(page.body, /<link rel="canonical"/);
    has(page.body, /application\/ld\+json/);
  });

  test("sitemap.xml i robots.txt", async () => {
    const sitemap = await get("/sitemap.xml");
    assert.equal(sitemap.status, 200);
    has(sitemap.body, /\/rejestracja<\/loc>/);
    has(sitemap.body, /\/dla-muzykow<\/loc>/);
    hasNot(sitemap.body, /regulamin|polityka-prywatnosci|umowa|zaproszenie/);
    const robots = await get("/robots.txt");
    has(robots.body, /Sitemap: .*\/sitemap\.xml/);
  });

  test("szkice dokumentów prawnych mają noindex", async () => {
    for (const path of ["/regulamin", "/polityka-prywatnosci"]) {
      const page = await get(path);
      assert.equal(page.status, 200);
      has(page.body, /SZKIC – dokument do uzupełnienia przez prawnika/);
      has(page.body, /<meta name="robots" content="noindex, follow"/);
    }
  });

  test(".well-known bez konfiguracji zwraca 404", async () => {
    assert.equal((await get("/.well-known/apple-app-site-association")).status, 404);
    assert.equal((await get("/.well-known/assetlinks.json")).status, 404);
  });
});

describe("/rejestracja (kontrakt C)", () => {
  const valid = {
    organization_name: "Orkiestra E2E",
    contact_name: "Jan Testowy",
    city: "Kraków",
    password: "MocneHaslo2026",
    password_confirm: "MocneHaslo2026",
    accepted_terms: "on",
  };

  test("sukces pokazuje ekran z linkiem do panelu", async () => {
    const result = await submitForm("/rejestracja", 0, { ...valid, email: "e2e.sukces@example.com" });
    assert.equal(result.status, 200);
    has(result.body, /Konto organizacji jest gotowe/);
    has(result.body, /Przejdź do panelu organizacji/);
    const signups = await (await fetch(`${BASE}/api/dev-mock/__signups`)).json();
    assert.deepEqual(signups.at(-1), { email: "e2e.sukces@example.com", honeypot: false });
  });

  test("zajęty e-mail (409) pokazuje błąd przy polu", async () => {
    const result = await submitForm("/rejestracja", 0, { ...valid, email: "zajety@example.com" });
    has(result.body, /Ten adres e-mail jest już używany/);
    hasNot(result.body, /Konto organizacji jest gotowe/);
  });

  test("honeypot trafia do backendu, a bot widzi udawany sukces", async () => {
    const result = await submitForm("/rejestracja", 0, { ...valid, email: "bot@example.com", website: "http://spam.example" });
    has(result.body, /Konto organizacji jest gotowe/);
    const signups = await (await fetch(`${BASE}/api/dev-mock/__signups`)).json();
    assert.deepEqual(signups.at(-1), { email: "bot@example.com", honeypot: true });
  });

  test("walidacja po stronie serwera landingu", async () => {
    const result = await submitForm("/rejestracja", 0, { email: "zly", password: "abc", organization_name: "X" });
    has(result.body, /Popraw zaznaczone pola/);
    has(result.body, /Hasło musi mieć co najmniej 10 znaków/);
    has(result.body, /Zaakceptuj regulamin/);
  });
});

describe("/umowa/[token] (kontrakt D)", () => {
  test("widok dokumentu do akceptacji + nagłówki prywatności", async () => {
    const page = await get("/umowa/demo");
    assert.equal(page.status, 200);
    has(page.body, /Umowa o świadczenie usług/);
    has(page.body, /Suma kontrolna zgodna/);
    has(page.body, /Akceptacja umowy/);
    has(page.body, /Oświadczam, że zapoznałem\/am się z treścią i akceptuję umowę w imieniu organizacji/);
    assertPrivateTokenPage(page);
  });

  test("akceptacja bez oświadczenia zwraca błędy pól", async () => {
    const result = await submitForm("/umowa/demo-reject", 0, { full_name: "A" });
    assert.equal(result.status, 200);
    has(result.body, /Podaj imię i nazwisko osoby akceptującej/);
    has(result.body, /Zaznacz oświadczenie, aby zaakceptować umowę/);
  });

  test("akceptacja → potwierdzenie i PDF", async () => {
    const result = await submitForm("/umowa/demo", 0, { full_name: "Anna Dyrektor", position: "Dyrektor", confirm: "on" });
    assert.equal(result.status, 303);
    assert.equal(new URL(result.location, BASE).pathname, "/umowa/demo");
    const page = await get("/umowa/demo");
    has(page.body, /Umowa zaakceptowana/);
    has(page.body, /Anna Dyrektor/);
    hasNot(page.body, /Akceptacja umowy/);
    const pdf = await get("/umowa/demo/pdf");
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.match(pdf.headers.get("content-disposition") || "", /umowa-.*\.pdf/);
    assert.match(pdf.headers.get("cache-control") || "", /no-store/);
    assert.equal(Buffer.from(pdf.body).subarray(0, 5).toString(), "%PDF-");
  });

  test("odrzucenie z powodem; PDF przed akceptacją wraca na stronę", async () => {
    const result = await submitForm("/umowa/demo-reject", 1, { reason: "Prosimy o zmianę terminu płatności" });
    assert.equal(result.status, 303);
    const page = await get("/umowa/demo-reject");
    has(page.body, /Umowa została odrzucona/);
    const pdf = await get("/umowa/demo-reject/pdf");
    assert.equal(pdf.status, 303);
  });

  test("410: wygasły i unieważniony link", async () => {
    for (const token of ["demo-expired", "demo-revoked"]) {
      const page = await get(`/umowa/${token}`);
      has(page.body, /Link do umowy wygasł lub został unieważniony/);
      hasNot(page.body, /Akceptacja umowy/);
    }
  });

  test("404: nieznany i niepoprawny token", async () => {
    assert.equal((await get("/umowa/nieznany-token")).status, 404);
    assert.equal((await get("/umowa/zly.token")).status, 404);
  });

  test("429: strona i PDF", async () => {
    const page = await get("/umowa/demo-429");
    has(page.body, /Zbyt wiele prób/);
    const pdf = await get("/umowa/demo-429/pdf");
    assert.equal(pdf.status, 429);
  });

  test("niezgodna suma kontrolna blokuje akceptację", async () => {
    const page = await get("/umowa/demo-tampered");
    has(page.body, /Suma kontrolna niezgodna/);
    has(page.body, /Nie akceptuj tego dokumentu/);
    hasNot(page.body, /Akceptacja umowy/);
  });

  test("treść zmieniona przez sanityzację (XSS) blokuje akceptację i nie trafia do HTML", async () => {
    const page = await get("/umowa/demo-xss");
    has(page.body, /Treść nie może być bezpiecznie wyświetlona/);
    has(page.body, /Nie akceptuj tego dokumentu/);
    hasNot(page.body, /Akceptacja umowy/);
    hasNot(page.body, /<script>alert|onclick=|href="javascript:/);
  });
});

describe("/zaproszenie/[token] (kontrakt F)", () => {
  test("zaproszenie oczekujące", async () => {
    const page = await get("/zaproszenie/demo");
    assert.equal(page.status, 200);
    has(page.body, /Filharmonia Testowa/);
    has(page.body, /Wiadomość od organizacji/);
    has(page.body, /adres e-mail, na który przyszło zaproszenie/);
    has(page.body, /href="groupadmin:\/\/invite\/demo"/);
    has(page.body, /Wkrótce w/);
    assertPrivateTokenPage(page);
  });

  test("stany zamknięte", async () => {
    const expected = {
      "demo-accepted": /Zaproszenie zostało już przyjęte/,
      "demo-declined": /Zaproszenie zostało odrzucone/,
      "demo-revoked": /Organizacja wycofała to zaproszenie/,
      "demo-expired": /Zaproszenie wygasło/,
    };
    for (const [token, text] of Object.entries(expected)) {
      const page = await get(`/zaproszenie/${token}`);
      assert.equal(page.status, 200, token);
      assert.ok(text.test(page.body), `${token}: oczekiwano ${text}`);
      assert.ok(!/href="groupadmin:/.test(page.body), `${token}: nie powinno być linku do aplikacji`);
    }
  });

  test("nieznany token → 404", async () => {
    const page = await get("/zaproszenie/nieznany-token");
    assert.equal(page.status, 404);
    has(page.body, /Nie znaleziono zaproszenia/);
  });
});
