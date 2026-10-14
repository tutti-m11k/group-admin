"use server";

import { redirect } from "next/navigation";

import { backendFetch } from "@/core/api/backend";
import type { PublicDocumentOut } from "@/core/api/types";
import { isValidToken } from "@/core/token";

export type DecisionState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors: Partial<Record<"full_name" | "position" | "confirm" | "reason", string>>;
      values: { full_name?: string; position?: string; reason?: string };
    };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function documentPath(token: string) {
  return `/umowa/${encodeURIComponent(token)}`;
}

function failure(status: number, values: Extract<DecisionState, { status: "error" }>["values"]): DecisionState {
  if (status === 429) {
    return { status: "error", message: "Zbyt wiele prób. Spróbuj ponownie za kilka minut.", fieldErrors: {}, values };
  }
  return {
    status: "error",
    message: "Nie udało się zapisać decyzji. Spróbuj ponownie za chwilę.",
    fieldErrors: {},
    values,
  };
}

export async function acceptDocument(token: string, _prev: DecisionState, formData: FormData): Promise<DecisionState> {
  if (!isValidToken(token)) redirect("/umowa/nieznany");
  const values = { full_name: text(formData, "full_name"), position: text(formData, "position") };
  const fieldErrors: Extract<DecisionState, { status: "error" }>["fieldErrors"] = {};
  if (values.full_name.length < 3) fieldErrors.full_name = "Podaj imię i nazwisko osoby akceptującej.";
  if (values.full_name.length > 200) fieldErrors.full_name = "Imię i nazwisko jest za długie.";
  if (values.position.length > 200) fieldErrors.position = "Nazwa stanowiska jest za długa.";
  if (formData.get("confirm") !== "on") fieldErrors.confirm = "Zaznacz oświadczenie, aby zaakceptować umowę.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Uzupełnij wymagane pola.", fieldErrors, values };
  }

  const result = await backendFetch<PublicDocumentOut>(`/public/documents/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    json: { full_name: values.full_name, position: values.position || null, confirm: true },
  });
  // 404/409/410: dokument nie istnieje, jest już rozpatrzony albo wygasł; strona pokaże aktualny stan.
  if (result.ok || [404, 409, 410].includes(result.status)) redirect(documentPath(token));
  if (result.status === 422) {
    const fields = Array.isArray(result.detail)
      ? result.detail.map((item: { loc?: unknown[] }) => item?.loc?.[item.loc.length - 1])
      : [];
    const fieldErrors: Extract<DecisionState, { status: "error" }>["fieldErrors"] = {};
    if (fields.includes("confirm")) fieldErrors.confirm = "Zaznacz oświadczenie, aby zaakceptować umowę.";
    if (fields.includes("position")) fieldErrors.position = "Nazwa stanowiska jest za długa.";
    if (fields.includes("full_name") || Object.keys(fieldErrors).length === 0) {
      fieldErrors.full_name = "Podaj imię i nazwisko osoby akceptującej.";
    }
    return { status: "error", message: "Sprawdź wprowadzone dane.", fieldErrors, values };
  }
  return failure(result.status, values);
}

export async function rejectDocument(token: string, _prev: DecisionState, formData: FormData): Promise<DecisionState> {
  if (!isValidToken(token)) redirect("/umowa/nieznany");
  const values = { reason: text(formData, "reason") };
  if (values.reason.length > 2000) {
    return {
      status: "error",
      message: "Skróć uzasadnienie.",
      fieldErrors: { reason: "Maksymalnie 2000 znaków." },
      values,
    };
  }
  const result = await backendFetch<PublicDocumentOut>(`/public/documents/${encodeURIComponent(token)}/reject`, {
    method: "POST",
    json: { reason: values.reason || null },
  });
  if (result.ok || [404, 409, 410].includes(result.status)) redirect(documentPath(token));
  return failure(result.status, values);
}
