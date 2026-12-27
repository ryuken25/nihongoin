import { describe, expect, it } from "vitest";

import type { QuestionType } from "@/config/exams";
import { loadPracticeContent } from "@/content/practice-reader";
import { questionSchema, type Question } from "@/content/schema";
import {
  buildLevelSession,
  isQuestionReadyForSession,
  buildRandomSession,
  createSessionRetryState,
  recordStorySessionAnswer,
} from "@/lib/lesson-session";
import type { ReviewRecord } from "@/lib/review";

const lessonId = "n5/baru-sampai/belanja-konbini";
const simpleTypes = [
  "kanji_reading",
  "kanji_writing",
  "vocabulary_context",
  "grammar_form",
  "vocabulary_paraphrase",
] as const;

function makeQuestion(id: string, index: number, type: QuestionType): Question {
  const grammar = type === "grammar_form";
  return questionSchema.parse({
    id,
    exam: "n5",
    type,
    timedSection: grammar ? "grammar_reading" : "vocabulary",
    scoringSection: "language_reading",
    order: index + 1,
    prompt: "これは テストです。",
    choices: [{ text: "一" }, { text: "二" }, { text: "三" }, { text: "四" }],
    answerIndex: index % 4,
    translation: "Ini soal uji.",
    explanation: "Jawabannya cocok dengan konteks.",
    whyWrong: [0, 1, 2, 3]
      .filter((choiceIndex) => choiceIndex !== index % 4)
      .map((choiceIndex) => ({ choiceIndex, reason: "Pilihan ini tidak cocok dengan pola." })),
    evidence: "Kalimat uji hanya memiliki satu jawaban.",
    tags: ["uji"],
    difficulty: index % 3 + 1,
    version: 1,
    status: "draft",
    choiceMode: "text",
    audioSegments: [],
  });
}

function makePool(count: number): Question[] {
  return Array.from({ length: count }, (_, index) =>
    makeQuestion(`soal-${String(index + 1).padStart(2, "0")}`, index, simpleTypes[index % simpleTypes.length]!),
  );
}

function review(dueDate: string): ReviewRecord {
  return {
    stage: 0,
    dueDate,
    lastResult: "wrong",
    correctCount: 0,
    wrongCount: 1,
    lastReviewedAt: "2026-01-01T08:00:00.000Z",
  };
}

function expectTypeRunsAtMostTwo(questions: Question[]): void {
  let previous = "";
  let run = 0;
  for (const question of questions) {
    run = question.type === previous ? run + 1 : 1;
    previous = question.type;
    expect(run).toBeLessThanOrEqual(2);
  }
}

