import { headers } from "next/headers";

// Adres backendu czytany w runtime (server actions / dynamiczne strony), nie w czasie budowania.
export function apiBaseUrl(): string {
  return (process.env.API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");
}

/**
 * Nagłówki klienta końcowego dla backendu: formularze landingu wołają API z serwera Next.js,
 * więc backend widziałby tylko adres landingu. Backend ufa X-Forwarded-For wyłącznie od
 * adresów prywatnych (sieć dockera), tak jak w /public/organization-signup.
 */
export async function clientHeaders(): Promise<Record<string, string>> {
  const incoming = await headers();
  const ip = incoming.get("x-forwarded-for")?.split(",")[0]?.trim() || incoming.get("x-real-ip") || "";
  return {
    ...(ip ? { "X-Forwarded-For": ip } : {}),
    "User-Agent": incoming.get("user-agent") || "group-admin-landing",
  };
}

export type BackendResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; detail: unknown };

/** Wywołanie backendu bez cache. Nie loguje ścieżki, bo zawiera tokeny dostępu. */
export async function backendFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<BackendResult<T>> {
  const { json, headers: extraHeaders, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...rest,
      headers: {
        Accept: "application/json",
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(await clientHeaders()),
        ...(extraHeaders as Record<string, string> | undefined),
      },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    console.error("Backend request failed:", error instanceof Error ? error.name : "unknown error");
    return { ok: false, status: 0, detail: null };
  }
  const body = await response.json().catch(() => null);
  if (response.ok) return { ok: true, status: response.status, data: body as T };
  return { ok: false, status: response.status, detail: body?.detail ?? null };
}
