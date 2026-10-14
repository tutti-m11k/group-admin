import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  Check,
  FileSignature,
  Landmark,
  Music4,
  Receipt,
  Search,
  Smartphone,
  Theater,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";

import { CtaBand } from "@/components/cta-band";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { PRODUCT_NAME, SITE_URL, TRIAL_DAYS } from "@/core/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const AUDIENCES = [
  { icon: Landmark, title: "Filharmonie", text: "Sezon koncertowy, stały zespół i muzycy dokooptowani do konkretnych programów." },
  { icon: Music4, title: "Orkiestry", text: "Obsada sekcji, próby, zastępstwa i nuty rozdzielone na partie." },
  { icon: Theater, title: "Teatry", text: "Spektakle muzyczne i grane serie, w których obsada zmienia się z dnia na dzień." },
  { icon: UsersRound, title: "Zespoły", text: "Koncerty i trasy mniejszych składów bez arkuszy i wątków w komunikatorach." },
  { icon: Building2, title: "Agencje", text: "Kompletowanie składów dla wielu klientów i rozliczenia z muzykami w jednym miejscu." },
];

const FEATURES = [
  {
    icon: Search,
    title: "Obsada i wyszukiwarka muzyków",
    text: "Szukaj muzyków po instrumencie, mieście i dostępności. Obsadzaj pozycje w sekcjach i od razu widzisz, czego jeszcze brakuje.",
  },
  {
    icon: Users,
    title: "Angaże",
    text: "Wysyłaj propozycje angażu z terminami i stawką. Muzyk akceptuje albo odrzuca w aplikacji, a Ty widzisz status na bieżąco.",
  },
  {
    icon: FileSignature,
    title: "Umowy z akceptacją online",
    text: "Przygotuj umowę do angażu i wyślij ją muzykowi. Akceptacja online zostaje zapisana razem z datą i śladem audytowym.",
  },
  {
    icon: CalendarClock,
    title: "Plan dnia",
    text: "Próby, przerwy, wejście na scenę i koncert. Każdy obsadzony muzyk ma aktualny harmonogram w telefonie i dostaje powiadomienie o zmianach.",
  },
  {
    icon: Smartphone,
    title: "Nuty w aplikacji",
    text: "Wgrywasz PDF z partiami do koncertu lub sekcji. Widzą je tylko muzycy z zaakceptowanym angażem, bez publicznych linków.",
  },
  {
    icon: Wallet,
    title: "Rozliczenia",
    text: "Stawki z angaży, dane rozliczeniowe podane przez muzyków w aplikacji i kalkulacja diet przy trasach w jednym miejscu.",
  },
];

const STEPS = [
  {
    title: "Załóż konto organizacji",
    text: `Wypełniasz krótki formularz i od razu wchodzisz do panelu. Przez ${TRIAL_DAYS} dni korzystasz ze wszystkich funkcji.`,
  },
  {
    title: "Zaproś muzyków",
    text: "Muzycy instalują darmową aplikację i przyjmują zaproszenie do Twojej organizacji. Jedno konto muzyka działa z wieloma organizacjami.",
  },
  {
    title: "Planuj wydarzenia",
    text: "Tworzysz wydarzenie, obsadzasz pozycje, wysyłasz angaże i umowy, wgrywasz nuty. Resztę muzycy widzą w aplikacji.",
  },
];

