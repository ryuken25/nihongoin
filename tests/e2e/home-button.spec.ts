import { expect, test } from "@playwright/test";

import { answerAndContinue, expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

for (const width of [360, 1280]) {
  test(`tombol beranda ada di semua halaman lebar ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seedCompletedGuest(page);
    const home = page.getByRole("link", { name: "Kembali ke beranda" });
    for (const path of [
      "/latihan", "/ujian", "/ujian/simulasi", "/aku", "/tentang", "/privasi", "/masuk", "/halaman-yang-tidak-ada",
      "/belajar/n5/baru-sampai/belanja-konbini", "/belajar/n5/baru-sampai/belanja-konbini/materi",
    ]) {
      await page.goto(path);
      await expect(home, path).toBeInViewport();
      await expectNoHorizontalOverflow(page);
    }
    await home.click();
    await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
    await expect(home).toHaveCount(0);
  });
}

test("latihan yang ditinggal lewat tombol beranda bisa dilanjutkan sampai hasil", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seedCompletedGuest(page, {
    activeSession: {
      id: "sesi-beranda",
      seed: "sesi-beranda",
      exam: "n5",
      questionIds: ["n5-konbini-001", "n5-konbini-002"],
      currentIndex: 0,
      answers: {},
      startedAt: "2026-01-10T08:00:00.000Z",
      firstPractice: false,
    },
  });
  await page.goto("/latihan/sesi");
  const home = page.getByRole("link", { name: "Kembali ke beranda" });
  await answerAndContinue(page);
  await expect(page.locator('[data-question-id="n5-konbini-002"]')).toBeVisible();
  await home.click();
  await expect(page.getByRole("heading", { name: "Sesi masih tersimpan" })).toBeVisible();
  await page.getByRole("button", { name: /Lanjutkan sesi/ }).click();
  await expect(page.locator('[data-question-id="n5-konbini-002"]')).toBeVisible();
  await answerAndContinue(page);
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await home.click();
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
});