describe("penyusun sesi bercerita", () => {
  it("membuat sesi level dari sepuluh soal siap dan mengulang seed", () => {
    const questions = loadPracticeContent("n5").questions;
    const options = {
      exam: "n5",
      lessonId,
      questions,
      seed: "level-konbini",
      todayKey: "2026-01-10",
    } as const;
    const first = buildLevelSession(options)!;
    const repeated = buildLevelSession(options)!;
    expect(first.questions).toHaveLength(10);
    expect(first.questionIds).toEqual(repeated.questionIds);
    expect(first.taughtQuestionIds).toHaveLength(10);
    expect(first.reviewQuestionIds).toHaveLength(0);
    expect(first.questions.every(isQuestionReadyForSession)).toBe(true);
    expect(new Set(first.questions.map((question) => question.type)).size).toBeGreaterThanOrEqual(4);
    expect(first.questions[0]?.difficulty).toBe(Math.min(...first.questions.map((question) => question.difficulty)));
    expectTypeRunsAtMostTwo(first.questions);
  });

  it("menyusun sesi kelima level dengan cepat untuk banyak seed", () => {
    const questions = loadPracticeContent("n5").questions;
    const start = performance.now();
    let built = 0;
    for (const id of ["kenalan", "belanja-konbini", "angka-harga", "naik-kereta", "janjian"]) {
      for (let seed = 0; seed < 6; seed += 1) {
        const plan = buildLevelSession({ exam: "n5", lessonId: `n5/baru-sampai/${id}`, questions, seed: `cepat-${seed}`, todayKey: "2026-01-10" })!;
        expect(plan.questions).toHaveLength(10);
        expectTypeRunsAtMostTwo(plan.questions);
        built += 1;
      }
    }
    expect((performance.now() - start) / built).toBeLessThan(500);
  });

  it("membatasi ulangan dan menghindari tiga sesi terakhir saat stok cukup", () => {
    const questions = makePool(24);
    const reviews = Object.fromEntries(
      questions.slice(0, 4).map((question) => [question.id, review("2026-01-10")]),
    );
    const lastAnsweredAt = Object.fromEntries(
      questions.slice(0, 4).map((question) => [question.id, "2026-01-01T08:00:00.000Z"]),
    );
    const recentIds = questions.slice(0, 16).map((question) => question.id);
    const plan = buildRandomSession({
      exam: "n5",
      questions,
      reviews,
      lastAnsweredAt,
      recentSessions: [{ questionIds: recentIds }],
      seed: "acak-utama",
      todayKey: "2026-01-10",
    })!;
    expect(plan.questions).toHaveLength(10);
    expect(plan.reviewQuestionIds.length).toBeLessThanOrEqual(3);
    expect(plan.recentFallbackQuestionIds).toEqual([]);
    expect(new Set(plan.questions.map((question) => question.type)).size).toBeGreaterThanOrEqual(4);
    expect(plan.questions[0]?.difficulty).toBe(Math.min(...plan.questions.map((question) => question.difficulty)));
    expectTypeRunsAtMostTwo(plan.questions);
    for (const id of plan.questionIds) {
      if (recentIds.includes(id)) expect(reviews[id]).toBeDefined();
    }
  });

  it("membuat latihan acak dari bank soal aplikasi", () => {
    const plan = buildRandomSession({
      exam: "n5",
      questions: loadPracticeContent("n5").questions,
      seed: "acak-aplikasi",
      todayKey: "2026-01-10",
    });
    expect(plan).not.toBeNull();
    expect(plan!.questions).toHaveLength(10);
    expect(new Set(plan!.questions.map((question) => question.type)).size).toBeGreaterThanOrEqual(4);
    expectTypeRunsAtMostTwo(plan!.questions);
  });

  it("memakai soal sesi terakhir hanya ketika stok habis", () => {
    const questions = makePool(10);
    const plan = buildRandomSession({
      exam: "n5",
      questions,
      recentSessions: [{ questionIds: questions.map((question) => question.id) }],
      seed: "stok-habis",
      todayKey: "2026-01-10",
    })!;
    expect(plan.questions).toHaveLength(10);
    expect(plan.recentFallbackQuestionIds).toHaveLength(10);
    expectTypeRunsAtMostTwo(plan.questions);
  });
});

describe("pengulangan jawaban salah", () => {
  it("menambahkan satu pengulangan di akhir dan menjadwalkan ulangan", () => {
    const initial = createSessionRetryState(["a", "b"]);
    const wrong = recordStorySessionAnswer(initial, {
      questionId: "a",
      correct: false,
      answeredAt: "2026-01-10T08:00:00.000Z",
      localDate: "2026-01-10",
    });
    expect(wrong.session.questionIds).toEqual(["a", "b", "a"]);
    expect(wrong.review).toMatchObject({ dueDate: "2026-01-11", lastResult: "wrong" });

    const wrongAgain = recordStorySessionAnswer(wrong.session, {
      questionId: "a",
      correct: false,
      previousReview: wrong.review!,
      answeredAt: "2026-01-10T08:05:00.000Z",
      localDate: "2026-01-10",
    });
    expect(wrongAgain.session.questionIds).toEqual(["a", "b", "a"]);
    expect(wrongAgain.review?.wrongCount).toBe(2);

    const correct = recordStorySessionAnswer(wrongAgain.session, {
      questionId: "b",
      correct: true,
      answeredAt: "2026-01-10T08:06:00.000Z",
      localDate: "2026-01-10",
    });
    expect(correct.session.questionIds).toEqual(["a", "b", "a"]);
    expect(correct.review).toBeNull();
  });
});
