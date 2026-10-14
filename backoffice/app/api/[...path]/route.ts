import { NextRequest } from "next/server";
import { proxyToBackend } from "@/core/api/api-proxy";

// Catch-all proxy for the backend API surface. /api/auth/* is not reached here — Next.js
// prefers the more specific /api/auth/[...nextauth] for that whole prefix.
async function handler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
    const { path } = await params;
    return proxyToBackend(req, `/${path.join("/")}`);
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
