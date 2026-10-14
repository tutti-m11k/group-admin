import Link from "next/link";

import { Logo } from "@/components/logo";
import { ADMIN_PANEL_URL, PRODUCT_NAME } from "@/core/site";

const COLUMNS = [
  {
    title: "Produkt",
    links: [
      { href: "/#funkcje", label: "Funkcje" },
      { href: "/#cennik", label: "Cennik" },
      { href: "/#faq", label: "Najczęstsze pytania" },
      { href: "/rejestracja", label: "Załóż konto organizacji" },
    ],
  },
  {
    title: "Dla muzyków",
    links: [{ href: "/dla-muzykow", label: "Aplikacja mobilna" }],
  },
  {
    title: "Informacje prawne",
    links: [
      { href: "/regulamin", label: "Regulamin" },
      { href: "/polityka-prywatnosci", label: "Polityka prywatności" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-card print:hidden">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">
            Planowanie obsady, angaże, umowy i nuty dla organizacji muzycznych w jednym miejscu.
          </p>
          <p className="text-sm">
            <a href={`${ADMIN_PANEL_URL}/login`} className="font-medium text-primary underline-offset-4 hover:underline">
              Logowanie do panelu organizacji
            </a>
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-semibold">{column.title}</h2>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-muted-foreground hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} {PRODUCT_NAME}. Nazwa produktu jest robocza.
        </p>
      </div>
    </footer>
  );
}
