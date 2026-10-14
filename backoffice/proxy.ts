import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

// Mirrors components/layout/sidebar.tsx's NAV_ITEMS — kept here too (rather than imported)
// so the gate holds even if someone hits a module URL directly instead of via the sidebar.
const ROUTE_ROLES: Record<string, string[]> = {
  "/dashboard": ["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"],
  "/tenants": ["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"],
  "/support": ["SUPER_ADMIN", "SUPPORT_AGENT"],
  "/announcements": ["SUPER_ADMIN", "SUPPORT_AGENT"],
  "/rbac": ["SUPER_ADMIN"],
};

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: "next-auth.session-token.group-admin-backoffice",
  });

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const section = "/" + pathname.split("/")[1];
  const allowedRoles = ROUTE_ROLES[section];
  if (allowedRoles && !allowedRoles.includes(token.role as string)) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
