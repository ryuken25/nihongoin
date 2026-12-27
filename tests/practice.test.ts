import { describe, expect, it } from "vitest";

import { EXAM_IDS, practiceQuotas, QUESTION_TYPE_META, type QuestionType } from "@/config/exams";
import { loadPracticeContent } from "@/content/practice-reader";
import { questionSchema, type Question } from "@/content/schema";
import {
  FIRST_PRACTICE_QUESTION_IDS,
  makeActiveSession,
  selectFirstPracticeQuestions,
  selectPracticeQuestions,
} from "@/lib/practice";
import { createDefaultGuestState, isOnboardingComplete, normalizeGuestState } from "@/lib/guest";
import type { ReviewRecord } from "@/lib/review";

const content = loadPracticeContent("n5");

function makeQuestion(
  id: string,
  order: number,
  options: { type?: QuestionType; stimulusId?: string } = {},
): Question {
  const type = options.type ?? "kanji_reading";
  const listening = QUESTION_TYPE_META[type].listening;
  return questionSchema.parse({
    id,
    exam: "n5",
    type,
    timedSection: listening ? "listening" : "vocabulary",
    scoringSection: listening ? "listening" : "language_reading",
    stimulusId: options.stimulusId,
    order,
    prompt: "これは fixture の問題です。",
    choices: [{ text: "一" }, { text: "二" }, { text: "三" }, { text: "四" }],
    answerIndex: 0,
    translation: "Fixture soal latihan.",
    explanation: "Penjelasan fixture.",
    whyWrong: [1, 2, 3].map((choiceIndex) => ({ choiceIndex, reason: "Bukan jawaban fixture." })),
    evidence: "Bukti fixture.",
    tags: ["fixture"],
    difficulty: 1,
    version: 1,
    status: "ai_checked",
    choiceMode: listening ? "audioOnly" : "text",
    audioSegments: listening ? [{
      speaker: "misaki",
      reading: "これはテストです。",
      script: "これはテストです。",
    }] : [],
  });
}

function makeQuestions(count: number) {
  return Array.from({ length: count }, (_, index) => makeQuestion(`fixture-${index + 1}`, index + 1));
}

function makeReview(dueDate: string, lastReviewedAt: string): ReviewRecord {
  return { stage: 0, dueDate, lastResult: "wrong", correctCount: 0, wrongCount: 1, lastReviewedAt };
}

