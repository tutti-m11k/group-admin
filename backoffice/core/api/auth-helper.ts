// No-op kept only so existing login/logout-boundary call sites don't need touching. There used
// to be a real client-side session cache here — gone now because the thing it cached,
// session.user.accessToken, no longer exists on the client (see core/config/auth.ts).
export function invalidateClientSessionCache() {}

/**
 * Returns Authorization headers for fetchAPI() — server-side only. On the client this always
 * returns {} without ever calling getSession(): the real access token is deliberately never
 * exposed there. Client-side authenticated /api/* calls instead rely on the browser
 * automatically sending its httpOnly NextAuth session cookie, which app/api/[...path]/route.ts
 * (core/api/api-proxy.ts) reads server-side via getToken() and attaches as the real
 * Authorization header. Mirrors frontend/core/api/auth-helper.ts.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
    if (typeof window !== "undefined") {
        return {};
    }

    let token: string | null = null;
    try {
        const [{ getServerSession }, { serverAuthOptions }] = await Promise.all([
            import("next-auth/next"),
            import("@/core/config/auth"),
        ]);
        const session: any = await getServerSession(serverAuthOptions);
        token = session?.user?.accessToken || null;
    } catch {
        token = null;
    }

    if (!token) return {};
    return { Authorization: `Bearer ${token}` };
}
