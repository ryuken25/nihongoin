import { expect, test, type Locator, type Page } from "@playwright/test";

import { loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";
import { createDefaultGuestState, type ActiveSession } from "@/lib/guest";
import { buildRandomSession } from "@/lib/lesson-session";
import { buildWritingInterlude } from "@/lib/light-activities";
import { activateWithKeyboard, answerAndContinue, expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

const questions = loadPracticeContent("n5").questions;
const byId = new Map(questions.map((question) => [question.id, question]));
const kanjiQuestion = questions.find((question) => question.type === "kanji_reading" && question.prompt.includes("[[起きます]]"))!;

function session(planned: readonly Question[], overrides: Partial<ActiveSession> = {}): ActiveSession {
  return {
    id: "sesi-menulis",
    seed: "menulis",
    exam: "n5",
    questionIds: planned.map((question) => question.id),
    currentIndex: 0,
    answers: {},
    startedAt: "2026-01-10T08:00:00.000Z",
    firstPractice: false,
    ...overrides,
  };
}

/** Sesi acak yang tinggal satu jawaban lagi menuju selingan menulis. */
function sessionBeforeWriting() {
  for (let index = 0; ; index += 1) {
    const seed = `menulis-${index}`;
    const { questions: planned } = buildRandomSession({ exam: "n5", questions, seed, todayKey: "2026-01-10", reviews: {} })!;
    const activity = buildWritingInterlude({ exam: "n5", questions: planned, afterIndex: 8, seed });
    if (!activity || planned[8]!.type === "sentence_ordering") continue;
    const answers = Object.fromEntries(planned.slice(0, 8).map((question) => [question.id, { choiceIndex: question.answerIndex, correct: true }]));
    return {
      activity,
      last: planned[9]!.id,
      active: session(planned, { seed, mode: "random", currentIndex: 8, answers, retryQueuedIds: [], retryAnswers: {}, usedReactionIds: [], storyReactions: {} }),
    };
  }
}

/** Selingannya hanya muncul kalau goresannya sudah termuat, jadi tunggu dulu seperti pengguna yang sedang membaca soal. */
async function openSessionBeforeWriting(page: Page, active: ActiveSession) {
  await seedCompletedGuest(page, { activeSession: active });
  const strokes = page.waitForResponse(/\/goresan\/.+\.json/);
  await page.goto("/latihan/sesi");
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", active.questionIds[8]!);
  await (await strokes).finished();
}

async function openKanjiSheet(page: Page) {
  await seedCompletedGuest(page, { activeSession: session([kanjiQuestion]) });
  await page.goto("/latihan/sesi");
  await expect(page.locator("[data-question-id]")).toBeVisible();
  // Belum dijawab, jadi belum ada jalan ke cara nulisnya.
  await expect(page.getByRole("button", { name: /^Cara nulis/ })).toHaveCount(0);
  await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth(kanjiQuestion.answerIndex).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  const link = page.getByRole("dialog", { name: "Pembahasan" }).getByRole("button", { name: "Cara nulisnya" });
  await link.click();
  const sheet = page.getByRole("dialog", { name: "Cara nulis 起きます" });
  await expect(sheet).toBeVisible();
  return { link, sheet };
}

async function fillWithExamples(page: Page, scope: Locator | Page, keyboard = false) {
  const help = scope.getByRole("button", { name: "Kasih contoh" });
  if (keyboard) await help.focus();
  await expect(async () => {
    if (await help.getAttribute("aria-disabled") !== "true") {
      if (keyboard) await page.keyboard.press("Enter");
      else await help.click();
    }
    await expect(scope.getByText("Selesai", { exact: true }).first()).toBeVisible({ timeout: 100 });
  }).toPass({ intervals: [50], timeout: 15_000 });
}

test("lembar cara nulis dari pembahasan: contoh, jiplak, tanpa contoh, lalu kembali ke soal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { link, sheet } = await openKanjiSheet(page);
  await expect(sheet.locator("[data-kotak-tulis]")).toHaveAttribute("aria-label", /起/);
  const stops = sheet.getByRole("list", { name: "Huruf di kata ini" }).getByRole("button");
  await expect(stops).toHaveText(["起", "き", "ま", "す"]);
  await sheet.getByRole("button", { name: "Tulis sekarang" }).click();
  await expect(sheet.locator('[data-kotak-tulis="trace"]')).toBeVisible();
  await fillWithExamples(page, sheet);
  await expect(sheet.getByRole("button", { name: "Huruf berikutnya" })).toBeVisible();
  await sheet.getByRole("button", { name: "Coba tanpa contoh" }).click();
  await expect(sheet.locator('[data-kotak-tulis="recall"]')).toBeVisible();
  await stops.nth(3).click();
  await expect(stops.nth(0)).toHaveAttribute("aria-label", "起, sudah ditulis");
  await sheet.getByRole("button", { name: "Tulis sekarang" }).click();
  await fillWithExamples(page, sheet);
  await sheet.getByRole("button", { name: "Selesai", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(link).toBeFocused();
  await expect(page.getByRole("button", { name: "Lihat hasil" })).toBeVisible();
});

test("menggores sampai keluar lembar tidak menutup atau menggulir, Escape dan latar menutup", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { link, sheet } = await openKanjiSheet(page);
  await sheet.getByRole("button", { name: "Tulis sekarang" }).click();
  const box = (await sheet.locator("[data-kotak-tulis]").boundingBox())!;
  const scroll = await page.evaluate(() => window.scrollY);
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, 20, { steps: 8 });
  await page.mouse.up();
  await expect(sheet).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  // Enter di lembar tidak boleh menekan tombol soal di belakangnya.
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(link).toBeFocused();
  await link.click();
  await expect(sheet).toBeVisible();
  await page.mouse.click(195, 20);
  await expect(sheet).toHaveCount(0);
});

test("kotak tulis utuh di layar kecil dan HP miring", async ({ page }) => {
  await openKanjiSheet(page);
  const sheet = page.getByRole("dialog", { name: "Cara nulis 起きます" });
  await sheet.getByRole("button", { name: "Tulis sekarang" }).click();
  await fillWithExamples(page, sheet);
  for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    await expectNoHorizontalOverflow(page);
    const box = (await sheet.locator("[data-kotak-tulis]").boundingBox())!;
    expect(box.width).toBeGreaterThan(190);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    expect(await sheet.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
    await expect(sheet.getByRole("button", { name: "Huruf berikutnya" })).toBeInViewport({ ratio: 1 });
  }
});

test("data goresan gagal dimuat bisa dicoba lagi", async ({ page }) => {
  let blocked = true;
  await page.route("**/goresan/*.json", (route) => blocked ? route.abort() : route.continue());
  const { sheet } = await openKanjiSheet(page);
  await expect(sheet.getByText("Contoh goresannya belum bisa dimuat.")).toBeVisible();
  blocked = false;
  await sheet.getByRole("button", { name: "Coba muat lagi" }).click();
  await expect(sheet.locator('[data-kotak-tulis="demo"]')).toBeVisible();
});

test("kosakata di kartu materi punya lembar cara nulis sendiri", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCompletedGuest(page);
  await page.goto("/belajar/n5/baru-sampai/belanja-konbini/materi");
  const button = page.getByRole("button", { name: "Cara nulis ふくろ" });
  const { cards } = loadLessonLevel("n5", "baru-sampai", "belanja-konbini")!;
  for (const card of cards) {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(stripFurigana(card.title));
    if (card.type === "term") break;
    await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  }
  const size = (await button.boundingBox())!;
  expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  const heading = await page.getByRole("heading", { level: 1 }).textContent();
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Cara nulis ふくろ" });
  await expect(sheet.locator("[data-kotak-tulis]")).toHaveAttribute("aria-label", /ふ/);
  // Panah tidak boleh mengganti kartu di belakang lembar.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(heading);
});

