import { defineConfig } from "@playwright/test";

/**
 * Playwright config — iPad-landscape viewport.
 *
 * The viewport is set explicitly (1194x834, iPad Pro 11" landscape) rather
 * than via a named device so the layout assertions in the e2e suite are
 * deterministic regardless of the Playwright device registry version.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    // Pre-seed localStorage so the onboarding screen is bypassed in e2e —
    // the onboarding flow itself is covered by the unit tests.
    storageState: "./e2e/.storage-state.json",
  },
  projects: [
    {
      name: "ipad-landscape",
      use: {
        viewport: { width: 1194, height: 834 },
        hasTouch: true,
        isMobile: false,
        defaultBrowserType: "chromium",
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
