import { expect, test } from "@playwright/test";

import { finishFirstPractice, startBasicOnboarding, pickStop } from "./helpers";

const baseURL = `http://127.0.0.1:${Number(process.env.E2E_PORT ?? 3100) + 1}`;

test.use({ extraHTTPHeaders: { Origin: baseURL } });

async function finishOnboarding(page: Parameters<typeof startBasicOnboarding>[0]) {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
}

test("ujian tanpa soal tidak menampilkan tombol mulai dan API menjelaskan galatnya", async ({ page }) => {
  await finishOnboarding(page);
  await pickStop(page, "Pilih ujian", "jft");
  await expect(page.getByRole("button", { name: /^Pilih ujian/ })).toHaveAttribute("data-value", "jft");
  await page.goto("/ujian");
  await expect(page.getByText("Masih disiapkan", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mulai simulasi mini" })).toHaveCount(0);

  const response = await page.request.post("/api/mock/session", { data: { exam: "jft" } });
  expect(response.status()).toBe(503);
  expect(await response.json()).toMatchObject({
    code: "CONTENT_UNAVAILABLE",
    message: "Simulasi belum tersedia",
  });

  await page.goto("/ujian/simulasi");
  await expect(page.getByText("Masih disiapkan", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mulai simulasi", exact: true })).toHaveCount(0);
});

test("satu ujian dengan soal tetap dapat dimulai ketika ujian lain kosong", async ({ page }) => {
  await finishOnboarding(page);
  await page.goto("/ujian");
  await expect(page.getByRole("button", { name: "Mulai simulasi mini" })).toBeVisible();

  const response = await page.request.post("/api/mock/session", { data: { exam: "n5" } });
  expect(response.status()).toBe(200);
  const body = await response.json() as { exam: string; totalQuestionCount: number };
  expect(body).toMatchObject({ exam: "n5", totalQuestionCount: 12 });
});
