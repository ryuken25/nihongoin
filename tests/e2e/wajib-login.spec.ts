import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { e2eBaseURL, finishFirstPractice, startBasicOnboarding, waitForProgressSaved, withLogin } from "./helpers";

const logFile = path.join(process.cwd(), "test-results", "development-email.log");
const newEmail = (name: string) => `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;

test.use({ extraHTTPHeaders: { Origin: e2eBaseURL } });

const emailField = (page: Page) => page.getByLabel("Alamat email");

async function signInHere(page: Page, email: string) {
  await emailField(page).fill(email);
  await page.getByRole("button", { name: "Kirim tautan masuk" }).click();
  await expect(page.getByText(/Email sudah dikirim/)).toBeVisible();
  let code = "";
  await expect.poll(async () => {
    const log = await readFile(logFile, "utf8").catch(() => "");
    const line = log.split(/\r?\n/).filter((entry) => entry.includes(`to=${email} `)).at(-1) ?? "";
    code = /code=(\d{6})/.exec(line)?.[1] ?? "";
    return code;
  }).toMatch(/^\d{6}$/);
  await page.getByRole("textbox", { name: "Kode 6 angka", exact: true }).fill(code);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

test("situs langsung membuka layar masuk dan isi app tertutup", async ({ page }) => {
  for (const url of ["/", "/belajar", "/latihan", "/latihan/sesi", "/menulis", "/ujian", "/ujian/simulasi", "/aku"]) {
    await page.goto(url);
    await expect(emailField(page), url).toBeVisible();
    await expect(page.getByRole("link", { name: "Belajar", exact: true }), url).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(url);
  }
  await expect(page.getByRole("link", { name: /tanpa akun/ })).toHaveCount(0);
  for (const [url, title] of [["/tentang", "Tentang Nihongoin"], ["/privasi", /privasi/i], ["/hapus-akun", "Hapus akun Nihongoin"]] as const) {
    await page.goto(url);
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  }
});

test("pengguna baru masuk lalu langsung memilih ujian", async ({ page }) => {
  await page.goto("/");
  await signInHere(page, newEmail("baru"));
  await expect(page.getByRole("radio", { name: /JLPT N5/ }).or(page.getByRole("button", { name: /JLPT N5/ })).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Mulai belajar" })).toHaveCount(0);
});

test("progres lama di perangkat ikut masuk ke akun, lalu keluar menutup app lagi", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await waitForProgressSaved(page);

  await withLogin(page);
  await page.goto("/menulis");
  await expect(page.getByText(/Progres di perangkat ini ikut masuk/)).toBeVisible();
  await signInHere(page, newEmail("lama"));
  await expect(page.getByRole("link", { name: "Belajar", exact: true }).first()).toBeVisible({ timeout: 20_000 });
  expect(new URL(page.url()).pathname).toBe("/menulis");
  await expect.poll(async () => {
    const response = await page.request.get("/api/account/export");
    return (await response.json() as { progress: { attempts: unknown[] } }).progress.attempts.length;
  }).toBe(5);

  // Internet putus: perangkat yang pernah masuk tetap terbuka.
  await page.goto("/belajar");
  await expect(page.getByRole("link", { name: "Belajar", exact: true }).first()).toBeVisible();
  await page.route("**/api/auth/session", (route) => route.abort());
  await page.reload();
  await page.waitForResponse(() => true, { timeout: 1000 }).catch(() => undefined);
  await expect(page.getByRole("link", { name: "Belajar", exact: true }).first()).toBeVisible();
  await expect(emailField(page)).toHaveCount(0);
  await page.unroute("**/api/auth/session");

  // Sesi login habis: harus masuk lagi, progres di perangkat tidak hilang.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.goto("/belajar");
  await expect(emailField(page)).toBeVisible();
  await expect(page.getByText(/Kamu perlu masuk lagi/)).toBeVisible();
  await page.context().addCookies(cookies);

  await page.goto("/aku");
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page.getByText(/Kamu sudah keluar/)).toBeVisible();
  await page.goto("/belajar");
  await expect(emailField(page)).toBeVisible();
});
