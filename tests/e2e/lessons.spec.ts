import { expect, test, type Locator, type Page } from "@playwright/test";

import { listLessonChapters, loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";
import type { ActiveSession } from "@/lib/guest";
import {
  activateWithKeyboard,
  expectNoHorizontalOverflow,
  seedCompletedGuest,
} from "./helpers";

const lesson = loadLessonLevel("n5", "baru-sampai", "belanja-konbini")!;
const questions = loadPracticeContent("n5").questions;
const questionMap = new Map(questions.map((question) => [question.id, question]));
const allCards = listLessonChapters("n5").flatMap((chapter) =>
  chapter.levels.flatMap((level) => loadLessonLevel("n5", chapter.id, level.id)?.cards ?? []),
);
const interludeTitle = /^(Pasangkan kata dengan artinya|Cocokkan kata|Dengar lalu susun|Urutkan kartunya|Balas chat)$/;
const retryIntroTitle = /^Yuk, coba lagi \d+ soal$/;
const levelPath = "/belajar/n5/baru-sampai/belanja-konbini";

async function openLevel(page: Page) {
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  await page.getByRole("link", { name: /Belanja di konbini/ }).click();
  await expect(page).toHaveURL(new RegExp(`${levelPath}$`));
  await expect(page.getByRole("heading", { name: lesson.title, exact: true })).toBeVisible();
  await expect(page.locator("footer")).toHaveCount(0);
}

async function startLevelPractice(page: Page) {
  await openLevel(page);
  await page.getByRole("button", { name: "Langsung latihan" }).click();
  await expect(page.locator("[data-question-id]")).toBeVisible();
  await expect(page.locator("[data-session-mode]")).toHaveAttribute("data-session-mode", "level");
}

function seededLevelSession(questionIds: string[], seed: string): ActiveSession {
  return {
    id: `sesi-${seed}`,
    seed,
    exam: "n5",
    questionIds,
    currentIndex: 0,
    answers: {},
    startedAt: "2026-01-10T08:00:00.000Z",
    firstPractice: false,
    mode: "level",
    lessonId: lesson.id,
    retryQueuedIds: [],
    retryAnswers: {},
    usedReactionIds: [],
    storyReactions: {},
  };
}

async function startSeededLevelPractice(page: Page, questionIds: string[], seed: string) {
  await seedCompletedGuest(page, { activeSession: seededLevelSession(questionIds, seed) });
  await page.goto("/latihan/sesi");
  await expect(page.locator("[data-question-id]")).toBeVisible();
  await expect(page.locator("[data-session-mode]")).toHaveAttribute("data-session-mode", "level");
}

async function expectMaterialReady(page: Page) {
  await expect(page.getByRole("heading", { name: lesson.cards[0]!.title, exact: true })).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

async function chooseTokens(page: Page, question: Question, order: readonly number[], keyboard: boolean) {
  if (question.type !== "sentence_ordering") throw new Error("Aktivitas ketuk harus berasal dari soal susun kalimat");
  const group = page.getByRole("group", { name: "Potongan kata" });
  for (const choiceIndex of order) {
    const button = group.getByRole("button", { name: stripFurigana(question.choices[choiceIndex]!.text!), exact: true });
    if (keyboard) await activateWithKeyboard(page, button);
    else await button.click();
  }
}

async function answerCurrent(page: Page, correct: boolean, keyboard = false) {
  const root = page.locator("[data-question-id]");
  await expect(root).toBeVisible();
  const id = await root.getAttribute("data-question-id");
  const question = questionMap.get(id!);
  expect(question, `Soal ${id} dikenal`).toBeDefined();
  const tokenGroup = page.getByRole("group", { name: "Potongan kata" });
  if (await tokenGroup.count()) {
    if (question!.type !== "sentence_ordering") throw new Error("Potongan kata muncul pada jenis soal lain");
    const correctOrder = question.correctOrder;
    const order = correct ? correctOrder : [...correctOrder.slice(1), correctOrder[0]!];
    await chooseTokens(page, question, order, keyboard);
  } else {
    const choiceIndex = correct ? question!.answerIndex : (question!.answerIndex + 1) % question!.choices.length;
    const choice = page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth(choiceIndex);
    if (keyboard) await activateWithKeyboard(page, choice);
    else await choice.click();
  }
  const check = page.getByRole("button", { name: "Cek jawaban", exact: true });
  if (keyboard) await activateWithKeyboard(page, check);
  else await check.click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  if (correct) {
    await expect(panel).toContainText("Benar");
    await expect(panel).not.toContainText("Benar Yang benar");
  } else {
    await expect(panel).toContainText("Belum tepat, yang benar");
  }
  return id!;
}

async function press(page: Page, button: Locator, keyboard: boolean) {
  if (keyboard) await activateWithKeyboard(page, button);
  else await button.click();
}

async function completeWordPairs(page: Page, keyboard: boolean) {
  const wordGroup = page.getByRole("group", { name: "Kata", exact: true });
  const meaningGroup = page.getByRole("group", { name: "Arti", exact: true });
  const words = await wordGroup.getByRole("button").evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));
  const meanings = await meaningGroup.getByRole("button").evaluateAll((items) => items.map((item) => item.getAttribute("aria-label")));
  const terms = allCards.flatMap((card) => card.type === "term" ? card.terms : []);
  for (const word of words) {
    const term = terms.find((item) => stripFurigana(item.word) === word && meanings.includes(stripFurigana(item.meaning)));
    if (!term) throw new Error(`Pasangan kata ${word} tidak ditemukan`);
    await press(page, wordGroup.getByRole("button", { name: word!, exact: true }), keyboard);
    await press(page, meaningGroup.getByRole("button", { name: stripFurigana(term.meaning), exact: true }), keyboard);
  }
}

