import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TRIAL_DAYS } from "@/core/site";

export function CtaBand({ title, text }: { title: string; text: string }) {
  return (
    <section aria-labelledby="cta-tytul" className="px-4 pb-16 sm:px-6 sm:pb-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-2xl bg-ink px-6 py-12 text-white sm:px-12 sm:py-16">
        <div aria-hidden="true" className="staff-lines absolute inset-0 opacity-[0.07]" />
        <div className="relative max-w-2xl">
          <h2 id="cta-tytul" className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
            {title}
          </h2>
          <p className="mt-4 text-lg text-white/80">{text}</p>
          <Button asChild size="lg" className="mt-8 h-auto min-h-12 whitespace-normal bg-brass px-6 py-3 text-center text-base text-ink hover:bg-brass/90">
            <Link href="/rejestracja">
              Załóż konto organizacji – {TRIAL_DAYS} dni za darmo
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
