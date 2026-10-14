"use client";

import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // getAuthHeaders() no longer calls getSession() client-side (see core/api/auth-helper.ts),
  // which used to incidentally keep the access token refreshed on every fetchAPI() call.
  // refetchInterval replaces that with NextAuth's own supported polling mechanism — 5 minutes
  // comfortably clears the 60s-before-expiry refresh check in core/config/auth.ts's jwt().
  return <NextAuthSessionProvider refetchInterval={300}>{children}</NextAuthSessionProvider>;
}
