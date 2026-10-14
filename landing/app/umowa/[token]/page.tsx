import { createHash } from "node:crypto";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck, CircleX, Download, FileClock, ShieldAlert, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { backendFetch } from "@/core/api/backend";
import type { PublicDocumentOut } from "@/core/api/types";
import { formatDate, formatDateTime } from "@/core/format";
import { sanitizationChangedContent, sanitizeDocumentHtml } from "@/core/sanitize";
import { isValidToken } from "@/core/token";

import { acceptDocument, rejectDocument } from "./actions";
import { DecisionForms } from "./decision-forms";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Umowa do akceptacji",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

function StatePanel({
  icon: Icon,
  title,
  children,
  tone = "neutral",
}: {
  icon: typeof FileClock;
  title: string;
  children: React.ReactNode;
  tone?: "neutral" | "success" | "danger";
}) {
  const toneClass = {
    neutral: "border-border bg-card",
    success: "border-emerald-600/30 bg-emerald-50",
    danger: "border-destructive/30 bg-destructive/5",
  }[tone];
  const iconClass = { neutral: "text-muted-foreground", success: "text-emerald-700", danger: "text-destructive" }[tone];
  return (
    <div role="status" className={`flex gap-4 rounded-2xl border p-5 sm:p-6 ${toneClass}`}>
      <Icon aria-hidden="true" className={`mt-0.5 size-7 shrink-0 ${iconClass}`} />
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="mt-1 text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

function GonePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <StatePanel icon={FileClock} title="Link do umowy wygasł lub został unieważniony">
        <p>
          Ten link nie jest już aktywny. Jeśli umowa nadal jest aktualna, poproś wystawcę o przesłanie nowego linku.
        </p>
      </StatePanel>
    </div>
  );
}

// content_hash = SHA-256 z body_html (UTF-8) liczony przez backend. Sprawdzamy go na surowej
// treści, PRZED naszą sanityzacją, która może zmienić bajty.
function checksumMatches(bodyHtml: string, contentHash: string): boolean {
  return createHash("sha256").update(bodyHtml, "utf8").digest("hex") === contentHash.trim().toLowerCase();
}

type Integrity = "ok" | "hash_mismatch" | "content_altered";

const INTEGRITY_LABEL: Record<Integrity, string> = {
  ok: "Suma kontrolna zgodna",
  hash_mismatch: "Suma kontrolna niezgodna",
  content_altered: "Treść nie może być bezpiecznie wyświetlona",
};

function HashDetails({ hash, integrity }: { hash: string; integrity: Integrity }) {
  const short = `${hash.slice(0, 8)}…${hash.slice(-8)}`;
  const ok = integrity === "ok";
  const Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <details className="text-sm">
      <summary className="inline-flex cursor-pointer flex-wrap items-center gap-1.5 text-muted-foreground hover:text-foreground">
        <Icon aria-hidden="true" className={`size-4 ${ok ? "text-emerald-700" : "text-destructive"}`} />
        <span className={ok ? "text-emerald-800" : "font-medium text-destructive"}>{INTEGRITY_LABEL[integrity]}</span>
        <span aria-hidden="true">·</span>
        SHA-256: <code className="font-mono text-foreground">{short}</code>
      </summary>
      <p className="mt-2 text-muted-foreground">
        Skrót jednoznacznie identyfikuje treść dokumentu poniżej. Ten sam skrót zostanie zapisany razem z Twoją decyzją.
      </p>
      <code className="mt-2 block break-all rounded-md bg-muted p-2 font-mono text-xs">{hash}</code>
    </details>
  );
}

function RateLimitedPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <div role="alert" className="rounded-2xl border bg-card p-5 sm:p-6">
        <h1 className="text-lg font-semibold">Zbyt wiele prób</h1>
        <p className="mt-1 text-muted-foreground">Odczekaj kilka minut i otwórz link ponownie.</p>
      </div>
    </div>
  );
}

