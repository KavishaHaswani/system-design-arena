import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end configuration.
 *
 * Run `npx playwright install chromium` once, then `npm run e2e`.
 * In a network-restricted environment the browser download can fail; the unit
 * and component suites still cover the same logic (see README "Tests").
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
