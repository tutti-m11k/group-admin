"use client";

import { RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function InvitationError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
      <div role="alert" className="rounded-2xl border bg-card p-5 sm:p-6">
        <h1 className="text-lg font-semibold">Nie udało się wczytać zaproszenia</h1>
        <p className="mt-1 text-muted-foreground">Usługa jest chwilowo niedostępna. Spróbuj ponownie za chwilę.</p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => reset()}>
          <RotateCw aria-hidden="true" />
          Spróbuj ponownie
        </Button>
      </div>
    </div>
  );
}
