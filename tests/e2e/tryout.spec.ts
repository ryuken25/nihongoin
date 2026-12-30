import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import type { ExamId } from "@/config/exams";
import type { PublicMockSession } from "@/lib/mock/types";
import { e2eBaseURL, expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

test.use({ extraHTTPHeaders: { Origin: e2eBaseURL } });

const clip = readFileSync("public/media/n5/n5-lqr-001.mp3");
const choiceGroup = "Pilihan jawaban try out";

async function openTryout(page: Page, exam: ExamId) {
  // Rekaman asli bisa hampir semenit, jadi di tes semuanya diganti klip dua detik.
  await page.route(/\/(suara-soal\/v1|media\/n\d)\/.*\.mp3$/, (route) => route.fulfill({ body: clip, contentType: "audio/mpeg" }));
  await page.request.post("/api/dev/mock-clock", { data: { reset: true } });
  await seedCompletedGuest(page, { onboarding: { exam } as never });
  await page.goto("/ujian");
  await page.getByRole("button", { name: "Mulai try out" }).click();
  await expect(page.getByRole("heading", { name: "Urutan sesi" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Mulai try out" }).click();
  await expect(page.getByRole("group", { name: choiceGroup })).toBeVisible();
}

async function session(page: Page): Promise<PublicMockSession> {
  return (await page.request.get("/api/mock/session")).json() as Promise<PublicMockSession>;
}

async function skipTo(page: Page, sectionCount: number) {
  for (let index = 0; index < sectionCount; index += 1) {
    const current = await session(page);
    await page.request.patch("/api/mock/session", { data: { type: "finishSection", sectionId: current.sections[current.activeSectionIndex]!.id } });
  }
  await page.reload();
}

test("try out N5: lembar jawaban, waktu asli, dan waktu habis pindah sesi", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTryout(page, "n5");
  await expect(page.getByRole("timer")).toHaveText(/^(20:00|19:5\d)$/);
  await expect(page.getByText("Soal 1 dari 21, sesi 1 dari 3")).toBeVisible();
  const choices = page.getByRole("group", { name: choiceGroup }).getByRole("button");
  await choices.nth(2).click();
  await expect(choices.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Jawaban tersimpan", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Lembar jawaban/ }).click();
  const sheet = page.getByRole("alertdialog", { name: "Lembar jawaban" });
  await expect(sheet.getByText("1 dari 21 terisi", { exact: false })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /^Soal \d+/ })).toHaveCount(21);
  await expectNoHorizontalOverflow(page);
  await sheet.getByRole("button", { name: "Soal 13, kosong" }).click();
  await expect(page.getByText("Soal 13 dari 21, sesi 1 dari 3")).toBeVisible();
  await expect(page.getByText("問題3", { exact: true })).toBeVisible();

  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: 20 * 60_000 } });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Waktu sesi Kosakata habis.", { exact: false })).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(40:00|39:\d\d)$/);
  await page.request.post("/api/dev/mock-clock", { data: { reset: true } });
});

test("try out N5: bagian mendengar jalan sendiri sampai rapor keluar", async ({ page }) => {
  test.setTimeout(180_000);
  await openTryout(page, "n5");
  await skipTo(page, 2);
  await expect(page.getByRole("heading", { name: "Mendengar" })).toBeVisible();
  const choices = page.getByRole("group", { name: choiceGroup }).getByRole("button");
  await expect(choices.first()).toBeDisabled();
  await page.getByRole("button", { name: "Mulai mendengar" }).click();

  // Soal pertama dibiarkan jalan tanpa disentuh, jeda menjawabnya habis lalu pindah sendiri.
  await expect(page.getByText("Suara mulai sebentar lagi")).toBeVisible();
  await expect(page.getByText("Dengarkan soalnya")).toBeVisible({ timeout: 12_000 });
  await choices.nth(1).click();
  await expect(page.getByText("Pilih jawabanmu")).toBeVisible({ timeout: 8_000 });
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Soal 2 dari 24, sesi 3 dari 3")).toBeVisible({ timeout: 20_000 });
  expect((await session(page)).answers).not.toEqual({});

  // Muat ulang setelah suara diputar: suaranya tidak bisa diulang.
  await page.getByRole("button", { name: "Putar sekarang" }).click();
  await expect(page.getByText("Dengarkan soalnya")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Lanjut mendengar" }).click();
  await expect(page.getByText("Suara soal ini sudah diputar sebelum halaman dimuat ulang.")).toBeVisible();
  await page.getByRole("button", { name: "Soal berikutnya" }).click();

  // Lompat ke respons cepat, pilihannya cuma nomor dan ikut dibacakan.
  await expect(page.getByText("Soal 3 dari 24, sesi 3 dari 3")).toBeVisible();
  let current = await session(page);
  const section = current.sections[2]!;
  for (let index = current.currentQuestionIndex + 1; index <= section.firstQuestionIndex + 22; index += 1) {
    await page.request.patch("/api/mock/session", { data: { type: "navigate", questionIndex: index } });
  }
  await page.reload();
  await page.getByRole("button", { name: "Mulai mendengar" }).click();
  await expect(choices).toHaveCount(3);
  await expect(choices.first()).toContainText("Pilihan 1");
  await page.getByRole("button", { name: "Putar sekarang" }).click();
  await expect(page.getByText("Dengarkan pilihannya")).toBeVisible({ timeout: 8_000 });
  await expect(page.locator("[data-speaking]")).toHaveCount(1);
  await page.getByRole("button", { name: "Soal berikutnya" }).click({ timeout: 10_000 });
  await page.getByRole("button", { name: "Putar sekarang" }).click();
  await page.getByRole("button", { name: "Selesai", exact: true }).click({ timeout: 15_000 });

  await expect(page.locator("[data-tryout-result]")).toBeVisible();
  await expect(page.getByText("Perkiraan nilai JLPT N5")).toBeVisible();
  current = await session(page);
  expect(current.result!.total).toBe(67);
  await page.getByRole("button", { name: /^Semua/ }).click();
  await expect(page.locator("[data-mock-review]")).toHaveCount(67);
  await page.getByRole("button", { name: "Kembali ke Ujian" }).click();
  await expect(page.getByText(`Try out, kira-kira ${current.result!.estimate!.total} dari 180`)).toBeVisible();
  // Hasil lama tidak menghalangi try out berikutnya.
  await page.getByRole("button", { name: "Mulai try out" }).click();
  await expect(page.getByRole("heading", { name: "Try out JLPT N5" })).toBeVisible();
});

test("suara yang gagal dimuat bisa dicoba lagi", async ({ page }) => {
  await openTryout(page, "n4");
  await skipTo(page, 2);
  await page.unrouteAll();
  await page.route(/\/media\/n4\/.*\.mp3$/, (route) => route.abort());
  await page.getByRole("button", { name: "Mulai mendengar" }).click();
  await page.getByRole("button", { name: "Putar sekarang" }).click();
  await expect(page.getByText("Suaranya belum bisa dimuat")).toBeVisible({ timeout: 10_000 });
  await page.unrouteAll();
  await page.route(/\/media\/n4\/.*\.mp3$/, (route) => route.fulfill({ body: clip, contentType: "audio/mpeg" }));
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByText("Dengarkan soalnya")).toBeVisible();
});

test("try out JFT memakai satu waktu 60 menit", async ({ page }) => {
  await openTryout(page, "jft");
  await expect(page.getByRole("timer")).toHaveText(/^(60:00|59:5\d)$/);
  await expect(page.getByText("Soal 1 dari 12, bagian 1 dari 4")).toBeVisible();
});
