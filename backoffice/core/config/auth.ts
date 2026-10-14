import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

// Backoffice's own dedicated control-plane backend (DEPLOYMENT_MODE=control_plane) — login and
// token refresh both authenticate against it, not any one tenant's backend. Its own `users`
// table holds the platform team accounts. See
// core/api/api-proxy.ts for how the still-single-tenant-bound legacy modules (AI credit
// *requests* page, tickets, announcements, dashboard) stay reachable with the same session.
const defaultApiUrl = process.env.NODE_ENV === "production" ? "http://backend:8000/api" : "http://127.0.0.1:8000/api";
const apiUrl = process.env.API_URL || defaultApiUrl;

// Dedupe concurrent refreshes against the same refresh token — same rationale as the
// storefront's core/config/auth.ts: several widgets can each trip a 401 at once and
// the backend rotates the refresh token on the first request that lands.
const pendingRefreshes = new Map<string, Promise<any>>();

async function refreshAccessToken(token: any) {
    const key = token.refreshToken;
    const existing = key ? pendingRefreshes.get(key) : undefined;
    if (existing) return existing;

    const promise = (async () => {
        try {
            const response = await fetch(`${apiUrl}/auth/refresh`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ refresh_token: token.refreshToken }),
            });

            const refreshed = await response.json();
            if (!response.ok) throw refreshed;

            return {
                ...token,
                accessToken: refreshed.access_token,
                accessTokenExpires: Date.now() + (refreshed.expires_in || 1800) * 1000,
                refreshToken: refreshed.refresh_token ?? token.refreshToken,
            };
        } catch (error) {
            console.error("Error refreshing backoffice access token:", error);
            return { ...token, error: "RefreshAccessTokenError" };
        } finally {
            if (key) pendingRefreshes.delete(key);
        }
    })();

    if (key) pendingRefreshes.set(key, promise);
    return promise;
}

export const authOptions: NextAuthOptions = {
    providers: [
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) return null;

                try {
                    // Reuses the platform's regular login (auth/router.py) — there is no separate
                    // /backoffice/auth/* endpoint. Every /api/backoffice/* route is gated
                    // server-side by verify_superadmin (auth/dependencies.py).
                    const res = await fetch(`${apiUrl}/auth/login`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            email: credentials.email,
                            password: credentials.password,
                        }),
                    });

                    const data = await res.json();

                    // Mirrors auth/dependencies.py's verify_superadmin accepted-role list exactly
                    // — the legacy seeded account ("admin"/"superadmin") plus the 3 real RBAC
                    // roles the /rbac team-invite flow can hand out (platform_team_router.py).
                    // This used to only accept admin/superadmin, so any SUPPORT_AGENT/FINANCE
                    // invite could never log in (backend 200s, this gate then discarded it as
                    // invalid credentials — looked like a wrong-password 401 to the SuperAdmin
                    // relaying the temp password).
                    const backendRole = String(data?.user?.role || "").toLowerCase();
                    const BACKEND_ROLE_MAP: Record<string, "SUPER_ADMIN" | "SUPPORT_AGENT" | "FINANCE"> = {
                        admin: "SUPER_ADMIN",
                        superadmin: "SUPER_ADMIN",
                        super_admin: "SUPER_ADMIN",
                        support_agent: "SUPPORT_AGENT",
                        finance: "FINANCE",
                    };
                    const role = BACKEND_ROLE_MAP[backendRole];
                    if (res.ok && data.access_token && role) {
                        return {
                            id: data.user.id.toString(),
                            email: data.user.email,
                            name: data.user.email,
                            role,
                            accessToken: data.access_token,
                            refreshToken: data.refresh_token,
                            accessTokenExpires: Date.now() + (data.expires_in || 1800) * 1000,
                        };
                    }
                    return null;
                } catch (error) {
                    console.error("Backoffice login error:", error);
                    return null;
                }
            },
        }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.accessToken = (user as any).accessToken;
                token.refreshToken = (user as any).refreshToken;
                token.accessTokenExpires = (user as any).accessTokenExpires;
                token.role = (user as any).role;
                token.id = user.id;
                return token;
            }

            if (token.accessTokenExpires && Date.now() < (token.accessTokenExpires as number) - 60 * 1000) {
                return token;
            }

            return refreshAccessToken(token);
        },
        async session({ session, token }) {
            if (token) {
                // The real backend JWT deliberately never reaches this session object — it's
                // what useSession()/getSession() hand to client-side JS. Authenticated /api/*
                // calls instead rely on the browser's own (httpOnly) NextAuth session cookie,
                // which app/api/[...path]/route.ts (core/api/api-proxy.ts) reads server-side
                // via getToken() and attaches as the real Authorization header. Trusted
                // server-only code that still needs the raw token uses serverAuthOptions below.
                session.user.role = token.role as any;
                session.user.id = token.id as string;
                (session as any).error = token.error;
            }
            return session;
        },
    },
    events: {
        // Backend trzyma sesje (rotowane refresh tokeny) – wylogowanie musi je unieważnić,
        // inaczej skradziony refresh token działałby do końca swojego TTL.
        async signOut({ token }) {
            if (!token?.refreshToken && !token?.accessToken) return;
            try {
                await fetch(`${apiUrl}/auth/logout`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(token.accessToken ? { Authorization: `Bearer ${token.accessToken}` } : {}),
                    },
                    body: JSON.stringify({ refresh_token: token.refreshToken ?? null }),
                });
            } catch (error) {
                console.error("Backoffice logout error:", error);
            }
        },
    },
    pages: {
        signIn: "/login",
        error: "/login",
    },
    session: {
        strategy: "jwt",
    },
    cookies: {
        sessionToken: {
            // Distinct name from the storefront/admin app's cookie so both can run on
            // sibling subdomains of the same root domain without clobbering each other.
            name: `next-auth.session-token.group-admin-backoffice`,
            options: {
                httpOnly: true,
                sameSite: "lax",
                path: "/",
                secure: process.env.NODE_ENV === "production",
            },
        },
    },
    secret: process.env.NEXTAUTH_SECRET,
};

// Server-only variant — never used by the client-facing useSession()/getSession() (those go
// through the plain authOptions above, via app/api/auth/[...nextauth]/route.ts). For trusted
// server code (Server Components/Actions) that still needs the raw access token and has no
// NextRequest to call next-auth/jwt's getToken() with directly (Route Handlers do — see
// core/api/api-proxy.ts). Mirrors frontend/core/config/auth.ts's serverAuthOptions.
export const serverAuthOptions: NextAuthOptions = {
    ...authOptions,
    callbacks: {
        ...authOptions.callbacks,
        async session({ session, token }) {
            const base = await (authOptions.callbacks!.session as any)({ session, token });
            if (token) (base.user as any).accessToken = token.accessToken;
            return base;
        },
    },
};
