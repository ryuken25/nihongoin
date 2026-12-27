import { expect, test, type Page } from "@playwright/test";

import {
  EXAM_IDS,
  EXAM_INFO,
  JFT_REFERENCE_QUESTION_COUNT,
  JFT_TOTAL_MINUTES,
  QUESTION_TYPE_META,
  timedSections,
} from "@/config/exams";
import { loadLessons } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { createDefaultGuestState, type ActiveSession, type GuestState } from "@/lib/guest";
import { stripFurigana } from "@/lib/furigana";
import { buildRandomSession } from "@/lib/lesson-session";
import { assertSafePreSubmission } from "../../scripts/mock-secret-scan";
import { mockContent } from "../fixtures/mock-content";
import { e2eBaseURL, seedCompletedGuest, seedGuestState, waitForProgressSaved } from "./helpers";

test.use({ extraHTTPHeaders: { Origin: e2eBaseURL } });

const FIXED_NOW = 1_736_500_000_000;
const FIXED_SEED = `${FIXED_NOW.toString(36)}-1-2`;
const lessonCards = loadLessons("n5").flatMap((lesson) => lesson.cards);

async function readGuest(page: Page): Promise<GuestState> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nihongoin-guest", 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const request = database.transaction("guest", "readonly").objectStore("guest").get("state");
    const state = await new Promise<GuestState>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as GuestState);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return state;
  });
}

async function readActiveSession(page: Page): Promise<ActiveSession | null> {
  return (await readGuest(page)).activeSession;
}

async function useFixedSeed(page: Page) {
  await page.addInitScript((now) => {
    Date.now = () => now;
    const original = window.crypto.getRandomValues.bind(window.crypto);
    Object.defineProperty(window.crypto, "getRandomValues", {
      configurable: true,
      value: (values: Uint32Array) => {
        if (values.length === 2) {
          values[0] = 1;
          values[1] = 2;
          return values;
        }
        return original(values);
      },
    });
  }, FIXED_NOW);
}

async function completeInterludeIfShown(page: Page) {
  const interlude = page.getByRole("heading", {
    name: /^(Pasangkan kata dengan artinya|Cocokkan kata|Dengar lalu susun|Urutkan kartunya|Balas chat)$/,
  });
  if (await interlude.count() === 0) return;
  if (await page.getByRole("heading", { name: /^(Cocokkan kata|Dengar lalu susun)$/ }).count()) {
    await page.getByRole("button", { name: "Lewati", exact: true }).click();
    return;
  }
  if (await page.getByRole("heading", { name: "Pasangkan kata dengan artinya" }).count()) {
    const wordGroup = page.getByRole("group", { name: "Kata", exact: true });
    const meaningGroup = page.getByRole("group", { name: "Arti", exact: true });
    const words = await wordGroup.getByRole("button").evaluateAll((items) =>
      items.map((item) => item.getAttribute("aria-label")),
    );
    const meanings = await meaningGroup.getByRole("button").evaluateAll((items) =>
      items.map((item) => item.getAttribute("aria-label")),
    );
    const terms = lessonCards.flatMap((card) => card.type === "term" ? card.terms : []);
    for (const word of words) {
      const term = terms.find((item) => stripFurigana(item.word) === word && meanings.includes(stripFurigana(item.meaning)));
      if (!term) throw new Error(`Pasangan kata ${word} tidak ditemukan`);
      await wordGroup.getByRole("button", { name: word!, exact: true }).click();
      await meaningGroup.getByRole("button", { name: stripFurigana(term.meaning), exact: true }).click();
    }
  } else if (await page.getByRole("heading", { name: "Urutkan kartunya" }).count()) {
    const rows = page.locator("[data-order-id]");
    const readIds = () => rows.evaluateAll((items) => items.map((item) => item.getAttribute("data-order-id")!));
    const shown = await readIds();
    const card = lessonCards.find((item) => item.type === "urutkan" && item.items.every((entry) => shown.includes(entry.id)));
    if (card?.type !== "urutkan") throw new Error("Kartu urutkan tidak ditemukan");
    for (const [target, id] of card.items.map((item) => item.id).entries()) {
      for (let index = (await readIds()).indexOf(id); index > target; index -= 1) {
        await page.locator(`[data-order-id="${id}"]`).getByRole("button").first().click();
      }
    }
    await page.getByRole("button", { name: "Cek urutan" }).click();
  } else {
    const choices = page.getByRole("group", { name: /^Pilihan balasan untuk giliran/ });
    for (let turn = 1; turn <= 3; turn += 1) {
    // Lawan bicara baru mengirim pesan berikutnya setelah balasanmu selesai terdengar.
    await expect(page.getByRole("group", { name: `Pilihan balasan untuk giliran ${turn}` })).toBeVisible({ timeout: 15_000 });
    await choices.getByRole("button").first().click();
  }
  }
  const next = page.getByRole("button", { name: "Lanjut ke soal" });
  await expect(next).toBeEnabled();
  await next.click();
}