test("selingan menulis bisa dilewati, tidak dinilai, dan hanya sekali", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { activity, active, last } = sessionBeforeWriting();
  await openSessionBeforeWriting(page, active);
  await answerAndContinue(page);
  await expect(page.getByRole("heading", { name: `Tulis ${activity.char}`, exact: true })).toBeVisible();
  await expect(page.getByText("Tidak masuk nilai.")).toBeVisible();
  await expect(page.locator('[data-kotak-tulis="demo"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Lewati", exact: true }).click();
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", last);
  await expect(page.getByRole("progressbar", { name: "Progres sesi latihan" })).toHaveAttribute("aria-valuenow", "9");
  await expect(page.getByText("Soal 10 dari 10")).toBeVisible();
});

test("selingan menulis selesai hanya dengan keyboard lewat Kasih contoh", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { activity, active, last } = sessionBeforeWriting();
  await openSessionBeforeWriting(page, active);
  await page.keyboard.press(String(byId.get(active.questionIds[8]!)!.answerIndex + 1));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: `Tulis ${activity.char}`, exact: true })).toBeFocused();
  // Enter pertama melewati contoh, sisanya mengisi goresan satu per satu.
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-kotak-tulis="trace"]')).toBeVisible();
  await activateWithKeyboard(page, page.getByRole("button", { name: "Kasih contoh" }));
  await fillWithExamples(page, page, true);
  await expect(page.getByRole("button", { name: "Lanjut ke soal" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", last);
});

test("selingan menulis dilewati diam-diam kalau goresannya gagal dimuat, dan tidak ada di tiket ulangan", async ({ page }) => {
  const { active, last } = sessionBeforeWriting();
  await page.route("**/goresan/*.json", (route) => route.abort());
  await seedCompletedGuest(page, { activeSession: active });
  await page.goto("/latihan/sesi");
  await answerAndContinue(page);
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", last);

  await page.unroute("**/goresan/*.json");
  await seedCompletedGuest(page, { onboarding: createDefaultGuestState().onboarding, activeSession: { ...active, recall: true } });
  await page.goto("/latihan/sesi");
  const reveal = page.getByRole("button", { name: "Lihat pilihan" });
  await expect(page.locator("[data-question-id]")).toBeVisible();
  if (await reveal.count()) await reveal.click();
  await answerAndContinue(page);
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", last);
});

test("soal kanji yang meleset menawarkan cara nulis di halaman hasil", async ({ page }) => {
  await seedCompletedGuest(page, { activeSession: session([kanjiQuestion]) });
  await page.goto("/latihan/sesi");
  await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth((kanjiQuestion.answerIndex + 1) % 4).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await page.getByRole("button", { name: "Lihat hasil" }).click();
  await expect(page.locator("[data-session-result]")).toBeVisible();
  await expect(page.getByRole("button", { name: /Cara nulis/ })).toHaveCount(0);
  await page.getByText("Pembahasan", { exact: true }).click();
  await page.getByRole("button", { name: "Cara nulis 起きます" }).click();
  await expect(page.getByRole("dialog", { name: "Cara nulis 起きます" }).locator("[data-kotak-tulis]")).toBeVisible();
});

test("sesi yang ditinggal lanjut dari huruf berikutnya, dan Ulangi huruf ini membuka huruf lagi", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCompletedGuest(page);
  await page.goto("/menulis/hiragana-01");
  await page.getByRole("button", { name: "Langsung tiru" }).click();
  await fillWithExamples(page, page.locator("[data-writing-session]"));
  await expect(page.getByRole("button", { name: "Lanjut", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ulangi huruf ini" }).click();
  await expect(page.getByRole("button", { name: "Lanjut", exact: true })).toHaveCount(0);
  await fillWithExamples(page, page.locator("[data-writing-session]"));
  await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  await page.reload();
  await expect(page.locator("[data-kotak-tulis]")).toHaveAttribute("aria-label", /い/);
});
