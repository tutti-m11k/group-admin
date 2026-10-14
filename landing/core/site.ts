// Wartości czytane w czasie budowania (strony są statyczne); w Dockerze przekazywane jako build args.
export const SITE_URL = (process.env.SITE_URL || "http://localhost:3200").replace(/\/$/, "");
export const ADMIN_PANEL_URL = (process.env.ADMIN_PANEL_URL || "http://localhost:3000").replace(/\/$/, "");

export const PRODUCT_NAME = "Group Admin"; // nazwa robocza
export const TRIAL_DAYS = 14;

// Wersja dokumentów prawnych akceptowana przy rejestracji (zapisywana w audycie backendu).
// Zmień przy publikacji finalnego regulaminu i polityki prywatności.
export const TERMS_VERSION = "2026-10-draft";

export const NAV_LINKS = [
  { href: "/#funkcje", label: "Funkcje" },
  { href: "/#dla-kogo", label: "Dla kogo" },
  { href: "/dla-muzykow", label: "Dla muzyków" },
  { href: "/#cennik", label: "Cennik" },
  { href: "/#faq", label: "FAQ" },
];

// Next.js nie scala zagnieżdżonego openGraph między layoutem a stroną, więc podstrony rozwijają ten obiekt.
export const OPEN_GRAPH_DEFAULTS = {
  type: "website" as const,
  locale: "pl_PL",
  siteName: PRODUCT_NAME,
  images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: PRODUCT_NAME }],
};