async function answerCorrectAndContinue(page: Page, question: Question) {
  const tokens = page.getByRole("group", { name: "Potongan kata" });
  if (await tokens.count()) {
    if (question.type !== "sentence_ordering") throw new Error("Aktivitas ketuk muncul pada jenis soal lain");
    for (const choiceIndex of question.correctOrder) {
      await tokens.getByRole("button", { name: stripFurigana(question.choices[choiceIndex]!.text!), exact: true }).click();
    }
  } else {
    await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').nth(question.answerIndex).click();
  }
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }).click();
  const interlude = page.getByRole("heading", {
    name: /^(Pasangkan kata dengan artinya|Cocokkan kata|Dengar lalu susun|Urutkan kartunya|Balas chat)$/,
  });
  await page.locator("[data-question-id]")
    .or(interlude)
    .or(page.locator("[data-session-result]"))
    .first()
    .waitFor({ state: "visible" });
  await completeInterludeIfShown(page);
}

for (const exam of EXAM_IDS) {
  test(`latihan acak ${EXAM_INFO[exam].name} hanya memakai soalnya sendiri`, async ({ page }) => {
    test.setTimeout(120_000);
    const questions = loadPracticeContent(exam).questions;
    const byId = new Map(questions.map((question) => [question.id, question]));
    const listening = questions.find((question) =>
      QUESTION_TYPE_META[question.type].listening
      && question.audioSegments.length > 0
      && question.audioSegments.every((segment) => segment.audioSrc),
    );
    if (!listening) throw new Error(`Tidak ada soal mendengar siap untuk ${exam}`);
    const review = {
      stage: 0,
      dueDate: "2000-01-01",
      lastResult: "wrong" as const,
      correctCount: 0,
      wrongCount: 1,
      lastReviewedAt: "2000-01-01T00:00:00.000Z",
    };
    const plan = buildRandomSession({
      exam,
      questions,
      seed: FIXED_SEED,
      todayKey: "2026-01-10",
      reviews: { [listening.id]: review },
    });
    expect(plan).not.toBeNull();
    expect(plan!.questionIds).toHaveLength(10);
    expect(plan!.questionIds).toContain(listening.id);
    expect(plan!.questions.some((question) => QUESTION_TYPE_META[question.type].listening)).toBe(true);

    const initial = createDefaultGuestState();
    initial.reviews[listening.id] = review;
    await useFixedSeed(page);
    await seedGuestState(page, initial);
    await page.goto("/");
    await page.getByRole("button", { name: "Mulai belajar" }).click();
    await page.getByRole("button", { name: EXAM_INFO[exam].name, exact: true }).click();
    await page.getByRole("button", { name: "5 menit", exact: true }).click();
    await page.getByRole("button", { name: /Lewati dulu, lihat isi app/ }).click();
    await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
    await page.getByRole("button", { name: "Mulai latihan acak" }).click();

    await expect(page.locator("[data-session-mode]")).toHaveAttribute("data-session-mode", "random");
    await expect.poll(async () => (await readActiveSession(page))?.questionIds).toEqual(plan!.questionIds);
    const session = (await readActiveSession(page))!;
    expect(session.exam).toBe(exam);
    expect(new Set(session.questionIds).size).toBe(session.questionIds.length);
    for (const id of session.questionIds) {
      expect(byId.has(id), `${id} harus ada di content/practice/${exam}`).toBe(true);
      expect(byId.get(id)?.exam).toBe(exam);
    }
    expect(session.questionIds.some((id) => QUESTION_TYPE_META[byId.get(id)!.type].listening)).toBe(true);

    const visited: string[] = [];
    for (let index = 0; index < session.questionIds.length; index += 1) {
      const id = session.questionIds[index]!;
      await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", id);
      const question = byId.get(id)!;
      if (QUESTION_TYPE_META[question.type].listening) {
        await expect(page.getByRole("button", { name: /Putar audio/ })).toBeVisible();
      }
      visited.push(id);
      await answerCorrectAndContinue(page, question);

      if (index === 4) {
        await expect.poll(async () => (await readActiveSession(page))?.currentIndex).toBe(5);
        await waitForProgressSaved(page);
        const beforeReload = (await readActiveSession(page))!;
        expect(Object.keys(beforeReload.answers)).toHaveLength(5);
        await page.reload();
        const afterReload = (await readActiveSession(page))!;
        expect(afterReload.questionIds).toEqual(beforeReload.questionIds);
        expect(afterReload.currentIndex).toBe(5);
        expect(afterReload.answers).toEqual(beforeReload.answers);
        await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", session.questionIds[5]!);
      }
    }

    await expect(page.locator("[data-session-result]")).toBeVisible();
    await expect(page.getByRole("heading", { name: "10 dari 10 benar" })).toBeVisible();
    await expect(page.locator(`[data-date-stamp][data-exam="${exam}"]`)).toBeVisible();
    expect(visited).toEqual(session.questionIds);
    const final = await readGuest(page);
    expect(final.activeSession).toBeNull();
    expect(final.completedSessions.at(-1)).toMatchObject({ exam, total: 10, correct: 10 });
    expect(final.practiceAttempts.filter((attempt) => attempt.sessionId === session.id).every(
      (attempt) => byId.get(attempt.questionId)?.exam === exam,
    )).toBe(true);
  });

  test(`simulasi ${EXAM_INFO[exam].name} terbuka sampai soal pertama`, async ({ page }) => {
    const initial = createDefaultGuestState();
    await seedCompletedGuest(page, {
      onboarding: { ...initial.onboarding, exam, step: "complete", targetMinutes: 5 },
    });
    const fixture = mockContent(exam);
    await page.goto("/ujian");
    await page.getByRole("button", { name: "Mulai simulasi mini" }).click();
    const responsePromise = page.waitForResponse((response) =>
      response.url().endsWith("/api/mock/session") && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Mulai simulasi", exact: true }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.exam).toBe(exam);
    expect(body.totalQuestionCount).toBe(12);
    expect(body.questions[0].id).toBe(fixture.questions[0]!.id);
    expect(body.sections).toHaveLength(timedSections[exam].length);
    const firstSection = body.sections[0];
    const expectedDuration = exam === "jft"
      ? Math.round(JFT_TOTAL_MINUTES * 60_000 * 12 / JFT_REFERENCE_QUESTION_COUNT)
      : Math.round(
        timedSections[exam][0]!.minutes! * 60_000 * firstSection.questionCount
        / timedSections[exam][0]!.approxQuestionCount!,
      );
    expect(body.deadlineAt - body.startedAt).toBe(expectedDuration);
    expect(() => assertSafePreSubmission(body, fixture.questions)).not.toThrow();
    await expect(page.locator('[role="group"][aria-label="Pilihan jawaban simulasi"] button')).toHaveCount(4);
    await expect(page.getByRole("heading", { name: timedSections[exam][0]!.label, exact: true })).toBeVisible();
  });
}
