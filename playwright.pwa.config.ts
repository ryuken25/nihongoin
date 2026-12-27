import { defineConfig } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const port = Number(process.env.E2E_PWA_PORT ?? 3102);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("E2E_PWA_PORT harus berupa nomor port yang valid");

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/pwa.spec.ts",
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
    command: `npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/tentang`,
    reuseExistingServer: false,
    timeout: 240000,
    env: {
      DB_CLIENT: "",
      DATABASE_URL: "",
      NIHONGOIN_TEST_MOCK_CONTENT_DIR: "tests/fixtures/mock",
    },
  },
});
