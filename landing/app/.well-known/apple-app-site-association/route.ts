import { NextResponse } from "next/server";

import { APP_LINK_PATHS, WELL_KNOWN_HEADERS, iosAppId } from "@/core/app-links";

// Env czytany w runtime (nie w czasie budowania obrazu).
export const dynamic = "force-dynamic";

export function GET() {
  const appId = iosAppId();
  if (!appId) return new NextResponse("Not Found", { status: 404 });
  // "components" (iOS 13+) oraz "appID"/"paths" dla starszych wersji iOS.
  const body = {
    applinks: {
      apps: [],
      details: [
        {
          appIDs: [appId],
          appID: appId,
          paths: APP_LINK_PATHS,
          components: APP_LINK_PATHS.map((path) => ({ "/": path, comment: "Zaproszenia do organizacji" })),
        },
      ],
    },
  };
  return new NextResponse(JSON.stringify(body), { headers: WELL_KNOWN_HEADERS });
}
