// Mock publicznych endpointów backendu (kontrakty D i F) do pracy nad stronami, zanim
// Backoffice i Admin dowiozą API. Działa WYŁĄCZNIE w `next dev`; w buildzie produkcyjnym zwraca 404.
// Użycie: API_BASE_URL=http://localhost:3200/api/dev-mock npm run dev
//
// Kształt odpowiedzi zsynchronizowany z backendem Backoffice (kontrakt D, 2026-10-14): daty ISO z "+00:00",
// body_html tylko z h1–h3/p/br/ul/ol/li/hr/strong/em, content_hash = SHA-256(body_html, UTF-8).
//
// Tokeny dokumentów:  demo (sent), demo-reject (sent, do testu odrzucenia), demo-accepted, demo-rejected, demo-expired (410), demo-revoked (410),
//                     demo-xss (body z <script>/onclick – test sanityzacji landingu),
//                     demo-tampered (content_hash niezgodny z treścią – test blokady akceptacji),
//                     demo-429 (każde wywołanie zwraca 429 jak rate limit backendu)
// Tokeny zaproszeń:   demo (pending), demo-accepted, demo-declined, demo-revoked, demo-expired
// Rejestracja (kontrakt C): e-mail zajety@example.com → 409, wypełniony honeypot → udawany sukces bez zapisu.
// POST /api/dev-mock/__reset czyści stan w pamięci (testy E2E).
import { createHash } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import type { PublicDocumentOut, PublicInvitationOut } from "@/core/api/types";

export const dynamic = "force-dynamic";

const isDev = process.env.NODE_ENV === "development";
const day = 24 * 60 * 60 * 1000;

// Backend zwraca daty z Pythona: isoformat() z "+00:00" zamiast "Z".
const iso = (ms: number) => new Date(ms).toISOString().replace("Z", "+00:00");
const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

const BODY_HTML = [
  "<h1>Umowa o świadczenie usług</h1>",
  "<p><strong>SZKIC – dokument testowy mocka deweloperskiego, do weryfikacji prawnej.</strong></p>",
  "<h2>§1. Przedmiot umowy</h2>",
  "<p>Usługodawca udostępnia Organizacji platformę Group Admin do planowania obsady, angaży i materiałów nutowych.</p>",
  "<h2>§2. Okres obowiązywania</h2>",
  "<p>Umowa zostaje zawarta na czas nieokreślony od dnia akceptacji.</p>",
  "<ol>\n<li>Okres wypowiedzenia: 30 dni.</li>\n<li>Termin płatności: 14 dni.</li>\n</ol>",
  "<hr>",
  "<h3>Wynagrodzenie</h3>",
  "<p>Abonament miesięczny: <em>[do uzupełnienia]</em> PLN netto.<br>Faktura wystawiana z góry.</p>",
].join("\n");

const XSS_BODY_HTML = `${BODY_HTML}\n<script>alert("xss")</script><p onclick="alert(1)"><a href="javascript:alert(2)">link z javascript: (sanityzacja usuwa adres)</a></p>`;

function makeDocument(status: PublicDocumentOut["status"], token: string): PublicDocumentOut {
  const now = Date.now();
  const body = token === "demo-xss" ? XSS_BODY_HTML : BODY_HTML;
  return {
    title: "Umowa o świadczenie usług (SZKIC – do weryfikacji prawnej)",
    body_html: body,
    content_hash: token === "demo-tampered" ? sha256(`${body} zmieniona`) : sha256(body),
    status,
    issuer: { name: "Group Admin sp. z o.o." },
    recipient: { name: "Filharmonia Testowa", email: "biuro@filharmonia-testowa.example" },
    issued_at: iso(now - 2 * day),
    expires_at: iso(now + 28 * day),
    accepted_at: status === "accepted" ? iso(now - day) : null,
    accepted_by_name: status === "accepted" ? "Anna Dyrektor" : null,
    pdf_available: status === "accepted",
  };
}

const documents = new Map<string, PublicDocumentOut>();
function getDocument(token: string): PublicDocumentOut | "gone" | null {
  if (token === "demo-expired" || token === "demo-revoked") return "gone";
  if (!documents.has(token)) {
    const initial = {
      demo: "sent",
      "demo-reject": "sent",
      "demo-xss": "sent",
      "demo-tampered": "sent",
      "demo-accepted": "accepted",
      "demo-rejected": "rejected",
    }[token] as
      | PublicDocumentOut["status"]
      | undefined;
    if (!initial) return null;
    documents.set(token, makeDocument(initial, token));
  }
  return documents.get(token)!;
}

function makeInvitation(status: PublicInvitationOut["status"]): PublicInvitationOut {
  return {
    organization: { name: "Filharmonia Testowa", city: "Wrocław" },
    role: "member",
    status,
    message: "Dzień dobry,\nzapraszamy do współpracy przy koncertach sezonu.\nPozdrawiamy, biuro koncertowe",
    expires_at: iso(Date.now() + 12 * day),
  };
}

const INVITATIONS: Record<string, PublicInvitationOut["status"]> = {
  demo: "pending",
  "demo-accepted": "accepted",
  "demo-declined": "declined",
  "demo-revoked": "revoked",
  "demo-expired": "expired",
};

