// Uruchamia E2E landingu na mocku dev (bez prawdziwego backendu):
//   npm run test:e2e                         – stawia własny `next dev` na E2E_PORT (domyślnie 3201)
//   E2E_BASE_URL=http://localhost:3200 npm run test:e2e
//                                             – używa już działającego `npm run dev:mock`
// Next.js nie pozwala na dwa `next dev` w jednym katalogu, więc przy działającym dev serwerze użyj E2E_BASE_URL.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.E2E_PORT || 3201);
const external = process.env.E2E_BASE_URL;
const baseUrl = (external || `http://localhost:${port}`).replace(/\/$/, "");

async function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (response.ok) return true;
    } catch {
      // serwer jeszcze nie wstał
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

let server;
if (!external) {
  const env = {
    ...process.env,
    API_BASE_URL: `${baseUrl}/api/dev-mock`,
    NEXT_TELEMETRY_DISABLED: "1",
    // .well-known musi zwracać 404 bez konfiguracji aplikacji mobilnych.
    APPLE_TEAM_ID: "",
    IOS_BUNDLE_ID: "",
    ANDROID_PACKAGE_NAME: "",
    ANDROID_SHA256_CERT_FINGERPRINTS: "",
  };
  delete env.NODE_ENV;
  server = spawn("npx", ["next", "dev", "-p", String(port)], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let log = "";
  server.stdout.on("data", (chunk) => (log += chunk));
  server.stderr.on("data", (chunk) => (log += chunk));
  server.on("exit", (code) => {
    if (code !== null && code !== 0) console.error(`next dev zakończył się kodem ${code}\n${log.slice(-2000)}`);
  });
  console.log(`E2E: uruchamiam next dev na ${baseUrl} (mock: ${env.API_BASE_URL})`);
}

const stop = () => {
  if (server?.pid) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      // już zakończony
    }
  }
};
process.on("SIGINT", () => {
  stop();
  process.exit(130);
});

const ready = await waitForServer(`${baseUrl}/api/dev-mock/public/invitations/demo`, 120_000);
if (!ready) {
  console.error(`E2E: mock dev nie odpowiada pod ${baseUrl}/api/dev-mock (czy to next dev z API_BASE_URL na mock?)`);
  stop();
  process.exit(1);
}

const tests = spawn(process.execPath, ["--test", "--test-reporter=spec", path.join(root, "e2e", "landing.e2e.test.mjs")], {
  cwd: root,
  env: { ...process.env, E2E_BASE_URL: baseUrl },
  stdio: "inherit",
});
const code = await new Promise((resolve) => tests.on("exit", resolve));
stop();
process.exit(code ?? 1);
