import { NextResponse } from "next/server";

import { WELL_KNOWN_HEADERS, androidTarget } from "@/core/app-links";

export const dynamic = "force-dynamic";

export function GET() {
  const target = androidTarget();
  if (!target) return new NextResponse("Not Found", { status: 404 });
  const body = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: target.packageName,
        sha256_cert_fingerprints: target.fingerprints,
      },
    },
  ];
  return new NextResponse(JSON.stringify(body), { headers: WELL_KNOWN_HEADERS });
}
