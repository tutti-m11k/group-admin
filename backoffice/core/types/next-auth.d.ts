import "next-auth";
import "next-auth/jwt";
import type { BackofficeRole } from "@/core/types";

declare module "next-auth" {
  interface Session {
    // Deliberately no accessToken here — the raw backend JWT must never reach client-side JS
    // via useSession()/getSession(). See core/config/auth.ts's session() callback and
    // serverAuthOptions for where the real token still lives.
    error?: string;
    user: {
      id: string;
      email: string;
      name: string;
      role: BackofficeRole;
    };
  }

  interface User {
    id: string;
    role: BackofficeRole;
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    accessTokenExpires?: number;
    role?: BackofficeRole;
    id?: string;
    error?: string;
  }
}
