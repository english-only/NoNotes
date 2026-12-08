import { defineConfig } from "@playwright/test";

/**
 * Production-mode E2E. The dev config exercises hot reload/dev warnings; this
 * one proves the built worker, CSP, CSRF and network route behavior.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["production.spec.ts"],
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: "list",
  timeout: 90_000,
  use: {
    baseURL: "http://127.0.0.1:3801",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    headless: true,
    navigationTimeout: 30_000,
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
  webServer: {
    command: "npm run build && npx next start -p 3801 -H 127.0.0.1",
    url: "http://127.0.0.1:3801/dashboard",
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      EXTRACT_URL_ENABLED: "true",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
