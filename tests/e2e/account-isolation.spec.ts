import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { e2eBaseURL, finishFirstPractice, startBasicOnboarding, waitForProgressSaved, withLogin } from "./helpers";

const logFile = path.join(process.cwd(), "test-results", "development-email.log");
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const emailA = `account-a-${suffix}@example.test`;
const emailB = `account-b-${suffix}@example.test`;
const email401 = `account-401-${suffix}@example.test`;
const emailMockA = `mock-a-${suffix}@example.test`;
const emailMockB = `mock-b-${suffix}@example.test`;

test.use({ extraHTTPHeaders: { Origin: e2eBaseURL } });

async function login(page: Page, email: string) {
  await withLogin(page);
  await page.goto("/masuk?next=/aku");
  await page.getByLabel("Alamat email").fill(email);
  await page.getByRole("button", { name: "Kirim tautan masuk" }).click();
  await expect(page.getByText(/Email sudah dikirim/)).toBeVisible();
  let code: string | null = null;
  await expect.poll(async () => {
    try {
      const log = await readFile(logFile, "utf8");
      const line = log.split(/\r?\n/).filter((entry) => entry.includes(`to=${email} `)).at(-1);
      code = line ? /code=(\d{6})/.exec(line)?.[1] ?? null : null;
    } catch {
      code = null;
    }
    return code;
  }).toMatch(/^\d{6}$/);
  await page.getByRole("textbox", { name: "Kode 6 angka", exact: true }).fill(code!);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/aku$/);
  await expect(page.getByText("Progres tersimpan di akun.", { exact: true })).toBeVisible({ timeout: 20_000 });
}

test("progres A tidak terkirim atau tergabung ke B pada perangkat yang sama", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await waitForProgressSaved(page);
  await login(page, emailA);
  expect((await (await page.request.get("/api/account/export")).json() as { progress: { attempts: unknown[] } }).progress.attempts).toHaveLength(5);

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kirim tautan masuk" })).toBeVisible();
  await login(page, emailB);

  const exportedB = await (await page.request.get("/api/account/export")).json() as { progress: { attempts: unknown[] } };
  expect(exportedB.progress.attempts).toHaveLength(0);
  const progress = page.getByRole("region", { name: "Progres latihan" });
  await expect(progress.getByText("0", { exact: true }).first()).toBeVisible();
  await expect(progress.getByText("5", { exact: true })).toHaveCount(0);
});

test("sinkron 401 mengembalikan status akun ke keluar", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await login(page, email401);
  await page.route("**/api/progress/sync", async (route) => {
    await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ message: "Masuk ke akun terlebih dahulu" }) });
  });
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByRole("button", { name: "Kirim tautan masuk" })).toBeVisible();
  await expect(page.getByText("Masuk sebagai", { exact: false })).toHaveCount(0);
});

test("A membuat simulasi, keluar, lalu B tidak bisa membuka sesi A dengan cookie lama", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await login(page, emailMockA);
  const created = await page.request.post("/api/mock/session", { data: { exam: "n5" } });
  expect(created.ok()).toBe(true);
  const session = await created.json() as { questions: Array<{ id: string }> };
  const oldCookies = (await page.context().cookies())
    .filter((cookie) => cookie.name === "nihongoin_mock_owner" || cookie.name === "nihongoin_mock_session");
  expect(oldCookies).toHaveLength(2);

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kirim tautan masuk" })).toBeVisible();
  expect((await page.context().cookies()).some((cookie) => cookie.name.startsWith("nihongoin_mock_"))).toBe(false);

  await login(page, emailMockB);
  await page.context().addCookies(oldCookies.map((cookie) => ({
    name: cookie.name,
    value: cookie.value,
    url: e2eBaseURL,
    httpOnly: true,
    sameSite: "Strict",
  })));
  const questionId = session.questions[0]!.id;
  const responses = await Promise.all([
    page.request.get("/api/mock/session"),
    page.request.patch("/api/mock/session", { data: { type: "answer", questionId, choiceIndex: 0 } }),
    page.request.get(`/api/mock/audio/${questionId}`),
  ]);
  expect(responses.map((response) => response.status())).toEqual([404, 404, 404]);
  expect((await responses[0]!.json()).code).toBe("SESSION_NOT_FOUND");

  const logoutAll = await page.request.post("/api/auth/logout-all", { data: {} });
  expect(logoutAll.ok()).toBe(true);
  expect((await page.context().cookies()).some((cookie) => cookie.name.startsWith("nihongoin_mock_"))).toBe(false);
});