const FAQ = [
  {
    q: "Ile trwa okres próbny i co w nim dostaję?",
    a: `${TRIAL_DAYS} dni od rejestracji, z pełnym dostępem do panelu organizacji. Konto jest aktywne od razu po wysłaniu formularza, bez czekania na akceptację.`,
  },
  {
    q: "Czy muszę podawać dane karty płatniczej?",
    a: "Nie. Rejestracja wymaga tylko danych organizacji i osoby kontaktowej. Nie pobieramy żadnych płatności w okresie próbnym.",
  },
  {
    q: "Co się dzieje po zakończeniu okresu próbnego?",
    a: "Skontaktujemy się z propozycją umowy. Umowę przejrzysz i zaakceptujesz online, a dane wprowadzone w okresie próbnym zostają na koncie.",
  },
  {
    q: "Czy muzycy płacą za aplikację?",
    a: "Nie. Aplikacja dla muzyków jest darmowa. Muzyk zakłada konto sam i może współpracować z wieloma organizacjami na jednym koncie.",
  },
  {
    q: "Czy muzyk musi należeć do mojej organizacji, żeby dostać angaż?",
    a: "Muzyk przyjmuje zaproszenie do organizacji w aplikacji. Wcześniej może mieć konto bez przypisania do żadnej organizacji.",
  },
  {
    q: "Kto ma dostęp do nut?",
    a: "Tylko muzycy z zaakceptowanym angażem w danym wydarzeniu, a jeśli nuty są przypisane do sekcji, tylko ta sekcja. Pliki nie mają publicznych linków.",
  },
  {
    q: "Ile kosztuje Group Admin po okresie próbnym?",
    a: "Cennik jest w przygotowaniu. Do tego czasu warunki ustalamy indywidualnie, zależnie od wielkości organizacji i liczby wydarzeń.",
  },
];

