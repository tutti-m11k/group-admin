import Link from "next/link";
import { Menu } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { ADMIN_PANEL_URL, NAV_LINKS, TRIAL_DAYS } from "@/core/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 print:hidden z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Główna nawigacja" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <a href={`${ADMIN_PANEL_URL}/login`}>Zaloguj się</a>
          </Button>
          <Button asChild size="sm">
            <Link href="/rejestracja">
              <span className="sm:hidden">Załóż konto</span>
              <span className="hidden sm:inline">{TRIAL_DAYS} dni za darmo</span>
            </Link>
          </Button>
          {/* Menu mobilne bez JS: natywny <details> działa z klawiatury i czytnikami ekranu. */}
          <details className="group relative md:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md hover:bg-accent [&::-webkit-details-marker]:hidden">
              <Menu aria-hidden="true" className="size-5" />
              <span className="sr-only">Menu</span>
            </summary>
            <nav
              aria-label="Nawigacja mobilna"
              className="absolute right-0 top-11 w-56 rounded-lg border bg-card p-2 shadow-lg"
            >
              <ul>
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="block rounded-md px-3 py-2 text-sm hover:bg-accent">
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a href={`${ADMIN_PANEL_URL}/login`} className="block rounded-md px-3 py-2 text-sm hover:bg-accent">
                    Zaloguj się
                  </a>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
