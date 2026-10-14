import { MailQuestion } from "lucide-react";

export default function InvitationNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <div role="status" className="flex gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <MailQuestion aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-muted-foreground" />
        <div>
          <h1 className="text-lg font-semibold">Nie znaleziono zaproszenia</h1>
          <p className="mt-1 text-muted-foreground">
            Link jest niepełny albo nieprawidłowy. Otwórz go ponownie bezpośrednio z wiadomości e-mail lub poproś
            organizację o nowe zaproszenie.
          </p>
        </div>
      </div>
    </div>
  );
}
