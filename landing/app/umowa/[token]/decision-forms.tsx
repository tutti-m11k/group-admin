"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { DecisionState } from "./actions";

type DecisionAction = (state: DecisionState, formData: FormData) => Promise<DecisionState>;

const idle: DecisionState = { status: "idle" };

function ErrorText({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm text-destructive">
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

function Alert({ state }: { state: DecisionState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "error") ref.current?.focus();
  }, [state]);
  if (state.status !== "error") return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive outline-none"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {state.message}
    </div>
  );
}

// Akcje są bindowane z tokenem w komponencie serwerowym: stabilna referencja jest potrzebna,
// żeby useActionState działał także bez JS (formularz wysłany przed hydratacją).
export function DecisionForms({
  accept,
  reject,
  issuerName,
}: {
  accept: DecisionAction;
  reject: DecisionAction;
  issuerName: string;
}) {
  const [acceptState, acceptAction, accepting] = useActionState(accept, idle);
  const [rejectState, rejectAction, rejecting] = useActionState(reject, idle);
  const errors = acceptState.status === "error" ? acceptState.fieldErrors : {};
  const values = acceptState.status === "error" ? acceptState.values : {};
  const rejectErrors = rejectState.status === "error" ? rejectState.fieldErrors : {};
  const busy = accepting || rejecting;

  return (
    <section aria-labelledby="akceptacja-tytul" className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8 print:hidden">
      <h2 id="akceptacja-tytul" className="font-serif text-2xl font-semibold text-ink">
        Akceptacja umowy
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Akceptacja ma formę dokumentową. Razem z decyzją zapisujemy datę i godzinę, adres IP, informacje o przeglądarce
        oraz skrót treści dokumentu widoczny powyżej.
      </p>

      <form action={acceptAction} noValidate className="mt-6 space-y-5">
        <Alert state={acceptState} />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="full_name">Imię i nazwisko</Label>
            <Input
              id="full_name"
              name="full_name"
              autoComplete="name"
              required
              minLength={3}
              maxLength={200}
              defaultValue={values.full_name}
              aria-invalid={errors.full_name ? true : undefined}
              aria-describedby={errors.full_name ? "full_name-error" : undefined}
              className="h-11 text-base sm:text-sm"
            />
            <ErrorText id="full_name-error">{errors.full_name}</ErrorText>
          </div>
          <div className="space-y-2">
            <Label htmlFor="position">
              Stanowisko <span className="font-normal text-muted-foreground">(opcjonalnie)</span>
            </Label>
            <Input
              id="position"
              name="position"
              autoComplete="organization-title"
              maxLength={200}
              defaultValue={values.position}
              aria-invalid={errors.position ? true : undefined}
              aria-describedby={errors.position ? "position-error" : undefined}
              className="h-11 text-base sm:text-sm"
            />
            <ErrorText id="position-error">{errors.position}</ErrorText>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
            <input
              id="confirm"
              name="confirm"
              type="checkbox"
              required
              aria-invalid={errors.confirm ? true : undefined}
              aria-describedby={errors.confirm ? "confirm-error" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
            />
            <label htmlFor="confirm" className="text-sm leading-relaxed">
              Oświadczam, że zapoznałem/am się z treścią i akceptuję umowę w imieniu organizacji.
            </label>
          </div>
          <ErrorText id="confirm-error">{errors.confirm}</ErrorText>
        </div>

        <Button type="submit" size="lg" isLoading={accepting} disabled={busy} className="h-12 w-full text-base sm:w-auto sm:px-10">
          {!accepting && <Check aria-hidden="true" />}
          Akceptuję
        </Button>
      </form>

      <details className="group mt-8 border-t pt-6">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
          Nie akceptujesz umowy? Odrzuć ją
        </summary>
        <form action={rejectAction} noValidate className="mt-4 space-y-4">
          <Alert state={rejectState} />
          <div className="space-y-2">
            <Label htmlFor="reason">
              Powód odrzucenia <span className="font-normal text-muted-foreground">(opcjonalnie)</span>
            </Label>
            <textarea
              id="reason"
              name="reason"
              rows={4}
              maxLength={2000}
              defaultValue={rejectState.status === "error" ? rejectState.values.reason : undefined}
              aria-invalid={rejectErrors.reason ? true : undefined}
              aria-describedby={`reason-hint${rejectErrors.reason ? " reason-error" : ""}`}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-sm"
            />
            <p id="reason-hint" className="text-xs text-muted-foreground">
              Powód zobaczy {issuerName}. Odrzucenia nie można cofnąć z tej strony.
            </p>
            <ErrorText id="reason-error">{rejectErrors.reason}</ErrorText>
          </div>
          <Button
            type="submit"
            variant="outline"
            isLoading={rejecting}
            disabled={busy}
            className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
          >
            Odrzuć umowę
          </Button>
        </form>
      </details>
    </section>
  );
}
