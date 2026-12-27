import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { e2eBaseURL, finishFirstPractice, startBasicOnboarding, waitForProgressSaved } from "./helpers";

const email = `playwright-${Date.now()}@example.test`;
const logFile = path.join(process.cwd(), "test-results", "development-email.log");

async function latestCode(): Promise<string | null> {
  try {
    const log = await readFile(logFile, "utf8");
    const line = log.split(/\r?\n/).filter((entry) => entry.includes(`to=${email} `)).at(-1);
    return line ? /code=(\d{6})/.exec(line)?.[1] ?? null : null;
  } catch {
    return null;
  }
}

async function loginWithDevelopmentCode(page: Page) {
  await page.goto("/masuk?next=/aku");
  await page.getByLabel("Alamat email").fill(email);
  await page.getByRole("button", { name: "Kirim kode" }).click();
  await expect(page.getByText(/Kalau alamat itu bisa dipakai/)).toBeVisible();
  let code: string | null = null;
  await expect.poll(async () => {
    code = await latestCode();
    return code;
  }).toMatch(/^\d{6}$/);
  await page.getByRole("textbox", { name: "Kode 6 angka", exact: true }).fill(code!);
  await page.getByRole("button", { name: "Masuk dan gabungkan progres" }).click();
  await expect(page).toHaveURL(/\/aku$/);
  await expect(page.getByText("Progres tersimpan di akun.", { exact: true })).toBeVisible({ timeout: 20_000 });
}

test("login kode development, gabung progres, keluar, dan hapus akun", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await waitForProgressSaved(page);

  await loginWithDevelopmentCode(page);
  await expect(page.getByText(`Masuk sebagai ${email}`)).toBeVisible();
  const exportResponse = await page.request.get("/api/account/export");
  expect(exportResponse.status()).toBe(200);
  const exported = await exportResponse.json() as { progress: { attempts: unknown[] } };
  expect(exported.progress.attempts).toHaveLength(5);

  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page.getByText(/Kamu sudah keluar/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Simpan progres ke akun" })).toBeVisible();

  await loginWithDevelopmentCode(page);
  expect((await page.request.post("/api/mock/session", {
    headers: { Origin: e2eBaseURL },
    data: { exam: "n5" },
  })).ok()).toBe(true);
  await page.getByRole("button", { name: "Hapus akun", exact: true }).click();
  await page.getByLabel("Konfirmasi").fill("HAPUS AKUN");
  await page.getByRole("button", { name: "Ya, hapus akun" }).click();
  await expect(page.getByText(/Akun dan semua datanya sudah dihapus/)).toBeVisible();
  expect((await page.context().cookies()).some((cookie) => cookie.name.startsWith("nihongoin_mock_"))).toBe(false);
  expect((await page.request.get("/api/account/export")).status()).toBe(401);
});