export default async function DocumentPage({ params }: Props) {
  const { token } = await params;
  if (!isValidToken(token)) notFound();

  const result = await backendFetch<PublicDocumentOut>(`/public/documents/${encodeURIComponent(token)}`);
  if (!result.ok) {
    if (result.status === 404) notFound();
    if (result.status === 410) return <GonePage />;
    if (result.status === 429) return <RateLimitedPage />;
    throw new Error(`Document request failed with status ${result.status}`);
  }
  const doc = result.data;
  if (doc.status === "draft") notFound();
  if (doc.status === "expired") return <GonePage />;

  const safeHtml = sanitizeDocumentHtml(doc.body_html);
  // Akceptować można tylko to, co widać: hash musi pasować do surowej treści, a sanityzacja
  // nie może niczego z niej usunąć (inaczej użytkownik widziałby inny dokument niż zatwierdza).
  const integrity: Integrity = !checksumMatches(doc.body_html, doc.content_hash)
    ? "hash_mismatch"
    : sanitizationChangedContent(doc.body_html, safeHtml)
      ? "content_altered"
      : "ok";
  const verified = integrity === "ok";
  const canDecide = doc.status === "sent" || doc.status === "viewed";
  const pdfHref = `/umowa/${encodeURIComponent(token)}/pdf`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 print:max-w-none print:p-0">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary/80 print:hidden">
          {canDecide ? "Umowa do akceptacji" : "Umowa"}
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{doc.title}</h1>
        <dl className="grid gap-x-8 gap-y-3 rounded-xl border bg-card p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Wystawca</dt>
            <dd className="font-medium">{doc.issuer.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Odbiorca</dt>
            <dd className="font-medium">
              {doc.recipient.name}
              {doc.recipient.email && (
                <span className="block font-normal text-muted-foreground">{doc.recipient.email}</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Data wystawienia</dt>
            <dd className="font-medium">{formatDate(doc.issued_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{canDecide ? "Link ważny do" : "Data ważności linku"}</dt>
            <dd className="font-medium">{formatDate(doc.expires_at)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <HashDetails hash={doc.content_hash} integrity={integrity} />
          <PrintButton />
        </div>
      </header>

      <div className="mt-8 space-y-8">
        {doc.status === "accepted" && (
          <StatePanel icon={CircleCheck} title="Umowa zaakceptowana" tone="success">
            <p>
              Zaakceptowana {formatDateTime(doc.accepted_at)}
              {doc.accepted_by_name && (
                <>
                  {" "}
                  przez <strong className="text-foreground">{doc.accepted_by_name}</strong>
                </>
              )}
              .
            </p>
            {doc.pdf_available ? (
              <Button asChild className="mt-4 print:hidden">
                <a href={pdfHref} download>
                  <Download aria-hidden="true" />
                  Pobierz PDF
                </a>
              </Button>
            ) : (
              <p className="mt-2 text-sm">PDF jest w przygotowaniu. Odśwież stronę za chwilę.</p>
            )}
          </StatePanel>
        )}
        {doc.status === "rejected" && (
          <StatePanel icon={CircleX} title="Umowa została odrzucona" tone="danger">
            <p>Decyzja została zapisana. Jeśli to pomyłka, skontaktuj się z wystawcą: {doc.issuer.name}.</p>
          </StatePanel>
        )}

        <article
          aria-label="Treść umowy"
          className="document-prose rounded-2xl border bg-card px-5 py-8 shadow-sm sm:px-12 sm:py-12 print:border-0 print:p-0 print:shadow-none"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {canDecide && !verified && (
          <StatePanel icon={ShieldAlert} title="Nie akceptuj tego dokumentu" tone="danger">
            <p>
              {integrity === "hash_mismatch"
                ? "Treść dokumentu nie zgadza się z jego sumą kontrolną."
                : "Dokument zawiera elementy, których nie można bezpiecznie wyświetlić, więc widoczna treść mogłaby różnić się od zatwierdzanej."}{" "}
              Akceptacja jest zablokowana. Skontaktuj się z wystawcą ({doc.issuer.name}) i poproś o ponowne wysłanie
              umowy.
            </p>
          </StatePanel>
        )}
        {canDecide && verified && (
          <DecisionForms
            accept={acceptDocument.bind(null, token)}
            reject={rejectDocument.bind(null, token)}
            issuerName={doc.issuer.name}
          />
        )}
      </div>
    </div>
  );
}
