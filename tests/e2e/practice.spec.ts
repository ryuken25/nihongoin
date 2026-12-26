import { expect, test } from "@playwright/test";

import {
  answerAndContinue,
  answerAndContinueWithKeyboard,
  finishFirstPractice,
  startBasicOnboarding,
  waitForProgressSaved,
} from "./helpers";

test("tamu menyelesaikan sambutan sampai latihan pertama", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await expect(page).toHaveURL(/\/belajar$/);
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  await expect(page.getByText(/5 soal dijawab/)).toBeVisible();
});

test("tamu menutup lalu melanjutkan onboarding dan sesi latihan", async ({ context }) => {
  test.setTimeout(60000);
  let page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "10 menit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mulai dari mana?" })).toBeVisible();
  await waitForProgressSaved(page);
  await page.close();

  page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mulai dari mana?" })).toBeVisible();
  await page.getByRole("button", { name: /Mulai dari dasar/ }).click();
  await answerAndContinue(page);
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
  await waitForProgressSaved(page);
  await page.close();

  page = await context.newPage();
  await page.goto("/latihan/sesi");
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
  for (let index = 0; index < 4; index += 1) {
    await expect(page.getByText(`Soal ${index + 2} dari 5`, { exact: true })).toBeVisible();
    await answerAndContinue(page);
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /dari 5 benar/ })).toBeVisible();
});

test("seluruh sesi latihan dapat diselesaikan dengan keyboard saja", async ({ page }) => {
  await startBasicOnboarding(page);
  for (let index = 0; index < 5; index += 1) {
    await answerAndContinueWithKeyboard(page);
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /dari 5 benar/ })).toBeVisible();
});

test("audio development memakai penanda dan inisial tanpa transkrip sebelum dicek", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await page.goto("/latihan");
  await page.getByLabel("Jenis soal").selectOption("listening_quick_response");
  await page.getByRole("button", { name: "Mulai latihan" }).click();

  await expect(page.getByText(/Placeholder audio development/)).toBeVisible();
  await expect(page.getByLabel("Inisial Misaki")).toBeVisible();
  await expect(page.getByText("Transkrip dan bacaan audio")).toHaveCount(0);
  await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await expect(page.getByText("Transkrip dan bacaan audio")).toBeVisible();
  await page.getByRole("button", { name: "Lihat hasil" }).click();
  await expect(page.getByRole("heading", { name: /dari 1 benar/ })).toBeVisible();
});
