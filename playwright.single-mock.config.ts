import { defineConfig } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/mock-availability.spec.ts",
  globalSetup: "./tests/e2e/single-mock-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3101",
    headless: true,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3101",
    url: "http://127.0.0.1:3101/dev/komponen",
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      DB_CLIENT: "pglite",
      AUTH_SECRET: "development-only-test-secret-32-characters",
      EMAIL_MODE: "development",
      AUTH_DEV_LOG_FILE: "development-email.log",
      NIHONGOIN_TEST_MOCK_CONTENT_DIR: "test-results/mock-single",
    },
  },
});
