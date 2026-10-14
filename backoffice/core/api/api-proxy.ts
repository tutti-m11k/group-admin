import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

// Must match core/config/auth.ts's cookies.sessionToken.name.
const SESSION_COOKIE_NAME = "next-auth.session-token.group-admin-backoffice";

// Two different backends behind one /api/backoffice/* surface. API_URL (the same one
// core/config/auth.ts uses for login/refresh) is Backoffice's own dedicated control-plane
// backend — the tenant registry, AI-credit "Salda kredytów" dial, dashboard stats/health,
// support tickets, and announcements all live there now, each fanning out to every real
// tenant's own backend server-to-server (X-Internal-Secret) where the underlying data is
// actually per-tenant (platform_dashboard_router.py / platform_tickets_router.py). Only the AI
// credit *requests/logs* tabs and quick-edit-style single-tenant views still go straight to one
// real tenant's own backend (TENANT_MODULES_API_URL) — not yet generalized. One session works on
// both backends deliberately share an access-token signing key when a legacy modules bridge is set.
const CONTROL_PLANE_PATH_PREFIXES = [
    "/backoffice/tenants",
    "/backoffice/dashboard",
    "/backoffice/tickets",
    "/backoffice/announcements",
    "/backoffice/team",
    "/backoffice/audit-log",
    "/backoffice/document-templates",
    "/backoffice/documents",
];

function isControlPlanePath(backendPath: string): boolean {
    return CONTROL_PLANE_PATH_PREFIXES.some((prefix) => backendPath.startsWith(prefix));
}

function getBackendApiUrl(backendPath: string): string {
    const defaultApiUrl = process.env.NODE_ENV === "production" ? "http://backend:8000/api" : "http://127.0.0.1:8000/api";
    const controlPlaneUrl = process.env.API_URL || defaultApiUrl;
    if (isControlPlanePath(backendPath)) return controlPlaneUrl;
    // Falls back to the control-plane backend itself when no legacy_tenant bridge is configured
    // for this environment (PROD, today) — it simply doesn't mount these routes, so the request
    // 404s cleanly and the page shows its normal fetchAPI error state instead of the proxy
    // needing its own special-cased failure path.
    return process.env.TENANT_MODULES_API_URL || controlPlaneUrl;
}

const STRIP_REQUEST_HEADERS = ["host", "connection", "content-length", "cookie"];
const STRIP_RESPONSE_HEADERS = ["content-encoding", "content-length", "transfer-encoding", "connection"];

/**
 * Forwards the incoming request to `${backendPath}` on the FastAPI backend, attaching the real
 * access token — read server-side via getToken() straight off the request's own httpOnly
 * NextAuth session cookie — as an Authorization header, overwriting whatever the client itself
 * may have sent. Mirrors frontend/core/api/api-proxy.ts exactly; see that module's comments for
 * why this can't use next/headers' cookies() instead.
 */
export async function proxyToBackend(req: NextRequest, backendPath: string): Promise<NextResponse> {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET, cookieName: SESSION_COOKIE_NAME });
    const accessToken = (token?.accessToken as string | undefined) ?? null;

    const apiUrl = getBackendApiUrl(backendPath);
    const targetUrl = `${apiUrl}${backendPath}${req.nextUrl.search}`;

    const headers = new Headers(req.headers);
    for (const name of STRIP_REQUEST_HEADERS) headers.delete(name);
    if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
    } else {
        headers.delete("authorization");
    }

    const init: RequestInit & { duplex?: "half" } = {
        method: req.method,
        headers,
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
        init.body = req.body;
        init.duplex = "half";
    }

    const backendRes = await fetch(targetUrl, init as RequestInit);

    const resHeaders = new Headers(backendRes.headers);
    for (const name of STRIP_RESPONSE_HEADERS) resHeaders.delete(name);

    return new NextResponse(backendRes.body, {
        status: backendRes.status,
        statusText: backendRes.statusText,
        headers: resHeaders,
    });
}