function ProductPreview() {
  const items = [
    { time: "09:30", title: "Próba sekcji smyczkowej", place: "Sala kameralna" },
    { time: "11:00", title: "Próba generalna", place: "Sala główna" },
    { time: "18:30", title: "Zbiórka za sceną", place: "Garderoba B" },
    { time: "19:00", title: "Koncert", place: "Sala główna" },
  ];
  return (
    <figure className="relative mx-auto w-full max-w-md lg:mx-0" aria-label="Przykładowy widok aplikacji muzyka">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-brass/15 blur-2xl" aria-hidden="true" />
      <div className="rounded-2xl border bg-card p-5 shadow-xl shadow-ink/10">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Plan dnia</p>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
            Skrzypce II
          </span>
        </div>
        <ol className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.time} className="flex gap-4 rounded-lg border border-transparent p-2 even:bg-muted/60">
              <span className="w-12 shrink-0 font-mono text-sm font-semibold text-primary">{item.time}</span>
              <span>
                <span className="block text-sm font-medium">{item.title}</span>
                <span className="block text-xs text-muted-foreground">{item.place}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-ink p-3 text-white">
          <div>
            <p className="text-xs text-white/70">Nowa propozycja angażu</p>
            <p className="text-sm font-medium">Koncert symfoniczny · 2 próby</p>
          </div>
          <span className="flex items-center gap-1 rounded-md bg-brass px-2.5 py-1 text-xs font-semibold text-ink">
            <Check aria-hidden="true" className="size-3.5" /> Akceptuj
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground lg:text-left">
        Przykładowe dane, widok poglądowy.
      </figcaption>
    </figure>
  );
}

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: PRODUCT_NAME,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      url: SITE_URL,
      inLanguage: "pl-PL",
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section aria-labelledby="hero-tytul" className="relative overflow-hidden border-b">
        <div aria-hidden="true" className="staff-lines absolute inset-x-0 top-10 h-64 text-ink opacity-[0.06]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm text-muted-foreground">
              <span className="size-1.5 rounded-full bg-brass" aria-hidden="true" />
              Dla organizacji muzycznych
            </p>
            <h1
              id="hero-tytul"
              className="mt-5 font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-6xl"
            >
              Obsada, angaże i nuty w jednym miejscu
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
              {PRODUCT_NAME} pomaga filharmoniom, orkiestrom, teatrom, zespołom i agencjom skompletować skład, podpisać
              umowy i dać muzykom aktualny plan dnia oraz nuty w telefonie.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="h-auto min-h-12 whitespace-normal px-6 py-3 text-center text-base">
                <Link href="/rejestracja">
                  Załóż konto organizacji – {TRIAL_DAYS} dni za darmo
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-auto min-h-12 whitespace-normal px-6 py-3 text-center text-base">
                <Link href="#funkcje">Zobacz funkcje</Link>
              </Button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["Bez karty płatniczej", "Konto aktywne od razu", "Darmowa aplikacja dla muzyków"].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check aria-hidden="true" className="size-4 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <ProductPreview />
        </div>
      </section>

      <Section
        id="dla-kogo"
        eyebrow="Dla kogo"
        title="Dla każdego, kto kompletuje skład na koncert lub spektakl"
        intro="Niezależnie od tego, czy masz stały zespół, czy za każdym razem budujesz skład od nowa."
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {AUDIENCES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border bg-card p-5">
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="funkcje"
        eyebrow="Funkcje"
        title="Od zaproszenia muzyka do rozliczenia koncertu"
        intro="Panel organizacji w przeglądarce, a dla muzyków aplikacja mobilna. Obie strony widzą te same, aktualne dane."
        className="border-y bg-card"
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

      <Section id="jak-zaczac" eyebrow="Jak zacząć" title="Pierwsze wydarzenie zaplanujesz jeszcze dziś">
        <ol className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative rounded-xl border bg-card p-6">
              <span
                aria-hidden="true"
                className="font-serif text-4xl font-semibold text-brass"
              >
                {index + 1}
              </span>
              <h3 className="mt-3 text-lg font-semibold">
                <span className="sr-only">Krok {index + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <section aria-labelledby="muzycy-tytul" className="border-y bg-ink text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 md:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brass">Dla muzyków</p>
            <h2 id="muzycy-tytul" className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              Darmowa aplikacja dla muzyków
            </h2>
            <p className="mt-4 text-lg text-white/80">
              Zaproszenia od organizacji, propozycje angażu do akceptacji jednym dotknięciem, plan dnia z powiadomieniami
              i nuty do koncertu w telefonie. Jedno konto działa ze wszystkimi organizacjami, z którymi współpracujesz.
            </p>
            <Button asChild variant="outline" size="lg" className="mt-8 h-12 border-white/30 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white">
              <Link href="/dla-muzykow">
                Więcej o aplikacji
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <ul className="grid gap-3 text-white/90">
            {[
              "Konto bez przypisania do organizacji",
              "Angaże i umowy do akceptacji w aplikacji",
              "Plan dnia i powiadomienia o zmianach",
              "Nuty PDF dla Twojej sekcji",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-lg border border-white/15 bg-white/5 p-4">
                <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brass" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Section
        id="cennik"
        eyebrow="Cennik"
        title="Cennik w przygotowaniu"
        intro={`Zacznij od ${TRIAL_DAYS} dni za darmo, z pełnym dostępem. Warunki po okresie próbnym ustalimy z Tobą indywidualnie.`}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border-2 border-primary bg-card p-6 sm:p-8">
            <h3 className="text-lg font-semibold">Okres próbny</h3>
            <p className="mt-2 font-serif text-4xl font-semibold text-ink">0 zł</p>
            <p className="mt-1 text-sm text-muted-foreground">przez {TRIAL_DAYS} dni, bez karty płatniczej</p>
            <ul className="mt-6 space-y-2 text-sm">
              {["Wszystkie funkcje panelu organizacji", "Zaproszenia dla muzyków", "Konto aktywne od razu"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check aria-hidden="true" className="size-4 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild className="mt-8 w-full sm:w-auto">
              <Link href="/rejestracja">Załóż konto organizacji</Link>
            </Button>
          </div>
          <div className="rounded-xl border border-dashed bg-muted/40 p-6 sm:p-8">
            <h3 className="text-lg font-semibold">Abonament</h3>
            <p className="mt-2 font-serif text-4xl font-semibold text-muted-foreground">wkrótce</p>
            <p className="mt-1 text-sm text-muted-foreground">plany i limity są w przygotowaniu</p>
            <p className="mt-6 flex items-start gap-2 text-sm text-muted-foreground">
              <Receipt aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              Po okresie próbnym przedstawimy propozycję umowy, którą zaakceptujesz online.
            </p>
          </div>
        </div>
      </Section>

      <Section id="faq" eyebrow="FAQ" title="Najczęstsze pytania" className="border-t bg-card">
        <div className="mx-auto max-w-3xl divide-y rounded-xl border bg-background">
          {FAQ.map((item) => (
            <details key={item.q} className="group p-5 open:bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border text-sm transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <div className="pt-16 sm:pt-24">
        <CtaBand
          title="Sprawdź Group Admin przy najbliższym koncercie"
          text={`Załóż konto organizacji w kilka minut. Przez ${TRIAL_DAYS} dni korzystasz bez opłat i bez zobowiązań.`}
        />
      </div>
    </>
  );
}
