import { expect, test } from "@playwright/test";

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
