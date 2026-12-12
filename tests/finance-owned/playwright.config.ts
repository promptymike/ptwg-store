import { defineConfig, devices } from "@playwright/test";

// Run against a clean local production build without any external Supabase credentials.
const local = "http://127.0.0.1";
const server = (port: number, rollback = false) => ({
  command: `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${port}`,
  cwd: process.cwd(),
  url: `${local}:${port}/manifest.webmanifest`,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: local + ":34179",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test",
    SUPABASE_SECRET_KEY: "local-tests-only",
    FINANCE_OWNED_V2_ENABLED: rollback ? "false" : "",
    NEXT_TELEMETRY_DISABLED: "1",
  },
});

export default defineConfig({
  testDir: ".",
  testMatch: "finance.spec.ts",
  workers: 1,
  reporter: "line",
  use: { baseURL: local + ":34177", screenshot: "only-on-failure", timezoneId: "Europe/Warsaw" },
  webServer: [server(34177), server(34178, true)],
  projects: [
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile-390", use: { ...devices["Pixel 5"], viewport: { width: 390, height: 844 } } },
    { name: "webkit-390", use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
  ],
});
