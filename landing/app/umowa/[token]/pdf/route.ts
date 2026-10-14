import { NextResponse, type NextRequest } from "next/server";

import { apiBaseUrl, clientHeaders } from "@/core/api/backend";
import { isValidToken } from "@/core/token";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };

// Pobranie PDF zaakceptowanej umowy przez serwer landingu (backend nie jest wystawiony pod domeną landingu).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidToken(token)) return new NextResponse("Nie znaleziono", { status: 404, headers: NO_STORE });

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBaseUrl()}/public/documents/${encodeURIComponent(token)}/pdf`, {
      headers: { Accept: "application/pdf", ...(await clientHeaders()) },
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    console.error("Document PDF request failed:", error instanceof Error ? error.name : "unknown error");
    return new NextResponse("Usługa chwilowo niedostępna", { status: 502, headers: NO_STORE });
  }

  if (!upstream.ok || !upstream.body) {
    // 409 = PDF dostępny dopiero po akceptacji; wracamy na stronę dokumentu, która pokaże stan.
    if (upstream.status === 409 || upstream.status === 410) {
      // Względny Location: za proxy request.url wskazuje wewnętrzny adres kontenera.
      return new NextResponse(null, { status: 303, headers: { ...NO_STORE, Location: `/umowa/${encodeURIComponent(token)}` } });
    }
    if (upstream.status === 429) {
      return new NextResponse("Zbyt wiele prób. Spróbuj ponownie za kilka minut.", {
        status: 429,
        headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8", ...(upstream.headers.get("retry-after") ? { "Retry-After": upstream.headers.get("retry-after")! } : {}) },
      });
    }
    return new NextResponse("Nie znaleziono dokumentu", { status: upstream.status === 404 ? 404 : 502, headers: NO_STORE });
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      ...NO_STORE,
      "Content-Type": "application/pdf",
      "Content-Disposition": upstream.headers.get("content-disposition") || 'attachment; filename="umowa.pdf"',
      ...(upstream.headers.get("content-length") ? { "Content-Length": upstream.headers.get("content-length")! } : {}),
    },
  });
}
