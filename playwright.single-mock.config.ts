import { defineConfig } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const port = Number(process.env.E2E_PORT ?? 3100) + 1;
if (!Number.isInteger(port) || port < 2 || port > 65535) throw new Error("E2E_PORT harus menyisakan satu port berikutnya");

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/mock-availability.spec.ts",
  globalSetup: "./tests/e2e/single-mock-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    headless: true,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/dev/komponen`,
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
