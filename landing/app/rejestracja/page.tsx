import type { Metadata } from "next";
import { Check } from "lucide-react";

import { ADMIN_PANEL_URL, OPEN_GRAPH_DEFAULTS, TRIAL_DAYS } from "@/core/site";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Załóż konto organizacji",
  description: `Zarejestruj filharmonię, orkiestrę, teatr, zespół lub agencję i korzystaj z Group Admin przez ${TRIAL_DAYS} dni za darmo.`,
  alternates: { canonical: "/rejestracja" },
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    url: "/rejestracja",
    title: "Załóż konto organizacji",
    description: `Rejestracja organizacji w Group Admin – ${TRIAL_DAYS} dni za darmo.`,
  },
};

export default function SignupPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
      <div className="lg:pt-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary/80">Rejestracja</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          Załóż konto organizacji
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          {TRIAL_DAYS} dni za darmo, z pełnym dostępem do panelu. Po wysłaniu formularza od razu możesz się zalogować.
        </p>
        <ul className="mt-8 space-y-3">
          {[
            "Konto aktywne od razu, bez ręcznej akceptacji",
            "Bez karty płatniczej i bez zobowiązań",
            "Zaproszenia dla muzyków i darmowa aplikacja mobilna",
            "Dane z okresu próbnego zostają po podpisaniu umowy",
          ].map((item) => (
            <li key={item} className="flex items-start gap-3">
              <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-muted-foreground">
          Masz już konto?{" "}
          <a href={`${ADMIN_PANEL_URL}/login`} className="font-medium text-primary underline underline-offset-4">
            Zaloguj się do panelu
          </a>
        </p>
      </div>
      <div className="relative">
        <SignupForm />
      </div>
    </div>
  );
}
