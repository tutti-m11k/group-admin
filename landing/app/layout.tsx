import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { OPEN_GRAPH_DEFAULTS, PRODUCT_NAME, SITE_URL, TRIAL_DAYS } from "@/core/site";
import "./globals.css";

const description = `Obsada i wyszukiwarka muzyków, angaże, umowy z akceptacją online, plan dnia, nuty w aplikacji i rozliczenia. Dla filharmonii, orkiestr, teatrów, zespołów i agencji. ${TRIAL_DAYS} dni za darmo.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${PRODUCT_NAME} – zarządzanie obsadą i angażami muzyków`,
    template: `%s | ${PRODUCT_NAME}`,
  },
  description,
  applicationName: PRODUCT_NAME,
  openGraph: {
    ...OPEN_GRAPH_DEFAULTS,
    title: `${PRODUCT_NAME} – zarządzanie obsadą i angażami muzyków`,
    description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${PRODUCT_NAME} – zarządzanie obsadą i angażami muzyków`,
    description,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#1f2440",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className="flex min-h-dvh flex-col antialiased">
        <a
          href="#tresc"
          className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Przejdź do treści
        </a>
        <SiteHeader />
        <main id="tresc" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
