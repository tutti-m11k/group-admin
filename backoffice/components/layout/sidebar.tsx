"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Building2,
  LifeBuoy,
  Megaphone,
  ShieldCheck,
  LogOut,
  FileSignature,
} from "lucide-react";

import { cn } from "@/core/utils/cn";
import type { BackofficeRole } from "@/core/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: BackofficeRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"] },
  { href: "/tenants", label: "Organizacje i płatności", icon: Building2, roles: ["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"] },
  { href: "/document-templates", label: "Szablony umów", icon: FileSignature, roles: ["SUPER_ADMIN", "FINANCE"] },
  { href: "/support", label: "Centrum Wsparcia", icon: LifeBuoy, roles: ["SUPER_ADMIN", "SUPPORT_AGENT"] },
  { href: "/announcements", label: "Ogłoszenia", icon: Megaphone, roles: ["SUPER_ADMIN", "SUPPORT_AGENT"] },
  { href: "/rbac", label: "Uprawnienia i Audit", icon: ShieldCheck, roles: ["SUPER_ADMIN"] },
];

export function Sidebar({ role, name, email }: { role: BackofficeRole; name: string; email: string }) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground font-bold">
          GA
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Group Admin</p>
          <p className="text-xs text-sidebar-foreground/60">Backoffice</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {visibleItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border px-3 py-3">
        <div className="flex items-center gap-2 rounded-md px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold">
            {name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-sidebar-foreground/60">{email}</p>
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="mt-1 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Wyloguj się
        </button>
      </div>
    </aside>
  );
}
