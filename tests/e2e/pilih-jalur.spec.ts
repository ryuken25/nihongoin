import { expect, test } from "@playwright/test";

import { expectNoHorizontalOverflow, pickStop, seedCompletedGuest } from "./helpers";

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
  test(`pindah ujian lewat peta jalur ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await seedCompletedGuest(page);
    await page.goto("/latihan");
    const picker = page.getByRole("button", { name: /^Pilih ujian/ });
    await picker.focus();
    await page.keyboard.press("Enter");
    const map = page.getByRole("dialog", { name: "Pindah jalur ujian" });
    await expect(map.locator('[data-stop="n5"]')).toBeFocused();
    await expect(map.getByRole("listitem")).toHaveCount(7);
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press("Escape");
    await expect(map).toHaveCount(0);
    await expect(picker).toBeFocused();
    await pickStop(page, "Pilih ujian", "jft");
    await expect(picker).toContainText("JFT-Basic");
    await expect(page.getByText("Pilih sendiri soal JFT-Basic yang mau kamu kerjakan.")).toBeVisible();
    await page.reload();
    await expect(picker).toContainText("JFT-Basic");
  });
}

test("jenis soal mengikuti bagian yang dipilih", async ({ page }) => {
  await seedCompletedGuest(page);
  await page.goto("/latihan");
  await pickStop(page, "Jenis soal", "kanji_reading");
  await page.getByRole("button", { name: /^Bagian/ }).click();
  await page.getByRole("dialog").getByRole("listitem").last().getByRole("button").click();
  await expect(page.getByRole("button", { name: /^Jenis soal/ })).toContainText("Semua jenis");
  await expect(page.getByRole("button", { name: "Mulai latihan" })).toBeEnabled();
});