describe("bank dan pemilihan soal latihan", () => {
  it.each(EXAM_IDS)("latihan pertama %s memakai lima soal dari ujian yang dipilih", (exam) => {
    const selected = selectFirstPracticeQuestions(loadPracticeContent(exam).questions, exam);
    expect(selected).toHaveLength(5);
    expect(selected.every((question) => question.exam === exam)).toBe(true);
    expect(new Set(selected.map((question) => question.id)).size).toBe(5);
  });

  it("memenuhi jumlah minimal dan mewakili semua jenis N5", () => {
    expect(content.questions.length).toBeGreaterThanOrEqual(27);
    expect(content.questions.every((question) => question.exam === "n5")).toBe(true);
    const required = Object.entries(practiceQuotas.n5)
      .filter(([, quota]) => (quota ?? 0) > 0)
      .map(([type]) => type)
      .sort();
    expect(required.length).toBeGreaterThan(0);
    expect([...new Set(content.questions.map((question) => question.type))].sort()).toEqual(required);
  });

  it("memisahkan identitas review dan melengkapi metadata reviewed", () => {
    for (const item of [...content.questions, ...content.stimuli]) {
      expect(item.review ? "writer" in item.review : false, item.id).toBe(false);
      expect(item.review ? "checker" in item.review : false, item.id).toBe(false);
      expect(item.review ? "checkedBy" in item.review : false, item.id).toBe(false);
      if (item.status !== "reviewed") continue;
      expect(item.review?.checkedAt, item.id).toBeTruthy();
      expect(item.review?.method, item.id).toBeTruthy();
      expect(item.review?.checkedVersion, item.id).toBe(item.version);
    }
  });

  it("mengacak soal baru dengan seed yang dapat diulang", () => {
    const questions = makeQuestions(8);
    const input = { exam: "n5", count: 5, todayKey: "2026-01-10" } as const;
    const first = selectPracticeQuestions(questions, { ...input, seed: "sesi-a" });
    const repeated = selectPracticeQuestions(questions, { ...input, seed: "sesi-a" });
    const other = selectPracticeQuestions(questions, { ...input, seed: "sesi-b" });
    expect(first).toHaveLength(5);
    expect(first.map((question) => question.id)).toEqual(repeated.map((question) => question.id));
    expect(first.map((question) => question.id)).not.toEqual(other.map((question) => question.id));
  });

  it("mendahulukan ulangan, soal baru, lalu riwayat paling lama", () => {
    const questions = [
      makeQuestion("baru", 1),
      makeQuestion("terlama", 2),
      makeQuestion("jatuh-tempo", 3),
      makeQuestion("kemarin", 4),
    ];
    const selected = selectPracticeQuestions(questions, {
      exam: "n5",
      count: 4,
      seed: "prioritas",
      todayKey: "2026-01-10",
      reviews: { "jatuh-tempo": makeReview("2026-01-10", "2026-01-01T08:00:00") },
      lastAnsweredAt: {
        "jatuh-tempo": "2026-01-01T08:00:00",
        terlama: "2026-01-02T08:00:00",
        kemarin: "2026-01-09T08:00:00",
      },
    });
    expect(selected.map((question) => question.id)).toEqual(["jatuh-tempo", "baru", "terlama", "kemarin"]);
  });

  it("mengacak sesama riwayat pada hari yang sama dengan seed sesi", () => {
    const questions = ["a", "b", "c", "d"].map((id, index) => makeQuestion(id, index + 1));
    const lastAnsweredAt = Object.fromEntries(questions.map((question, index) => [question.id, `2026-01-0${index % 2 + 1}T08:00:00`]));
    const input = { exam: "n5", count: 4, todayKey: "2026-01-10", lastAnsweredAt } as const;
    const first = selectPracticeQuestions(questions, { ...input, seed: "sesi-lama-a" });
    expect(first.map((question) => question.id)).toEqual(selectPracticeQuestions(questions, { ...input, seed: "sesi-lama-a" }).map((question) => question.id));
    expect(first.slice(0, 2).map((question) => lastAnsweredAt[question.id])).toEqual(["2026-01-01T08:00:00", "2026-01-01T08:00:00"]);
    expect(first.slice(2).map((question) => lastAnsweredAt[question.id])).toEqual(["2026-01-02T08:00:00", "2026-01-02T08:00:00"]);
  });

  it("menyimpan seed dan urutan soal di sesi aktif", () => {
    const selected = selectPracticeQuestions(makeQuestions(8), { exam: "n5", count: 5, seed: "sesi-simpan" });
    const session = makeActiveSession(selected, "n5", false, "sesi-simpan");
    expect(session?.seed).toBe("sesi-simpan");
    expect(session?.questionIds).toEqual(selected.map((question) => question.id));
  });

  it("melanjutkan sesi lama tanpa mengubah urutan soalnya", () => {
    const questionIds = ["fixture-lama-a", "fixture-lama-b"];
    const previous = {
      ...createDefaultGuestState(),
      activeSession: {
        id: "sesi-lama",
        exam: "n5",
        questionIds,
        currentIndex: 1,
        answers: {},
        startedAt: "2026-01-01T08:00:00",
        firstPractice: false,
      },
    };
    const restored = normalizeGuestState(previous);
    expect(restored.activeSession?.seed).toBe("sesi-lama");
    expect(restored.activeSession?.questionIds).toEqual(questionIds);
    expect(restored.activeSession?.currentIndex).toBe(1);
  });

  it("membuka aplikasi setelah ujian dan target dipilih", () => {
    const initial = createDefaultGuestState();
    expect(isOnboardingComplete(initial)).toBe(false);
    const selected = {
      ...initial,
      onboarding: { ...initial.onboarding, step: "start" as const, targetMinutes: 10 as const },
    };
    expect(isOnboardingComplete(selected)).toBe(true);
  });

  it("membuka data tamu lama dan mempertahankan sesi latihan pertamanya", () => {
    const initial = createDefaultGuestState();
    const previous = {
      ...initial,
      onboarding: { ...initial.onboarding, step: "first_practice" as const, targetMinutes: 10 as const },
      activeSession: {
        id: "sesi-pertama-lama",
        seed: "sesi-pertama-lama",
        exam: "n5" as const,
        questionIds: ["soal-a", "soal-b", "soal-c", "soal-d", "soal-e"],
        currentIndex: 2,
        answers: { "soal-a": { choiceIndex: 1, correct: true } },
        startedAt: "2026-01-01T08:00:00",
        firstPractice: true,
      },
    };
    const restored = normalizeGuestState(previous);
    expect(restored.onboarding.step).toBe("complete");
    expect(restored.activeSession).toMatchObject({
      id: "sesi-pertama-lama",
      currentIndex: 2,
      questionIds: previous.activeSession.questionIds,
      answers: previous.activeSession.answers,
    });
  });

  it("latihan pertama memakai lima soal tetap dengan jenis berbeda", () => {
    const types = ["kanji_reading", "kanji_writing", "vocabulary_context", "grammar_form", "listening_quick_response"] as const;
    const questions = FIRST_PRACTICE_QUESTION_IDS.map((id, index) => makeQuestion(id, index + 1, { type: types[index] }));
    const first = selectFirstPracticeQuestions(questions, "n5");
    const repeated = selectFirstPracticeQuestions(questions, "n5");
    expect(first.map((question) => question.id)).toEqual([...FIRST_PRACTICE_QUESTION_IDS]);
    expect(new Set(first.map((question) => question.type)).size).toBe(5);
    expect(repeated.map((question) => question.id)).toEqual(first.map((question) => question.id));
  });

  it("tidak memecah soal dengan stimulus yang sama saat ulangan", () => {
    const questions = [
      makeQuestion("kelompok-a", 1, { stimulusId: "fixture-stimulus" }),
      makeQuestion("kelompok-b", 2, { stimulusId: "fixture-stimulus" }),
      makeQuestion("lain", 3),
    ];
    const selected = selectPracticeQuestions(questions, {
      exam: "n5",
      count: 1,
      questionIds: ["kelompok-a"],
      seed: "ulangan-kelompok",
    });
    expect(selected.map((question) => question.id)).toEqual(["kelompok-a", "kelompok-b"]);
    expect(selected.map((question) => question.stimulusId)).toEqual(["fixture-stimulus", "fixture-stimulus"]);
  });

  it("dapat memfilter jenis mendengar dan seluruh medianya punya penutur", () => {
    const questions = [
      makeQuestion("audio-a", 1, { type: "listening_task" }),
      makeQuestion("audio-b", 2, { type: "listening_task" }),
      makeQuestion("teks", 3),
    ];
    const selected = selectPracticeQuestions(questions, { exam: "n5", count: 20, type: "listening_task", seed: "mendengar" });
    expect(selected).toHaveLength(2);
    expect(selected.every((question) => QUESTION_TYPE_META[question.type as QuestionType].listening)).toBe(true);
    expect(selected.every((question) => question.audioSegments.every((segment) => segment.reading.length > 0))).toBe(true);
  });

  it("membawa seluruh anggota stimulus ke kelompok prioritas ulangan", () => {
    const questions = [
      makeQuestion("kelompok-a", 1, { stimulusId: "fixture-stimulus" }),
      makeQuestion("kelompok-b", 2, { stimulusId: "fixture-stimulus" }),
      makeQuestion("lain", 3),
    ];
    const selected = selectPracticeQuestions(questions, {
      exam: "n5",
      count: 2,
      seed: "kelompok-jatuh-tempo",
      todayKey: "2026-01-10",
      reviews: { "kelompok-a": makeReview("2026-01-09", "2026-01-08T08:00:00") },
    });
    expect(selected.map((question) => question.id)).toEqual(["kelompok-a", "kelompok-b"]);
  });
});
