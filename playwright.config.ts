import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for E2E testing
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Local runs are capped at 2 so parallel suites do not exhaust the machine.
  workers: process.env.CI ? 1 : 2,
  // The web server may be a reused dev server that compiles routes on demand
  // and is shared with parallel suites; generous limits keep cold compiles
  // from flaking (see use.navigationTimeout below).
  timeout: 90_000,
  reporter: [
    ["html", { outputFolder: "playwright-report" }],
    ["list"],
    ...(process.env.CI ? [["github"] as const] : []),
  ],
  use: {
    baseURL: "http://localhost:3000",
    navigationTimeout: 60_000,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        // WebKit has slower JS execution in Playwright, need longer timeouts
        // (navigation already gets the generous global navigationTimeout)
        actionTimeout: 15000,
      },
    },
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    // The e2e env contract. These are merged over process.env, and Next.js
    // never lets a dotenv file override a variable that is already defined —
    // an empty string counts as defined — so real keys in a developer's
    // .env.local cannot leak into the run. The app reads all three with
    // truthiness checks, so "" behaves exactly like unset: no Turnstile
    // widget, verification skipped, and no email is ever sent
    // (e2e/contact.spec.ts asserts the resulting send-failure fallback).
    // EMAIL_FROM / EMAIL_TO are left alone: they are only read once
    // RESEND_API_KEY is truthy.
    // Caveat: this only applies to a server Playwright starts itself. With
    // reuseExistingServer, a server already listening on :3000 keeps its own
    // env.
    env: {
      RESEND_API_KEY: "",
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      // Drops upgrade-insecure-requests from the CSP so WebKit can load
      // assets from http://localhost (see next.config.js)
      E2E_ALLOW_HTTP_ASSETS: "1",
    },
  },
});