async function completeOrdering(page: Page, keyboard: boolean) {
  const rows = page.locator("[data-order-id]");
  const readIds = () => rows.evaluateAll((items) => items.map((item) => item.getAttribute("data-order-id")!));
  const shown = await readIds();
  const card = allCards.find((item) => item.type === "urutkan" && item.items.every((entry) => shown.includes(entry.id)));
  if (card?.type !== "urutkan") throw new Error("Kartu urutkan tidak ditemukan");
  for (const [target, id] of card.items.map((item) => item.id).entries()) {
    for (let index = (await readIds()).indexOf(id); index > target; index -= 1) {
      await press(page, page.locator(`[data-order-id="${id}"]`).getByRole("button").first(), keyboard);
    }
  }
  await press(page, page.getByRole("button", { name: "Cek urutan" }), keyboard);
}

async function completeChat(page: Page, keyboard: boolean) {
  const choices = page.getByRole("group", { name: /^Pilihan balasan untuk giliran/ });
  for (let turn = 1; turn <= 3; turn += 1) {
    // Lawan bicara baru mengirim pesan berikutnya setelah balasanmu selesai terdengar.
    await expect(page.getByRole("group", { name: `Pilihan balasan untuk giliran ${turn}` })).toBeVisible({ timeout: 15_000 });
    await press(page, choices.getByRole("button").first(), keyboard);
  }
}

async function completeInterlude(page: Page, keyboard: boolean) {
  if (await page.getByRole("heading", { name: /^(Cocokkan kata|Dengar lalu susun)$/ }).count()) {
    await press(page, page.getByRole("button", { name: "Lewati", exact: true }), keyboard);
    await expect(page.locator("[data-question-id]")).toBeVisible();
    return;
  }
  if (await page.getByRole("heading", { name: "Pasangkan kata dengan artinya" }).count()) await completeWordPairs(page, keyboard);
  else if (await page.getByRole("heading", { name: "Urutkan kartunya" }).count()) await completeOrdering(page, keyboard);
  else await completeChat(page, keyboard);
  const next = page.getByRole("button", { name: "Lanjut ke soal" });
  await expect(next).toBeEnabled();
  await press(page, next, keyboard);
}

