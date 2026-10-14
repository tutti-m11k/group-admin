import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  // `next dev` nie generuje AGENTS.md/CLAUDE.md w katalogu projektu (wspólna praca kilku sesji).
  agentRules: false,
  // No rewrites() here anymore — app/api/[...path]/route.ts (core/api/api-proxy.ts) handles
  // proxying /api/* to the backend now, in every environment (local dev included), and
  // attaches the real auth token server-side instead of relying on the client to send one.
  // The vhost's nginx must route /api/ to this app (not straight to the backend) for that
  // Route Handler to ever run.
};

export default nextConfig;
