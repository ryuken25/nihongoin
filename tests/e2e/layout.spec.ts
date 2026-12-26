import { expect, test } from "@playwright/test";

import {
  expectNoHorizontalOverflow,
  finishFirstPractice,
} from "./helpers";

for (const width of [360, 1280]) {
  test(`tidak ada geser samping di lebar ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/dev/komponen");
    await expect(
      page.getByRole("heading", { name: "Komponen dan contoh soal" }),
    ).toBeVisible();

    for (const label of [
      "Teks",
      "Bacaan bersama",
      "Susun kalimat",
      "Gambar",
      "Audio",
    ]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }

    const sizes = await page.evaluate(() => ({
      documentScrollWidth: document.documentElement.scrollWidth,
      documentClientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
    }));

    expect(sizes.documentScrollWidth).toBeLessThanOrEqual(
      sizes.documentClientWidth,
    );
    expect(sizes.bodyScrollWidth).toBeLessThanOrEqual(sizes.documentClientWidth);
  });
}

for (const width of [360, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`halaman utama tanpa geser samping ${width}px tema ${theme}`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Mulai belajar" })).toBeVisible();
      await page.evaluate((selectedTheme) => {
        document.documentElement.dataset.theme = selectedTheme;
      }, theme);
      await expectNoHorizontalOverflow(page);

      await page.getByRole("button", { name: "Mulai belajar" }).click();
      await page.getByRole("button", { name: "JLPT N5" }).click();
      await page.getByRole("button", { name: "5 menit", exact: true }).click();
      await page.getByRole("button", { name: /Mulai dari dasar/ }).click();
      await finishFirstPractice(page);
      await page.getByRole("button", { name: "Kembali ke Belajar" }).click();

      if (theme === "dark") {
        await page.goto("/aku");
        await page.getByRole("button", { name: "Gelap", exact: true }).click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      const pages = [
        ["/belajar", "Mau belajar apa hari ini?"],
        ["/latihan", "Atur latihan"],
        ["/ujian", "Simulasi dan format ujian"],
        ["/aku", "Progres dan pengaturan"],
      ] as const;
      for (const [path, heading] of pages) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: heading })).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expectNoHorizontalOverflow(page);
      }

      await page.goto("/latihan");
      await page.getByRole("button", { name: "Mulai latihan" }).click();
      await expect(page.getByRole("button", { name: "Cek jawaban" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
      await page.getByRole("button", { name: "Cek jawaban" }).click();
      await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }
}
