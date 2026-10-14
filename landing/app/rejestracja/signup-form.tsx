"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/core/utils/cn";

import { signupOrganization, type SignupField, type SignupState } from "./actions";

const initialState: SignupState = { status: "idle" };

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
}

function Field({
  name,
  label,
  hint,
  error,
  optional,
  ...inputProps
}: {
  name: SignupField;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
} & React.ComponentProps<"input">) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(opcjonalnie)</span>}
      </Label>
      <Input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-11 text-base sm:text-sm"
        {...inputProps}
      />
      {hint && (
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="flex items-start gap-1.5 text-sm text-destructive">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signupOrganization, initialState);
  const alertRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  // Przenosimy fokus na komunikat, żeby czytnik ekranu od razu go odczytał.
  useEffect(() => {
    if (state.status === "error") alertRef.current?.focus();
    if (state.status === "success") successRef.current?.focus();
  }, [state]);

  if (state.status === "success") {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <CheckCircle2 aria-hidden="true" className="size-10 text-primary" />
        <h2 ref={successRef} tabIndex={-1} className="mt-4 font-serif text-2xl font-semibold text-ink outline-none">
          Konto organizacji jest gotowe
        </h2>
        <p className="mt-3 text-muted-foreground">
          Organizacja <strong className="text-foreground">{state.organizationName}</strong> ma aktywny okres próbny do{" "}
          <strong className="text-foreground">{formatDate(state.trialEndsAt)}</strong>. Zaloguj się do panelu adresem{" "}
          <strong className="text-foreground">{state.loginEmail}</strong> i hasłem podanym w formularzu.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Wysłaliśmy też wiadomość powitalną z linkiem do panelu.</p>
        <Button asChild size="lg" className="mt-6 h-12 w-full px-6 text-base sm:w-auto">
          <a href={`${state.panelUrl}/login`}>
            Przejdź do panelu organizacji
            <ArrowRight aria-hidden="true" />
          </a>
        </Button>
      </div>
    );
  }

  const errors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" ? state.values : {};

  return (
    <form action={formAction} noValidate className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      {state.status === "error" && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive outline-none"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {state.message}
        </div>
      )}

      <fieldset>
        <legend className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Organizacja</legend>
        <div className="space-y-5">
        <Field
          name="organization_name"
          label="Nazwa organizacji"
          autoComplete="organization"
          required
          minLength={2}
          maxLength={200}
          defaultValue={values.organization_name}
          error={errors.organization_name}
        />
        <Field
          name="city"
          label="Miasto"
          optional
          autoComplete="address-level2"
          maxLength={120}
          defaultValue={values.city}
          error={errors.city}
        />
        </div>
      </fieldset>

      <fieldset className="border-t pt-5">
        <legend className="float-left mb-4 w-full text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Osoba kontaktowa i logowanie
        </legend>
        <div className="clear-both space-y-5">
        <Field
          name="contact_name"
          label="Imię i nazwisko"
          autoComplete="name"
          required
          minLength={2}
          maxLength={200}
          defaultValue={values.contact_name}
          error={errors.contact_name}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            name="email"
            label="E-mail służbowy"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            hint="Będzie loginem do panelu."
            defaultValue={values.email}
            error={errors.email}
          />
          <Field
            name="phone"
            label="Telefon"
            optional
            type="tel"
            autoComplete="tel"
            maxLength={40}
            defaultValue={values.phone}
            error={errors.phone}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            name="password"
            label="Hasło"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            hint="Co najmniej 10 znaków, litery i cyfry."
            error={errors.password}
          />
          <Field
            name="password_confirm"
            label="Powtórz hasło"
            type="password"
            autoComplete="new-password"
            required
            error={errors.password_confirm}
          />
        </div>
        </div>
      </fieldset>

      {/* Honeypot: ukryte przed ludźmi i czytnikami ekranu, wypełniają je boty. */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label htmlFor="website">Strona internetowa (zostaw puste)</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-2 border-t pt-5">
        <div className="flex items-start gap-3">
          <input
            id="accepted_terms"
            name="accepted_terms"
            type="checkbox"
            required
            defaultChecked={state.status === "error" && !errors.accepted_terms}
            aria-invalid={errors.accepted_terms ? true : undefined}
            aria-describedby={errors.accepted_terms ? "accepted_terms-error" : undefined}
            className="mt-0.5 size-5 shrink-0 rounded border-input accent-[var(--primary)]"
          />
          <label htmlFor="accepted_terms" className="text-sm leading-relaxed">
            Akceptuję{" "}
            <Link href="/regulamin" target="_blank" className="font-medium text-primary underline underline-offset-4">
              Regulamin
            </Link>{" "}
            i zapoznałem/-am się z{" "}
            <Link
              href="/polityka-prywatnosci"
              target="_blank"
              className="font-medium text-primary underline underline-offset-4"
            >
              Polityką prywatności
            </Link>
            .
          </label>
        </div>
        {errors.accepted_terms && (
          <p id="accepted_terms-error" className="flex items-start gap-1.5 text-sm text-destructive">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {errors.accepted_terms}
          </p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        isLoading={pending}
        className={cn("h-12 w-full text-base", pending && "cursor-progress")}
      >
        {pending ? "Zakładamy konto…" : "Załóż konto organizacji"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Bez karty płatniczej. Okres próbny startuje od razu po rejestracji.
      </p>
    </form>
  );
}
