import { describe, expect, it } from "vitest";

import { practiceQuotas, QUESTION_TYPE_META, type QuestionType } from "@/config/exams";
import { loadPracticeContent } from "@/content/practice-reader";
import { makeActiveSession, selectFirstPracticeQuestions, selectPracticeQuestions } from "@/lib/practice";
import { createDefaultGuestState, normalizeGuestState } from "@/lib/guest";
import type { ReviewRecord } from "@/lib/review";
import type { Question } from "@/content/schema";

const content = loadPracticeContent("n5");

function makeQuestion(id: string, order: number, stimulusId?: string): Question {
  return { ...content.questions[0]!, id, order, stimulusId };
}

function makeReview(dueDate: string, lastReviewedAt: string): ReviewRecord {
  return { stage: 0, dueDate, lastResult: "wrong", correctCount: 0, wrongCount: 1, lastReviewedAt };
}

describe("bank dan pemilihan soal latihan", () => {
  it("punya 20 soal N5 draft yang mewakili semua jenis N5", () => {
    expect(content.questions).toHaveLength(20);
    expect(content.questions.every((question) => question.status === "draft")).toBe(true);
    expect(content.questions.every((question) => question.exam === "n5")).toBe(true);
    const required = Object.entries(practiceQuotas.n5)
      .filter(([, quota]) => (quota ?? 0) > 0)
      .map(([type]) => type)
      .sort();
    expect([...new Set(content.questions.map((question) => question.type))].sort()).toEqual(required);
    expect(required).toHaveLength(14);
  });

  it("mengacak soal baru dengan seed yang dapat diulang", () => {
    const input = { exam: "n5", count: 5, todayKey: "2026-01-10" } as const;
    const first = selectPracticeQuestions(content.questions, { ...input, seed: "sesi-a" });
    const repeated = selectPracticeQuestions(content.questions, { ...input, seed: "sesi-a" });
    const other = selectPracticeQuestions(content.questions, { ...input, seed: "sesi-b" });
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
    const questions = ["a", "b", "c", "d"].map((id, index) => makeQuestion(id, index));
    const lastAnsweredAt = Object.fromEntries(questions.map((question, index) => [question.id, `2026-01-0${index % 2 + 1}T08:00:00`]));
    const input = { exam: "n5", count: 4, todayKey: "2026-01-10", lastAnsweredAt } as const;
    const first = selectPracticeQuestions(questions, { ...input, seed: "sesi-lama-a" });
    expect(first.map((question) => question.id)).toEqual(selectPracticeQuestions(questions, { ...input, seed: "sesi-lama-a" }).map((question) => question.id));
    expect(first.slice(0, 2).map((question) => lastAnsweredAt[question.id])).toEqual(["2026-01-01T08:00:00", "2026-01-01T08:00:00"]);
    expect(first.slice(2).map((question) => lastAnsweredAt[question.id])).toEqual(["2026-01-02T08:00:00", "2026-01-02T08:00:00"]);
  });

  it("menyimpan seed dan urutan soal di sesi aktif", () => {
    const selected = selectPracticeQuestions(content.questions, { exam: "n5", count: 5, seed: "sesi-simpan" });
    const session = makeActiveSession(selected, "n5", false, "sesi-simpan");
    expect(session?.seed).toBe("sesi-simpan");
    expect(session?.questionIds).toEqual(selected.map((question) => question.id));
  });

  it("melanjutkan sesi lama tanpa mengubah urutan soalnya", () => {
    const previous = {
      ...createDefaultGuestState(),
      activeSession: {
        id: "sesi-lama",
        exam: "n5",
        questionIds: ["n5-draft-012", "n5-draft-013"],
        currentIndex: 1,
        answers: {},
        startedAt: "2026-01-01T08:00:00",
        firstPractice: false,
      },
    };
    const restored = normalizeGuestState(previous);
    expect(restored.activeSession?.seed).toBe("sesi-lama");
    expect(restored.activeSession?.questionIds).toEqual(["n5-draft-012", "n5-draft-013"]);
    expect(restored.activeSession?.currentIndex).toBe(1);
  });

  it("latihan pertama memakai lima soal tetap dengan jenis berbeda", () => {
    const first = selectFirstPracticeQuestions(content.questions, "n5");
    const repeated = selectFirstPracticeQuestions(content.questions, "n5");
    expect(first.map((question) => question.id)).toEqual(["n5-draft-001", "n5-draft-003", "n5-draft-005", "n5-draft-008", "n5-draft-016"]);
    expect(new Set(first.map((question) => question.type)).size).toBe(5);
    expect(repeated.map((question) => question.id)).toEqual(first.map((question) => question.id));
  });

  it("tidak memecah soal dengan stimulus yang sama saat ulangan", () => {
    const selected = selectPracticeQuestions(content.questions, {
      exam: "n5",
      count: 1,
      questionIds: ["n5-draft-012"],
      seed: "ulangan-kelompok",
    });
    expect(selected.map((question) => question.id)).toEqual(["n5-draft-012", "n5-draft-013"]);
    expect(selected.map((question) => question.stimulusId)).toEqual(["n5-stim-sabtu", "n5-stim-sabtu"]);
  });

  it("dapat memfilter jenis mendengar dan seluruh medianya punya penutur", () => {
    const selected = selectPracticeQuestions(content.questions, { exam: "n5", count: 20, type: "listening_task", seed: "mendengar" });
    expect(selected).toHaveLength(2);
    expect(selected.every((question) => QUESTION_TYPE_META[question.type as QuestionType].listening)).toBe(true);
    expect(selected.every((question) => question.audioSegments.every((segment) => segment.reading.length > 0))).toBe(true);
  });

  it("membawa seluruh anggota stimulus ke kelompok prioritas ulangan", () => {
    const selected = selectPracticeQuestions(content.questions, {
      exam: "n5",
      count: 2,
      seed: "kelompok-jatuh-tempo",
      todayKey: "2026-01-10",
      reviews: { "n5-draft-012": makeReview("2026-01-09", "2026-01-08T08:00:00") },
    });
    expect(selected.map((question) => question.id)).toEqual(["n5-draft-012", "n5-draft-013"]);
  });
});
