// Universal Links (iOS) i App Links (Android) dla https-owego fallbacku zaproszeń:
// {LANDING}/zaproszenie/{token} otwiera aplikację, jeśli jest zainstalowana.
// Wszystkie identyfikatory pochodzą z env w runtime; bez nich pliki .well-known zwracają 404.

export const APP_LINK_PATHS = ["/zaproszenie/*"];

const TEAM_ID = /^[A-Z0-9]{10}$/;
const BUNDLE_OR_PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const SHA256_FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function iosAppId(): string | null {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const bundleId = process.env.IOS_BUNDLE_ID?.trim();
  if (!teamId || !bundleId) return null;
  if (!TEAM_ID.test(teamId) || !BUNDLE_OR_PACKAGE.test(bundleId)) {
    console.warn("apple-app-site-association: APPLE_TEAM_ID or IOS_BUNDLE_ID has an invalid format");
    return null;
  }
  return `${teamId}.${bundleId}`;
}

export function androidTarget(): { packageName: string; fingerprints: string[] } | null {
  const packageName = process.env.ANDROID_PACKAGE_NAME?.trim();
  const fingerprints = [
    ...new Set(
      (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || "")
        .split(",")
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean),
    ),
  ];
  if (!packageName || fingerprints.length === 0) return null;
  if (!BUNDLE_OR_PACKAGE.test(packageName) || !fingerprints.every((value) => SHA256_FINGERPRINT.test(value))) {
    console.warn("assetlinks.json: ANDROID_PACKAGE_NAME or ANDROID_SHA256_CERT_FINGERPRINTS has an invalid format");
    return null;
  }
  return { packageName, fingerprints };
}

export const WELL_KNOWN_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=3600",
};