async function continueAfterAnswer(page: Page, keyboard: boolean) {
  const next = page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ });
  if (keyboard) await activateWithKeyboard(page, next);
  else await next.click();
  const ready = page.locator("[data-question-id]")
    .or(page.locator("[data-session-result]"))
    .or(page.getByRole("heading", { name: interludeTitle }))
    .or(page.getByRole("heading", { name: retryIntroTitle }));
  await expect(ready.first()).toBeVisible();
  if (await page.getByRole("heading", { name: retryIntroTitle }).count()) {
    await press(page, page.getByRole("button", { name: "Coba lagi", exact: true }), keyboard);
    await expect(page.locator("[data-question-id]")).toBeVisible();
    return;
  }
  if (await page.getByRole("heading", { name: interludeTitle }).count()) {
    await completeInterlude(page, keyboard);
    await expect(page.locator("[data-question-id]")).toBeVisible();
  }
}

async function finishPlannedSession(page: Page, options: { firstWrong?: boolean; keyboard?: boolean } = {}) {
  const keyboard = options.keyboard ?? false;
  let firstId = "";
  let answers = 0;
  for (let guard = 0; guard < 22; guard += 1) {
    if (await page.locator("[data-session-result]").count()) break;
    const id = await answerCurrent(page, !(options.firstWrong && answers === 0), keyboard);
    if (answers === 0) firstId = id;
    answers += 1;
    await continueAfterAnswer(page, keyboard);
  }
  await expect(page.locator("[data-session-result]")).toBeVisible();
  return { firstId, answers };
}

