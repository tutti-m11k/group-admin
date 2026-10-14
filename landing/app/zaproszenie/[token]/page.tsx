import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ban, CalendarX, CircleCheck, CircleX, MapPin, Smartphone } from "lucide-react";

import { StoreBadges } from "@/components/store-badges";
import { Button } from "@/components/ui/button";
import { backendFetch } from "@/core/api/backend";
import type { InvitationStatus, PublicInvitationOut } from "@/core/api/types";
import { formatDate } from "@/core/format";
import { PRODUCT_NAME } from "@/core/site";
import { isValidToken } from "@/core/token";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Zaproszenie do organizacji",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

const ROLE_LABELS: Record<string, string> = {
  owner: "właściciel",
  manager: "manager",
  section_leader: "lider sekcji",
  finance: "finanse",
  member: "członek zespołu",
};

const CLOSED_STATES: Record<Exclude<InvitationStatus, "pending">, { icon: typeof Ban; title: string; text: string }> = {
  accepted: {
    icon: CircleCheck,
    title: "Zaproszenie zostało już przyjęte",
    text: "Organizację znajdziesz w aplikacji po zalogowaniu na swoje konto.",
  },
  declined: {
    icon: CircleX,
    title: "Zaproszenie zostało odrzucone",
    text: "Jeśli to pomyłka, poproś organizację o wysłanie nowego zaproszenia.",
  },
  revoked: {
    icon: Ban,
    title: "Organizacja wycofała to zaproszenie",
    text: "Zaproszenie nie jest już aktywne. W razie pytań skontaktuj się bezpośrednio z organizacją.",
  },
  expired: {
    icon: CalendarX,
    title: "Zaproszenie wygasło",
    text: "Poproś organizację o wysłanie nowego zaproszenia.",
  },
};

type Props = { params: Promise<{ token: string }> };

export default async function InvitationPage({ params }: Props) {
  const { token } = await params;
  if (!isValidToken(token)) notFound();

  const result = await backendFetch<PublicInvitationOut>(`/public/invitations/${encodeURIComponent(token)}`);
  if (!result.ok) {
    if (result.status === 404) notFound();
    if (result.status === 429) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
          <div role="alert" className="rounded-2xl border bg-card p-6">
            <h1 className="text-lg font-semibold">Zbyt wiele prób</h1>
            <p className="mt-1 text-muted-foreground">Odczekaj kilka minut i otwórz link ponownie.</p>
          </div>
        </div>
      );
    }
    throw new Error(`Invitation request failed with status ${result.status}`);
  }

  const invitation = result.data;
  const org = invitation.organization;
  const role = ROLE_LABELS[invitation.role] ?? invitation.role;
  const closed = invitation.status === "pending" ? null : CLOSED_STATES[invitation.status];

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary/80">Zaproszenie do organizacji</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{org.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
        {org.city && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4" />
            {org.city}
          </span>
        )}
        <span>Rola: {role}</span>
        {invitation.status === "pending" && invitation.expires_at && (
          <span>Ważne do {formatDate(invitation.expires_at)}</span>
        )}
      </p>

      {closed ? (
        <div role="status" className="mt-8 flex gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <closed.icon aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-muted-foreground" />
          <div>
            <h2 className="text-lg font-semibold">{closed.title}</h2>
            <p className="mt-1 text-muted-foreground">{closed.text}</p>
          </div>
        </div>
      ) : (
        <>
          {invitation.message && (
            <figure className="mt-8 rounded-2xl border bg-card p-5 sm:p-6">
              <figcaption className="text-sm font-medium text-muted-foreground">Wiadomość od organizacji</figcaption>
              <blockquote className="mt-2 whitespace-pre-line font-serif text-lg leading-relaxed">
                {invitation.message}
              </blockquote>
            </figure>
          )}

          <section aria-labelledby="jak-przyjac" className="mt-8 rounded-2xl border-2 border-primary/20 bg-card p-5 sm:p-6">
            <h2 id="jak-przyjac" className="text-lg font-semibold">
              Jak przyjąć zaproszenie
            </h2>
            <ol className="mt-4 list-decimal space-y-3 pl-5">
              <li>Zainstaluj aplikację {PRODUCT_NAME} na telefonie.</li>
              <li>
                Zarejestruj się w aplikacji na <strong>adres e-mail, na który przyszło zaproszenie</strong>, albo
                zaloguj się, jeśli masz już konto z tym adresem.
              </li>
              <li>Otwórz zaproszenie przyciskiem poniżej i przyjmij je w aplikacji.</li>
            </ol>
            <Button asChild size="lg" className="mt-6 h-12 w-full text-base sm:w-auto sm:px-8">
              <a href={`groupadmin://invite/${encodeURIComponent(token)}`}>
                <Smartphone aria-hidden="true" />
                Otwórz w aplikacji
              </a>
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Przycisk działa na telefonie z zainstalowaną aplikacją.
            </p>
          </section>
        </>
      )}

      <section aria-labelledby="pobierz" className="mt-8">
        <h2 id="pobierz" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Pobierz aplikację
        </h2>
        <StoreBadges tone="light" className="mt-3" />
        <p className="mt-2 text-xs text-muted-foreground">Linki do sklepów pojawią się po publikacji aplikacji.</p>
      </section>
    </div>
  );
}
