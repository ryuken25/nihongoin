import { describe, expect, it } from "vitest";

import { EXAM_IDS, timedSections, type ExamId } from "@/config/exams";
import { SPOKEN_CHOICE_TYPES, TRYOUT_PLAN, tryoutMinutes, tryoutQuestionCount } from "@/config/tryout";
import { estimateScore } from "@/lib/mock/estimate";
import type { MockAction, MockSessionRecord } from "@/lib/mock/types";
import { loadMockContent } from "@/server/mock/runtime";
import { applyMockAction, createMockSession, loadOwnedSession, MockRuleError, toPublicMockSession } from "@/server/mock/service";
import { MemoryMockSessionStore } from "@/server/mock/store";
import { hasTryoutContent, pickTryoutQuestions } from "@/server/mock/tryout";

const START = Date.parse("2030-01-02T03:04:05.000Z");
const OWNER = "pemilik-a";
const JLPT = EXAM_IDS.filter((exam) => exam !== "jft");

async function makeSession(exam: ExamId) {
  const store = new MemoryMockSessionStore();
  const content = await loadMockContent(exam, "full");
  const session = await createMockSession(store, content, exam, OWNER, `sesi-${exam}`, START, undefined, pickTryoutQuestions(content, exam));
  const act = (action: MockAction, now = START + 1000) => applyMockAction(store, content, OWNER, session.id, action, now);
  return { store, content, session, act };
}

describe("susunan try out penuh", () => {
  it("memakai jumlah soal dan waktu ujian sekarang", () => {
    expect(EXAM_IDS.map((exam) => [exam, tryoutQuestionCount(exam), tryoutMinutes(exam)])).toEqual([
      ["n5", 67, 90], ["n4", 85, 115], ["n3", 101, 140], ["n2", 101, 155], ["n1", 96, 165], ["jft", 48, 60],
    ]);
  });

  it.each(EXAM_IDS)("%s selalu punya stok yang cukup, urut, tanpa soal kembar", async (exam) => {
    const content = await loadMockContent(exam, "full");
    expect(hasTryoutContent(content, exam)).toBe(true);
    for (let round = 0; round < 15; round += 1) {
      const questions = pickTryoutQuestions(content, exam);
      const expected = timedSections[exam].flatMap((section) =>
        TRYOUT_PLAN[exam][section.id]!.flatMap(([type, count]) => Array.from({ length: count }, () => type)));
      expect(questions.map((question) => question.type)).toEqual(expected);
      expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length);
      expect(questions.every((question) => question.status !== "draft")).toBe(true);
      // Soal dengan teks yang sama berdampingan.
      const texts = questions.map((question) => question.stimulusId).filter((id, index, all) => id && id !== all[index - 1]);
      expect(new Set(texts).size).toBe(texts.length);
      for (const question of questions.filter((item) => item.type === "grammar_in_text")) {
        expect(questions.filter((item) => item.stimulusId === question.stimulusId)).toHaveLength(4);
      }
    }
  });

  it("mendahulukan soal yang belum keluar di try out sebelumnya", async () => {
    const content = await loadMockContent("n5", "full");
    const first = new Set(pickTryoutQuestions(content, "n5").map((question) => question.id));
    const second = pickTryoutQuestions(content, "n5", first);
    const repeated = second.filter((question) => first.has(question.id) && question.type.startsWith("vocabulary"));
    expect(repeated).toEqual([]);
  });
});

