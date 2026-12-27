import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { loadLessons } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { loadVoiceFile } from "@/content/voice-reader";
import { createDefaultGuestState, type ActiveSession } from "@/lib/guest";
import { toLocalDateKey } from "@/lib/review";
import { expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

const content = { questions: loadPracticeContent("n5").questions, lessons: loadLessons("n5"), voices: loadVoiceFile("n5") };
const clip = readFileSync(path.join(process.cwd(), "public/media/n5/materi/janjian-6-2.mp3"));
const settings = createDefaultGuestState().settings;

/** Suara asli ada di internet. Di tes diganti rekaman lokal dan tiap permintaannya dicatat. */
async function trackVoices(page: Page) {
  const files: string[] = [];
  await page.route("**/suara-soal/v1/*.mp3", async (route) => {
    files.push(route.request().url().split("/").pop()!.replace(".mp3", ""));
    await route.fulfill({ body: clip, contentType: "audio/mpeg" });
  });
  return files;
}

function sessionWith(ids: string[], extra: Partial<ActiveSession> = {}): ActiveSession {
  return { id: "sesi-dengar", seed: "dengar", exam: "n5", questionIds: ids, currentIndex: 0, answers: {}, startedAt: "2026-12-27T00:00:00.000Z", firstPractice: false, ...extra };
}

function questionOf(type: string) {
  const found = content.questions.find((question) => question.type === type);
  if (!found) throw new Error(`Soal ${type} tidak ada`);
  return found;
}

test("dengarkan soal menyalakan pilihan yang dibaca", async ({ page }) => {
  const files = await trackVoices(page);
  // Rekaman pengganti cuma empat detik, jadi pilih soal yang pilihannya cepat dibaca.
  const question = content.questions.find((item) => item.type === "grammar_form" && (content.voices[item.id]?.marks?.[1]?.[1] ?? 99) < 3);
  if (!question) throw new Error("Soal pendek tidak ada");
  await seedCompletedGuest(page, { activeSession: sessionWith([question.id]) });
  await page.goto("/latihan/sesi");
  const button = page.getByRole("button", { name: "Dengarkan soal" });
  await expect(button).toBeVisible({ timeout: 30_000 });
  await expectNoHorizontalOverflow(page);
  expect(files).toHaveLength(0);
  await button.click();
  await expect(page.getByRole("button", { name: "Berhenti" })).toBeVisible();
  await expect(page.locator('[data-answer-choices] [data-speaking="true"]')).toHaveCount(1, { timeout: 10_000 });
  await page.getByRole("button", { name: "Berhenti" }).click();
  await expect(page.locator('[data-answer-choices] [data-speaking="true"]')).toHaveCount(0);
  expect(files).toContain(content.voices[question.id]!.question);

  const wrong = (question.answerIndex + 1) % question.choices.length;
  await page.locator("[data-answer-choices] button").nth(wrong).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await expect(page.locator("[data-selected-reason]")).toContainText("Jawabanmu");
  await expect(page.locator("[data-selected-reason] p")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Dengarkan soal" })).toHaveCount(0);
  await page.getByRole("button", { name: "Dengarkan kalimatnya" }).click();
  await expect.poll(() => files.at(-1)).toBe(content.voices[question.id]!.sentence);
});

test("soal cara baca kanji baru bersuara setelah dijawab", async ({ page }) => {
  await trackVoices(page);
  await seedCompletedGuest(page, { settings: { ...settings, autoRead: true }, activeSession: sessionWith([questionOf("kanji_reading").id]) });
  await page.goto("/latihan/sesi");
  await expect(page.getByText("Suaranya bisa didengar setelah dijawab.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Dengarkan soal" })).toHaveCount(0);
  await page.locator("[data-answer-choices] button").first().click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await expect(page.getByRole("button", { name: "Dengarkan kalimatnya" }).or(page.getByRole("button", { name: "Berhenti" }))).toBeVisible();
});

test("bacakan otomatis memutar soal berikutnya tanpa ditekan", async ({ page }) => {
  const files = await trackVoices(page);
  const [first, second] = content.questions.filter((question) => question.type === "grammar_form");
  await seedCompletedGuest(page, { activeSession: sessionWith([first!.id, second!.id]) });
  await page.goto("/latihan/sesi");
  const toggle = page.getByRole("switch", { name: "Bacakan otomatis" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => files).toContain(content.voices[first!.id]!.question);
  await page.locator("[data-answer-choices] button").nth(first!.answerIndex).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await page.getByRole("button", { name: "Soal berikutnya" }).click();
  await expect.poll(() => files).toContain(content.voices[second!.id]!.question);
});

test("chat menunggu balasanmu, suara keluar bergantian", async ({ page }) => {
  const played: string[] = [];
  await page.exposeFunction("catatSuara", (src: string) => played.push(src.split("/").pop()!));
  await page.addInitScript(() => {
    document.addEventListener("playing", (event) => {
      void (window as unknown as { catatSuara: (src: string) => void }).catatSuara((event.target as HTMLAudioElement).src);
    }, true);
  });
  const lesson = content.lessons.find((item) => item.id.endsWith("janjian"))!;
  const cardIndex = lesson.cards.findIndex((card) => card.type === "balas-chat");
  await seedCompletedGuest(page, { lessonProgress: { [lesson.id]: { cardIndex, updatedAt: "2026-12-27T00:00:00.000Z", completedAt: null } } });
  await page.goto("/belajar/n5/baru-sampai/janjian");
  await page.getByRole("button", { name: /Baca materi|Lanjut/ }).first().click();
  const log = page.getByRole("log", { name: "Chat dengan tokoh" });
  await expect(log.locator("li")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Putar audio" })).toHaveCount(0);
  await expect.poll(() => played, { timeout: 10_000 }).toEqual(["janjian-6-1.mp3"]);
  await page.waitForTimeout(2500);
  expect(played).toHaveLength(1);

  await page.getByRole("group", { name: "Pilihan balasan untuk giliran 1" }).getByRole("button").nth(1).click();
  await expect(log.locator("li")).toHaveCount(2);
  await expect(page.getByRole("group", { name: /^Pilihan balasan/ })).toHaveCount(0);
  await expect(page.getByText("Ren sedang mengetik…")).toBeVisible({ timeout: 10_000 });
  await expect(log.locator("li")).toHaveCount(3);
  await expect.poll(() => played).toEqual(["janjian-6-1.mp3", "janjian-6-1-2.mp3", "janjian-6-2.mp3"]);
  await expect(page.getByRole("group", { name: "Pilihan balasan untuk giliran 2" })).toBeVisible();
});

test("ulangan menutup pilihan sampai kamu siap", async ({ page }) => {
  await trackVoices(page);
  const question = questionOf("grammar_form");
  const today = toLocalDateKey(new Date());
  await seedCompletedGuest(page, {
    reviews: { [question.id]: { stage: 0, dueDate: today, lastResult: "wrong", correctCount: 0, wrongCount: 1, lastReviewedAt: "2026-12-26T05:00:00.000Z" } },
  });
  await page.goto("/belajar");
  await expect(page.getByRole("heading", { name: /^Tiket dari \S+, 26 Desember$/ })).toBeVisible();
  await page.getByRole("button", { name: "Mulai ulangan" }).click();
  await expect(page.getByText("Coba ingat jawabannya dulu.")).toBeVisible();
  await expect(page.locator("[data-answer-choices]")).toHaveCount(0);
  await page.getByRole("button", { name: "Lihat pilihan" }).click();
  await page.locator("[data-answer-choices] button").nth(question.answerIndex).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await page.getByRole("button", { name: "Lihat hasil" }).click();
  await expect(page.locator("[data-car='right']")).toHaveCount(1);
  await expect(page.locator("[data-retry-summary]")).toHaveText("1 benar langsung.");
});
