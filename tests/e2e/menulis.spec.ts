import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { expectNoHorizontalOverflow, pickStop, seedCompletedGuest, waitForProgressSaved, withoutLogin } from "./helpers";

const unitFile = (id: string) => JSON.parse(readFileSync(path.join(process.cwd(), "public", "goresan", `${id}.json`), "utf8")) as { characters: Array<{ char: string; strokes: string[] }> };

/** Selesaikan huruf yang tampil dengan tombol contoh, hanya lewat keyboard. */
async function finishCharacterByKeyboard(page: Page) {
  const next = page.getByRole("button", { name: /^(Lanjut|Lihat hasil)$/ });
  const help = page.getByRole("button", { name: "Kasih contoh" });
  for (let count = 0; count < 30; count += 1) {
    if (await next.count()) break;
    if (await help.count() && await help.isEnabled()) {
      await help.focus();
      await page.keyboard.press("Enter");
    }
    await page.waitForTimeout(120);
  }
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
}

test("pilihan ujian membuka peta kana tanpa mengganti ujian", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seedCompletedGuest(page, { onboarding: { exam: "n4" } as never });
  await page.goto("/latihan");
  const picker = page.getByRole("button", { name: /^Pilih ujian/ });
  await expect(picker).toContainText("JLPT N4");
  await pickStop(page, "Pilih ujian", "kana");
  await expect(page).toHaveURL(/\/menulis\/kana$/);
  await expect(page.getByRole("heading", { name: "Hiragana dan katakana" })).toBeVisible();
  await expect(picker).toContainText("Hiragana dan katakana");
  await expect(page.getByRole("link", { name: "Belajar", exact: true })).toHaveAttribute("aria-current", "page");
  await expectNoHorizontalOverflow(page);
  await page.goto("/latihan");
  await expect(picker).toContainText("JLPT N4");
});

test("unit selesai lewat keyboard, dicap, dan capnya tetap ada setelah dimuat ulang", async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCompletedGuest(page);
  await page.goto("/menulis/hiragana-08");
  for (let index = 0; index < 3; index += 1) {
    await page.getByRole("button", { name: "Langsung tiru" }).press("Enter", { timeout: 1500 }).catch(() => undefined);
    await finishCharacterByKeyboard(page);
  }
  for (let index = 0; index < 3; index += 1) await finishCharacterByKeyboard(page);
  await expect(page.getByRole("heading", { name: "やゆよ" })).toBeFocused();
  await expect(page.getByRole("img", { name: /^Stempel menulis やゆよ/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ulangi yang meleset" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await waitForProgressSaved(page);

  await page.goto("/menulis/kana");
  await expect(page.locator('[data-unit="hiragana-08"]')).toContainText("Sudah dicap");
  await page.reload();
  await expect(page.locator('[data-unit="hiragana-08"]')).toContainText("Sudah dicap");
  await expect(page.locator('[data-unit="hiragana-09"]')).not.toContainText("Sudah dicap");
  await page.goto("/belajar");
  await expect(page.getByRole("list", { name: "1 hari belajar minggu ini" })).toBeVisible();
  await expect(page.getByText("1 stasiun menulis selesai.")).toBeVisible();
});

test("huruf bisa ditulis dengan mengikuti goresannya", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedCompletedGuest(page);
  await page.goto("/menulis/hiragana-01");
  await page.getByRole("button", { name: "Langsung tiru" }).click({ timeout: 3000 }).catch(() => undefined);
  await expect(page.getByText("Sekarang tiru di kotak.")).toBeVisible();
  const character = unitFile("hiragana-01").characters[0]!;
  const box = (await page.locator("[data-kotak-tulis=trace]").boundingBox())!;
  for (const stroke of character.strokes) {
    const points = await page.evaluate((d) => {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      line.setAttribute("d", d);
      const length = line.getTotalLength();
      return Array.from({ length: 25 }, (_, index) => {
        const point = line.getPointAtLength((length * index) / 24);
        return [point.x, point.y] as const;
      });
    }, stroke);
    const at = ([x, y]: readonly [number, number]) => [box.x + (x / 109) * box.width, box.y + (y / 109) * box.height] as const;
    await page.mouse.move(...at(points[0]!));
    await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...at(point));
    await page.mouse.up();
    await page.waitForTimeout(150);
  }
  await expect(page.getByText("Pas, urutannya benar semua.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lanjut", exact: true })).toBeFocused();
});

test("pemula mulai dari hiragana lewat pertanyaan awal", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await withoutLogin(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: /^Hiragana dan katakana/ }).click();
  await page.getByRole("button", { name: "5 menit", exact: true }).click();
  await page.getByRole("button", { name: /^Mulai dari hiragana/ }).click();
  await expect(page).toHaveURL(/\/menulis\/hiragana-01$/);
  await expect(page.getByRole("heading", { name: "Menulis Deret A" })).toBeAttached();
  await waitForProgressSaved(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/belajar$/);
  await expect(page.getByRole("button", { name: /^Pilih ujian/ })).toContainText("JLPT N5");
  await page.getByRole("button", { name: /^Menulis/ }).click();
  const writing = page.getByRole("dialog");
  await expect(writing.getByRole("link")).toHaveCount(2);
  await writing.getByRole("link", { name: /Hiragana dan katakana/ }).click();
  await expect(page).toHaveURL(/\/menulis\/kana$/);
});

test("unit yang tidak ada dan data yang gagal dimuat", async ({ page }) => {
  await seedCompletedGuest(page);
  await page.route("**/goresan/n5-02.json", (route) => route.abort());
  await page.goto("/menulis/n5-02");
  await expect(page.getByRole("heading", { name: "Goresannya belum sampai" })).toBeVisible();
  await page.unroute("**/goresan/n5-02.json");
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("heading", { name: /^Menulis/ })).toBeAttached();
  await page.goto("/menulis/n5-99");
  await expect(page.getByRole("heading", { name: "Halaman ini tidak ada" })).toBeVisible();
});
