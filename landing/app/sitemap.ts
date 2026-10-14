import type { MetadataRoute } from "next";

import { SITE_URL } from "@/core/site";

// Szkice regulaminu i polityki prywatności są celowo pominięte (noindex do czasu weryfikacji prawnej).
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/rejestracja`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/dla-muzykow`, lastModified, changeFrequency: "monthly", priority: 0.8 },
  ];
}
