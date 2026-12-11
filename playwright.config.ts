import { defineConfig, devices } from "@playwright/test";

// Functional tests run against the web version of the app, served by
// `expo start --web`. That command reads .env.development.local, so the tests
// hit the TEST database, never the main one.
const PORT = Number(process.env.E2E_PORT ?? 8081);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : [["list"], ["html", { open: "never" }]],
  // The first page load waits for Metro to bundle the whole app.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    locale: "fr-FR",
    trace: "retain-on-failure",
    // Lets an environment with its own Chromium build skip `npx playwright install`.
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : undefined,
  },
  projects: [
    // The app is used on phones first: test a narrow screen, then a desktop browser.
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: { CI: "1" },
  },
});