// Publiczne odpowiedzi backendu mają te nagłówki (kontrakt D).
const PUBLIC_HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: PUBLIC_HEADERS });
const notFound = () => json({ detail: "Nie znaleziono" }, 404);
const gone = () => json({ detail: "Dokument wygasł lub został unieważniony" }, 410);
const tooMany = () =>
  NextResponse.json({ detail: "Too Many Requests" }, { status: 429, headers: { ...PUBLIC_HEADERS, "Retry-After": "60" } });

// Minimalny poprawny PDF z jedną stroną.
function samplePdf(): Uint8Array {
  const text = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 52>>stream\nBT /F1 18 Tf 72 760 Td (Umowa - mock deweloperski) Tj ET\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";
  return new TextEncoder().encode(text);
}

type Context = { params: Promise<{ path: string[] }> };

export async function GET(_request: NextRequest, { params }: Context) {
  if (!isDev) return notFound();
  const [scope, resource, token, action] = (await params).path;
  if (scope === "__signups") return json(signups);
  if (scope !== "public" || !token) return notFound();

  if (resource === "documents") {
    if (token === "demo-429") return tooMany();
    const doc = getDocument(token);
    if (doc === null) return notFound();
    if (doc === "gone") return gone();
    if (action === "pdf") {
      if (doc.status !== "accepted") return json({ detail: "PDF dostępny po akceptacji" }, 409);
      const pdf = samplePdf();
      return new NextResponse(pdf as BodyInit, {
        headers: {
          ...PUBLIC_HEADERS,
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="umowa-filharmonia-testowa-v1.pdf"',
          "Content-Length": String(pdf.byteLength),
        },
      });
    }
    if (action) return notFound();
    if (doc.status === "sent") doc.status = "viewed";
    return json(doc);
  }

  if (resource === "invitations" && !action) {
    const status = INVITATIONS[token];
    return status ? json(makeInvitation(status)) : notFound();
  }
  return notFound();
}

const signups: { email: string; honeypot: boolean }[] = [];

function signup(body: Record<string, unknown>) {
  const errors: { loc: string[]; msg: string }[] = [];
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string).trim() : "");
  if (text("organization_name").length < 2) errors.push({ loc: ["body", "organization_name"], msg: "too short" });
  if (text("contact_name").length < 2) errors.push({ loc: ["body", "contact_name"], msg: "too short" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text("email"))) errors.push({ loc: ["body", "email"], msg: "invalid" });
  if (text("password").length < 10) errors.push({ loc: ["body", "password"], msg: "too short" });
  if (!text("accepted_terms_version")) errors.push({ loc: ["body", "accepted_terms_version"], msg: "required" });
  if (errors.length) return json({ detail: errors }, 422);
  const email = text("email").toLowerCase();
  const response = {
    status: "TRIAL",
    organization_name: text("organization_name"),
    trial_ends_at: iso(Date.now() + 14 * day),
    panel_url: "http://localhost:3000",
    login_email: email,
  };
  if (text("website")) {
    signups.push({ email, honeypot: true });
    return json(response, 201);
  }
  if (email === "zajety@example.com") return json({ detail: "Konto z tym adresem e-mail już istnieje." }, 409);
  signups.push({ email, honeypot: false });
  return json(response, 201);
}

export async function POST(request: NextRequest, { params }: Context) {
  if (!isDev) return notFound();
  const [scope, resource, token, action] = (await params).path;
  if (scope === "__reset") {
    documents.clear();
    signups.length = 0;
    return json({ ok: true });
  }
  if (scope === "public" && resource === "organization-signup" && !token) {
    return signup(await request.json().catch(() => ({})));
  }
  if (scope !== "public" || resource !== "documents" || !token) return notFound();
  if (token === "demo-429") return tooMany();
  const doc = getDocument(token);
  if (doc === null) return notFound();
  if (doc === "gone") return gone();
  if (doc.status !== "sent" && doc.status !== "viewed") return json({ detail: "Dokument został już rozpatrzony" }, 409);
  const body = await request.json().catch(() => ({}));
  if (action === "accept") {
    if (body.confirm !== true) return json({ detail: [{ loc: ["body", "confirm"], msg: "Input should be True" }] }, 422);
    if (typeof body.full_name !== "string" || body.full_name.length < 3 || body.full_name.length > 200) {
      return json({ detail: [{ loc: ["body", "full_name"], msg: "invalid" }] }, 422);
    }
    // Jak backend: zapisujemy, kto i skąd zaakceptował (tu tylko do podglądu w konsoli dev).
    console.info("[dev-mock] accept", {
      ip: request.headers.get("x-forwarded-for"),
      userAgent: request.headers.get("user-agent")?.slice(0, 40),
      position: body.position ?? null,
    });
    Object.assign(doc, {
      status: "accepted",
      accepted_at: iso(Date.now()),
      accepted_by_name: body.full_name.trim(),
      pdf_available: true,
    });
    return json(doc);
  }
  if (action === "reject") {
    doc.status = "rejected";
    return json(doc);
  }
  return notFound();
}