test("kartu materi berikutnya selalu mulai dari atas", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLevel(page);
  await page.getByRole("button", { name: "Baca materi dulu" }).click();
  await expectMaterialReady(page);
  await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  await expect(page.getByRole("heading", { name: lesson.cards[1]!.title, exact: true })).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("membaca seluruh kartu, menyelesaikan latihan, dan mendapat stempel", async ({ page }) => {
  test.setTimeout(120000);
  await openLevel(page);
  await expect(page.getByText("6 kartu materi, lalu 10 soal latihan.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Potret Narator" })).toBeVisible();
  await expect(page.locator('img[src="/pemeran/raka.webp"]')).toBeVisible();
  await expect(page.locator('img[src="/pemeran/tanaka.webp"]')).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Soal draft|draft saat development|Placeholder audio development/);
  await page.getByRole("button", { name: "Baca materi dulu" }).click();
  for (let index = 0; index < lesson.cards.length; index += 1) {
    const heading = page.getByRole("heading", { name: lesson.cards[index]!.title, exact: true });
    await expect(heading).toBeVisible();
    await expect(page.locator("[data-genkouyoushi]")).toHaveCount(0);
    if (index > 0) await expect(heading).toBeFocused();
    if (index < lesson.cards.length - 1) await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  }
  await page.getByRole("button", { name: "Mulai latihan", exact: true }).click();
  await finishPlannedSession(page);
  await expect(page.getByRole("heading", { name: "10 dari 10 benar" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Stempel コンビニ" })).toBeVisible();
  await expect(page.getByText(/Raka pulang bawa onigiri/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Latihan lagi" })).toBeVisible();
  await expect(page.getByText("Progres tersimpan", { exact: true })).toHaveCount(0);
});

test("melewati materi tetap menyelesaikan level dan dapat latihan lagi", async ({ page }) => {
  test.setTimeout(120000);
  await startLevelPractice(page);
  await finishPlannedSession(page);
  await expect(page.getByRole("img", { name: "Stempel コンビニ" })).toBeVisible();
  await page.getByRole("button", { name: "Latihan lagi" }).click();
  await expect(page.locator("[data-question-id]")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Progres sesi latihan" })).toHaveAttribute("aria-valuemax", "10");
});

test("keluar di tengah materi lalu melanjutkan kartu yang sama", async ({ page }) => {
  await openLevel(page);
  await page.getByRole("button", { name: "Baca materi dulu" }).click();
  await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  await expect(page.getByRole("heading", { name: lesson.cards[2]!.title })).toBeVisible();
  await page.getByRole("button", { name: "Keluar dari materi" }).click();
  await page.getByRole("button", { name: "Baca materi dulu" }).click();
  await expect(page.getByRole("heading", { name: lesson.cards[2]!.title })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: lesson.cards[2]!.title })).toBeVisible();
});

test("materi dari pembahasan kembali ke soal dan tautan semula", async ({ page }) => {
  await startLevelPractice(page);
  const questionId = await page.locator("[data-question-id]").getAttribute("data-question-id");
  await answerCurrent(page, false);
  await expect(page.locator('img[src="/lulu/review.webp"]')).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Pembahasan" }).locator('img[src^="/pemeran/"]')).toBeVisible();
  const link = page.getByRole("button", { name: "Lihat lagi materinya" });
  await link.click();
  const dialog = page.getByRole("dialog", { name: "Materi terkait" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("h3").first()).toBeFocused();
  await expect(dialog.locator("[data-genkouyoushi]")).toHaveCount(0);
  await page.getByRole("button", { name: "Kembali ke soal" }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await expect(link).toBeFocused();
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", questionId!);
});

test("pembahasan pilihan biasa memperlihatkan alasan tanpa menggulir di ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startSeededLevelPractice(page, ["n5-konbini-001"], "alasan-ponsel");
  await answerCurrent(page, false);
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  const reason = panel.locator("[data-explanation]");
  await expect(reason.getByRole("heading", { name: "Alasan" })).toBeVisible();
  const fits = await reason.evaluate((element) => {
    const scroll = element.closest("[data-panel-scroll]");
    if (!scroll) return false;
    const reasonRect = element.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    return scroll.scrollTop === 0 && reasonRect.top >= scrollRect.top && reasonRect.bottom <= scrollRect.bottom + 1;
  });
  expect(fits).toBe(true);
});

test("hasil memakai nama konsep yang enak dibaca", async ({ page }) => {
  test.setTimeout(120000);
  await startSeededLevelPractice(page, ["n5-konbini-001", "n5-konbini-002", "n5-konbini-011"], "nama-konsep");
  let answeredWrong = false;
  for (let guard = 0; guard < 12; guard += 1) {
    if (await page.locator("[data-session-result]").count()) break;
    const id = await page.locator("[data-question-id]").getAttribute("data-question-id");
    const wrong = id === "n5-konbini-011" && !answeredWrong;
    if (wrong) answeredWrong = true;
    await answerCurrent(page, !wrong);
    await continueAfterAnswer(page, false);
  }
  await expect(page.locator("[data-session-result]")).toBeVisible();
  expect(answeredWrong).toBe(true);
  const result = page.locator("[data-session-result]");
  await expect(result).toContainText("menjawab tawaran kantong");
  await expect(result).not.toContainText("fukuro response");
  await expect(result).not.toContainText("fukuro-response");
});

test("soal utama dan ulangan memakai penomoran sendiri dengan progres yang tidak mundur", async ({ page }) => {
  test.setTimeout(120000);
  await startLevelPractice(page);
  const progress = page.getByRole("progressbar", { name: "Progres sesi latihan" });
  let previousValue = 0;
  for (let index = 0; index < 2; index += 1) {
    await answerCurrent(page, false);
    await expect(progress).toHaveAttribute("aria-valuemax", "10");
    const currentValue = Number(await progress.getAttribute("aria-valuenow"));
    expect(currentValue).toBeGreaterThanOrEqual(previousValue);
    previousValue = currentValue;
    await continueAfterAnswer(page, false);
    await expect(page.getByText(`Soal ${index + 2} dari 10`, { exact: true })).toBeVisible();
    await expect(page.getByText(`Soal ${index + 2} dari 11`, { exact: true })).toHaveCount(0);
  }

  const retryLabels: string[] = [];
  let previousRetryValue = -1;
  for (let guard = 0; guard < 15; guard += 1) {
    if (await page.locator("[data-session-result]").count()) break;
    const onRetry = await page.locator('[data-retry="true"]').count() > 0;
    if (onRetry) {
      retryLabels.push(await page.getByText(/^Ulangan \d+ dari \d+$/).innerText());
      await expect(progress).toHaveAttribute("aria-valuemax", "2");
      await expect(progress).toHaveAttribute("aria-valuenow", String(retryLabels.length - 1));
    }
    await answerCurrent(page, true);
    if (onRetry) {
      await expect(progress).toHaveAttribute("aria-valuemax", "2");
      const currentRetryValue = Number(await progress.getAttribute("aria-valuenow"));
      expect(currentRetryValue).toBeGreaterThan(previousRetryValue);
      expect(currentRetryValue).toBe(retryLabels.length);
      previousRetryValue = currentRetryValue;
    } else {
      await expect(progress).toHaveAttribute("aria-valuemax", "10");
      const currentValue = Number(await progress.getAttribute("aria-valuenow"));
      expect(currentValue).toBeGreaterThanOrEqual(previousValue);
      previousValue = currentValue;
    }
    await continueAfterAnswer(page, false);
  }
  await expect(page.locator("[data-session-result]")).toBeVisible();
  expect(retryLabels).toEqual(["Ulangan 1 dari 2", "Ulangan 2 dari 2"]);
});

test("susun ketuk memakai perintah khusus dan kalimat tanpa spasi atau tanda baca ganda", async ({ page }) => {
  test.setTimeout(120000);
  await startSeededLevelPractice(page, ["n5-konbini-007"], "susun-ketuk");
  const question = questionMap.get("n5-konbini-007");
  if (!question || question.type !== "sentence_ordering") throw new Error("Soal susun ketuk tidak dikenal");
  await expect(page.getByRole("heading", { name: "Susun potongan katanya jadi kalimat yang benar.", exact: true })).toBeVisible();
  await expect(page.getByText(/Bintang ★ ada di posisi/)).toHaveCount(0);
  await expect(page.locator("h1")).not.toContainText("＿＿");

  const commaIndex = question.choices.findIndex((choice) => choice.text?.endsWith("、"));
  expect(commaIndex).toBeGreaterThanOrEqual(0);
  const wrongOrder = [...question.correctOrder.filter((index) => index !== commaIndex), commaIndex];
  await chooseTokens(page, question, wrongOrder, false);
  const composed = wrongOrder.map((index) => question.choices[index]!.text).join("");
  await expect(page.getByLabel("Susunan kalimatmu")).toHaveText(composed);
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toContainText(composed);
  await expect(panel).not.toContainText("、.");
  const correctSentence = question.correctOrder.map((index) => question.choices[index]!.text).join("");
  await expect(panel).toContainText(correctSentence);
});

test("latihan acak mengulang jawaban salah sekali dan hasilnya tetap sepuluh soal", async ({ page }) => {
  test.setTimeout(120000);
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  await page.getByRole("button", { name: "Mulai latihan acak" }).click();
  await expect(page.locator("[data-session-mode]")).toHaveAttribute("data-session-mode", "random");
  await expect(page.getByText(/Raka baru mulai kerja di Jepang/)).toHaveCount(0);
  const first = await finishPlannedSession(page, { firstWrong: true });
  expect(first.answers).toBe(11);
  await expect(page.getByRole("heading", { name: "9 dari 10 benar" })).toBeVisible();
  await expect(page.getByText("Progres tersimpan", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Latihan lagi" }).click();
  await expect(page.getByRole("progressbar", { name: "Progres sesi latihan" })).toHaveAttribute("aria-valuemax", "10");
});

test("materi dapat dibaca sampai latihan dengan tombol panah dan keyboard", async ({ page }) => {
  test.setTimeout(90000);
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  await activateWithKeyboard(page, page.getByRole("link", { name: /Belanja di konbini/ }));
  await activateWithKeyboard(page, page.getByRole("button", { name: "Baca materi dulu" }));
  await expectMaterialReady(page);
  for (let index = 1; index < lesson.cards.length; index += 1) {
    await page.keyboard.press("ArrowRight");
    const heading = page.getByRole("heading", { name: lesson.cards[index]!.title, exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
  }
  await activateWithKeyboard(page, page.getByRole("button", { name: "Mulai latihan", exact: true }));
  await answerCurrent(page, true, true);
});

test("lewati materi, keluar, dan lanjut dapat dipakai dengan keyboard", async ({ page }) => {
  await openLevel(page);
  await activateWithKeyboard(page, page.getByRole("button", { name: "Baca materi dulu" }));
  await expectMaterialReady(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await activateWithKeyboard(page, page.getByRole("button", { name: "Keluar dari materi" }));
  await activateWithKeyboard(page, page.getByRole("button", { name: "Baca materi dulu" }));
  await expect(page.getByRole("heading", { name: lesson.cards[2]!.title })).toBeVisible();
  await activateWithKeyboard(page, page.getByRole("button", { name: "Lewati, langsung latihan" }));
  await expect(page.locator("[data-question-id]")).toBeVisible();
});

test("materi terkait dapat dibuka dan ditutup dengan keyboard", async ({ page }) => {
  await startLevelPractice(page);
  await answerCurrent(page, false, true);
  const link = page.getByRole("button", { name: "Lihat lagi materinya" });
  await activateWithKeyboard(page, link);
  await expect(page.getByRole("dialog", { name: "Materi terkait" }).locator("h3").first()).toBeFocused();
  await activateWithKeyboard(page, page.getByRole("button", { name: "Kembali ke soal" }));
  await expect(link).toBeFocused();
});

test("latihan acak dan aktivitas ringan dapat diselesaikan dengan keyboard", async ({ page }) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  await activateWithKeyboard(page, page.getByRole("button", { name: "Mulai latihan acak" }));
  await finishPlannedSession(page, { keyboard: true });
  await expect(page.getByRole("heading", { name: "10 dari 10 benar" })).toBeVisible();
  await page.goto("/dev/komponen");
  await expect(page.locator(".answer-bubble-fill").first()).toHaveCSS("animation-name", "none");
});

test("pilihan tanpa cerita menyembunyikan tokoh dan reaksi tanpa menghilangkan stempel", async ({ page }) => {
  test.setTimeout(120000);
  await seedCompletedGuest(page, { settings: { furigana: true, theme: "light", story: false, sound: true, autoRead: false } });
  await page.goto(levelPath);
  await expect(page.getByText(/Raka baru mulai kerja di Jepang/)).toHaveCount(0);
  await expect(page.locator('img[src="/pemeran/raka.webp"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Langsung latihan" }).click();
  await answerCurrent(page, false);
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await expect(page.locator('img[src="/lulu/review.webp"]')).toHaveCount(0);
  await expect(page.getByText(/Onigiri, ya|Kantongnya memang mau kupakai/)).toHaveCount(0);
  await continueAfterAnswer(page, false);
  await finishPlannedSession(page);
  await expect(page.getByRole("img", { name: "Stempel コンビニ" })).toBeVisible();
  await expect(page.getByText(/Raka pulang bawa onigiri/)).toHaveCount(0);
});

for (const width of [360, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`materi dan pembahasan tanpa geser samping ${width}px tema ${theme}`, async ({ page }) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: 900 });
      await seedCompletedGuest(page, { settings: { furigana: true, theme, story: true, sound: true, autoRead: false } });
      await page.goto(levelPath);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectNoHorizontalOverflow(page);
      await page.getByRole("button", { name: "Baca materi dulu" }).click();
      await expectNoHorizontalOverflow(page);
      await page.getByRole("button", { name: "Lewati, langsung latihan" }).click();
      await expectNoHorizontalOverflow(page);
      await answerCurrent(page, false);
      await expectNoHorizontalOverflow(page);
    });
  }
}
