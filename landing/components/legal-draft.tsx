import { TriangleAlert } from "lucide-react";

export function LegalDraft({
  title,
  version,
  sections,
}: {
  title: string;
  version: string;
  sections: { heading: string; points: string[] }[];
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div role="note" className="flex gap-3 rounded-xl border-2 border-dashed border-brass bg-accent p-4 sm:p-5">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink" />
        <div className="text-sm">
          <p className="font-semibold">SZKIC – dokument do uzupełnienia przez prawnika</p>
          <p className="mt-1 text-muted-foreground">
            To robocza struktura dokumentu, a nie obowiązujący tekst. Fragmenty w nawiasach kwadratowych wymagają
            uzupełnienia, a całość weryfikacji prawnej przed publikacją.
          </p>
        </div>
      </div>
      <h1 className="mt-8 font-serif text-4xl font-semibold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Wersja robocza: {version}</p>
      <ol className="mt-10 space-y-8">
        {sections.map((section, index) => (
          <li key={section.heading}>
            <h2 className="text-xl font-semibold">
              §{index + 1}. {section.heading}
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-muted-foreground marker:text-foreground/60">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </article>
  );
}
