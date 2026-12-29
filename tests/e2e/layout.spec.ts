import { brand } from "@/config/brand";
import { expect, test } from "@playwright/test";

import {
  expectNoHorizontalOverflow,
  finishFirstPractice,
  seedCompletedGuest, withoutLogin } from "./helpers";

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
    test(`halaman tanpa geser samping ${width}px tema ${theme}`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 900 });
      await withoutLogin(page);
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
        await page.getByRole("button", { name: "Malam", exact: true }).click();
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
        await expect(page.locator("footer")).toBeVisible();
        await expect(page.getByText("Ada masukan?", { exact: false })).toHaveCount(1);
        await expectNoHorizontalOverflow(page);
      }

      await page.goto("/latihan");
      await page.getByRole("button", { name: "Mulai latihan" }).click();
      await expect(page.getByRole("button", { name: "Cek jawaban" })).toBeVisible();
      await expect(page.locator("footer")).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
      await page.getByRole("button", { name: "Cek jawaban" }).click();
      await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }
}

test("footer hanya ada di halaman utama, Tentang, Privasi, dan Hapus akun dengan kontak asli", async ({ page }) => {
  await seedCompletedGuest(page);
  for (const path of ["/tentang", "/privasi", "/hapus-akun"]) {
    await page.goto(path);
    await expect(page.locator("footer")).toContainText("Ada masukan?");
    await expect(page.locator("body")).not.toContainText(".example");
    await expect(page.locator(`a[href^="mailto:${brand.contactEmail}"]`).first()).toBeVisible();
  }

  await page.goto("/belajar/n5/baru-sampai/belanja-konbini");
  await expect(page.getByRole("heading", { name: "Belanja di konbini" })).toBeVisible();
  await expect(page.locator("footer")).toHaveCount(0);
  await page.getByRole("button", { name: "Baca materi dulu" }).click();
  await expect(page.getByRole("link", { name: "Keluar dari materi" })).toBeVisible();
  await expect(page.locator("footer")).toHaveCount(0);
});

test("garis kosong tetap utuh pada lebar ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCompletedGuest(page, {
    activeSession: {
      id: "garis-kosong",
      seed: "garis-kosong",
      exam: "n5",
      questionIds: ["n5-konbini-001"],
      currentIndex: 0,
      answers: {},
      startedAt: "2026-01-10T08:00:00.000Z",
      firstPractice: false,
    },
  });
  await page.goto("/latihan/sesi");
  const blanks = page.locator("[data-sentence-blank]");
  await expect(blanks.first()).toBeVisible();
  for (const blank of await blanks.all()) {
    await expect(blank).toHaveCSS("white-space", "nowrap");
    await expect(blank).toHaveCSS("display", "inline-block");
    expect(await blank.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    })).toBe(1);
  }
});
