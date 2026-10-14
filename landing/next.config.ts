import type { NextConfig } from "next";

// Strony z tokenem dostępu w adresie: bez cache, bez indeksowania i bez wysyłania adresu
// (a więc tokenu) w nagłówku Referer do linków zewnętrznych.
const tokenPageHeaders = [
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/umowa/:path*", headers: tokenPageHeaders },
      { source: "/zaproszenie/:path*", headers: tokenPageHeaders },
    ];
  },
};

export default nextConfig;
