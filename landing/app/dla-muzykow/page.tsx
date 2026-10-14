import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, CalendarClock, FileMusic, FileSignature, Mail, UserRound } from "lucide-react";

import { Section } from "@/components/section";
import { StoreBadges } from "@/components/store-badges";
import { OPEN_GRAPH_DEFAULTS, PRODUCT_NAME } from "@/core/site";

export const metadata: Metadata = {
  title: "Aplikacja dla muzyków",
  description:
    "Darmowa aplikacja dla muzyków: zaproszenia od organizacji, angaże i umowy do akceptacji, plan dnia z powiadomieniami i nuty do koncertu w telefonie.",
  alternates: { canonical: "/dla-muzykow" },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: "/dla-muzykow",
    title: "Darmowa aplikacja dla muzyków",
    description: "Zaproszenia od organizacji, angaże i umowy do akceptacji, plan dnia i nuty w telefonie.",
  },
};

const FEATURES = [
  {
    icon: UserRound,
    title: "Jedno konto, wiele organizacji",
    text: "Zakładasz konto samodzielnie, bez kodu od organizacji. Zaproszenia od filharmonii, teatrów czy zespołów przyjmujesz w aplikacji.",
  },
  {
    icon: Mail,
    title: "Propozycje angażu",
    text: "Widzisz termin, miejsce, pozycję w składzie i stawkę. Akceptujesz albo odrzucasz jednym dotknięciem.",
  },
  {
    icon: FileSignature,
    title: "Umowy online",
    text: "Umowę do angażu przeczytasz i zaakceptujesz w aplikacji, bez drukowania i skanowania.",
  },
  {
    icon: CalendarClock,
    title: "Plan dnia",
    text: "Godziny prób, zbiórek i koncertu w jednym miejscu, zawsze w aktualnej wersji.",
  },
  {
    icon: BellRing,
    title: "Powiadomienia",
    text: "Dowiesz się od razu, gdy organizator zmieni godzinę próby albo wyśle nową propozycję.",
  },
  {
    icon: FileMusic,
    title: "Nuty w telefonie",
    text: "Partie PDF do koncertów, w których grasz, dostępne w aplikacji tylko dla obsady.",
  },
];

export default function MusiciansPage() {
  return (
    <>
      <section aria-labelledby="muzycy-hero" className="relative overflow-hidden bg-ink text-white">
        <div aria-hidden="true" className="staff-lines absolute inset-x-0 top-8 h-72 opacity-[0.08]" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-wider text-brass">Dla muzyków</p>
          <h1 id="muzycy-hero" className="mt-3 max-w-3xl font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Twoje angaże, plan dnia i nuty w jednej aplikacji
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-white/80 sm:text-xl">
            Aplikacja {PRODUCT_NAME} jest darmowa dla muzyków. Organizacje, z którymi współpracujesz, wysyłają Ci
            propozycje i materiały, a Ty masz wszystko w telefonie.
          </p>
          <StoreBadges className="mt-10" />
          <p className="mt-4 text-sm text-white/60">Linki do sklepów pojawią się tutaj po publikacji aplikacji.</p>
        </div>
      </section>

      <Section
        id="funkcje-aplikacji"
        eyebrow="Co znajdziesz w aplikacji"
        title="Mniej telefonów i wiadomości, więcej czasu na granie"
      >
        <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="flex size-11 items-center justify-center rounded-lg bg-ink text-brass">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <section aria-labelledby="organizator-tytul" className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="organizator-tytul" className="font-serif text-2xl font-semibold text-ink">
              Organizujesz koncerty lub spektakle?
            </h2>
            <p className="mt-2 text-muted-foreground">Zaproś swoich muzyków do {PRODUCT_NAME} i zaplanuj pierwsze wydarzenie.</p>
          </div>
          <Link
            href="/rejestracja"
            className="inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Załóż konto organizacji
          </Link>
        </div>
      </section>
    </>
  );
}
