import { expect, test } from "@playwright/test";

import { createDefaultGuestState, type PracticeAttempt } from "@/lib/guest";
import { finishFirstPractice, seedCompletedGuest, seedGuestState, waitForProgressSaved, withoutLogin } from "./helpers";

function attempts(count: number): PracticeAttempt[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `lama:${index}`, sessionId: "lama", questionId: `lama-${index}`, choiceIndex: 0, correct: true,
    answeredAt: "2026-01-02T00:00:00.000Z", localDate: "2026-01-02",
  }));
}

test("tema bisa diganti dan yang belum terbuka tetap terkunci", async ({ page }) => {
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-dunia", "langit");
  await page.getByRole("button", { name: "Ganti tema" }).click();
  const sheet = page.getByRole("dialog", { name: "Pilih tema" });
  await expect(sheet.getByRole("button", { name: /Festival/ })).toBeDisabled();
  await sheet.getByRole("button", { name: /^Sakura/ }).click();
  await expect(html).toHaveAttribute("data-dunia", "sakura");
  await expect(sheet.getByRole("button", { name: /^Sakura/ })).toHaveAttribute("aria-pressed", "true");
  await waitForProgressSaved(page);

  // Warnanya sudah benar sebelum app sempat membaca data.
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      sessionStorage.setItem("dunia-awal", document.documentElement.dataset.dunia ?? "kosong");
    });
  });
  await page.goto("/aku");
  expect(await page.evaluate(() => sessionStorage.getItem("dunia-awal"))).toBe("sakura");
  await page.getByRole("button", { name: /^Langit cerah/ }).click();
  await expect(html).toHaveAttribute("data-dunia", "langit");
});

test("naik level membuka tema baru di layar hasil", async ({ page }) => {
  await withoutLogin(page);
  // 58 poin, jadi latihan pertama pasti melewati batas level 3 di 60 poin.
  await seedGuestState(page, { ...createDefaultGuestState(), practiceAttempts: attempts(29) });
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "5 menit", exact: true }).click();
  await page.getByRole("button", { name: /Mulai dari dasar/ }).click();
  await finishFirstPractice(page);
  const card = page.getByRole("region", { name: "Naik ke level 3" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Pakai tema Festival" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-dunia", "matsuri");
  await expect(card.getByRole("button", { name: "Tema sedang dipakai" })).toBeDisabled();
});