describe("sesi try out penuh", () => {
  it.each(JLPT)("%s memberi tiap sesi waktu aslinya dan pindah sendiri saat habis", async (exam) => {
    const { store, content, session } = await makeSession(exam);
    let begin = START;
    for (const [index, section] of timedSections[exam].entries()) {
      const current: MockSessionRecord = await loadOwnedSession(store, content, OWNER, session.id, begin);
      expect(current.activeSectionIndex).toBe(index);
      expect(current.sections[index]!.deadlineAt).toBe(begin + section.minutes! * 60_000);
      begin += section.minutes! * 60_000;
    }
    const done = await loadOwnedSession(store, content, OWNER, session.id, begin);
    expect(done).toMatchObject({ status: "submitted", submittedAt: begin });
    expect(begin - START).toBe(tryoutMinutes(exam) * 60_000);
  });

  it("memberi JFT satu waktu 60 menit", async () => {
    const { store, content, session } = await makeSession("jft");
    expect((await loadOwnedSession(store, content, OWNER, session.id, START + 3_599_000)).status).toBe("active");
    expect((await loadOwnedSession(store, content, OWNER, session.id, START + 3_600_000)).status).toBe("submitted");
  });

  it.each(JLPT)("%s menjalankan bagian mendengar searah dan menyembunyikan teksnya", async (exam) => {
    const { content, session, act } = await makeSession(exam);
    let current = session;
    for (let index = 0; index < timedSections[exam].length - 1; index += 1) current = await act({ type: "finishSection" });
    const view = toPublicMockSession(current, content, START + 1000);
    const section = view.sections[view.activeSectionIndex]!;
    expect(section).toMatchObject({ id: "listening", canGoBackward: false, canSkip: false, canMark: false, maxAudioPlays: 1 });
    expect(view.questions).toHaveLength(1);
    expect(view.questions[0]!.prompt).toBe("");
    const first = view.currentQuestionIndex;
    await act({ type: "playAudio", questionId: view.questions[0]!.id });
    await expect(act({ type: "playAudio", questionId: view.questions[0]!.id })).rejects.toMatchObject({ code: "AUDIO_LIMIT" });
    await expect(act({ type: "navigate", questionIndex: first + 2 })).rejects.toBeInstanceOf(MockRuleError);
    for (let index = first + 1; index < first + section.questionCount; index += 1) {
      current = await act({ type: "navigate", questionIndex: index });
      const shown = toPublicMockSession(current, content, START + 1000).questions.at(-1)!;
      expect(shown.audio?.audioSrc, shown.id).toBeTruthy();
      if (SPOKEN_CHOICE_TYPES.has(shown.type)) {
        expect(shown.spokenChoices, shown.id).toBeDefined();
        expect(shown.spokenChoices!.marks).toHaveLength(shown.choices.length);
        expect(shown.choices.every((choice) => choice.text === undefined)).toBe(true);
      } else expect(shown.choices.every((choice) => choice.text)).toBe(true);
    }
    await expect(act({ type: "navigate", questionIndex: first })).rejects.toMatchObject({ code: "BACKWARD_FORBIDDEN" });
  });

  it("tidak mengirim kunci sebelum dikumpulkan dan memberi rapor sesudahnya", async () => {
    const { content, session, act } = await makeSession("n4");
    const before = JSON.stringify(toPublicMockSession(session, content, START));
    expect(before).not.toContain("answerIndex");
    expect(before).not.toContain("correctIndex");
    expect(before).not.toContain("explanation");
    const byId = new Map(content.questions.map((question) => [question.id, question]));
    for (const id of session.questionIds.slice(0, 28)) await act({ type: "answer", questionId: id, choiceIndex: byId.get(id)!.answerIndex });
    await act({ type: "finishSection" });
    await act({ type: "finishSection" });
    const done = await act({ type: "submit", confirm: true }, START + 60_000);
    const result = toPublicMockSession(done, content, START + 60_000).result!;
    expect(result).toMatchObject({ correct: 28, total: 85, usedMs: 60_000 });
    expect(result.estimate).toMatchObject({ max: 180, passScore: 90, passed: false });
    expect(result.types!.reduce((sum, item) => sum + item.total, 0)).toBe(85);
    expect(result.reviews.every((review) => review.question.choices.every((choice) => choice.text || choice.imageSrc))).toBe(true);
    expect(result.reviews.every((review) => review.question.prompt)).toBe(true);
  });
});

describe("perkiraan nilai", () => {
  const answers = (counts: Record<string, [number, number]>) => Object.entries(counts).flatMap(([scoringSection, [right, total]]) =>
    Array.from({ length: total }, (_, index) => ({ scoringSection, correct: index < right })));

  it("menghitung total dan batas minimum tiap kelompok", () => {
    expect(estimateScore("n3", answers({ language: [10, 10], reading: [10, 10], listening: [10, 10] }))).toMatchObject({ total: 180, passed: true });
    expect(estimateScore("n3", answers({ language: [10, 10], reading: [10, 10], listening: [1, 10] }))).toMatchObject({ total: 126, passed: false });
    expect(estimateScore("n5", answers({ language_reading: [0, 10], listening: [0, 10] }))).toMatchObject({ total: 0, passed: false });
  });

  it("memakai skala 10 sampai 250 untuk JFT", () => {
    expect(estimateScore("jft", answers({ a: [0, 10] }))).toMatchObject({ total: 10, max: 250, level: null });
    expect(estimateScore("jft", answers({ a: [10, 10] }))).toMatchObject({ total: 250, level: "A2.2", passed: true });
  });
});
