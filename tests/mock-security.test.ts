import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { questionSchema, type Question } from "@/content/schema";
import { MemoryMockSessionStore } from "@/server/mock/store";
import { createMockSession, toPublicMockSession } from "@/server/mock/service";
import { assertSafePreSubmission, scanMockSecretMarkers } from "../scripts/mock-secret-scan";

const questions = (["n5", "jft"] as const).flatMap((exam) => {
  const raw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", "mock", exam, "questions.json"), "utf8"));
  return (raw as unknown[]).map((item) => questionSchema.parse(item));
}) as Question[];

describe("proyeksi rahasia simulasi", () => {
  it("tidak memakai awalan internal pada pembahasan yang terlihat pengguna", () => {
    expect(questions.every((question) => !/^Pembahasan unik mock /u.test(question.explanation))).toBe(true);
  });

  it("membentuk respons awal hanya dari kolom yang diizinkan", async () => {
    const examQuestions = questions.filter((question) => question.exam === "n5");
    const session = await createMockSession(new MemoryMockSessionStore(), { questions: examQuestions, stimuli: [] }, "n5", "owner", "session", 0);
    const view = toPublicMockSession(session, { questions: examQuestions, stimuli: [] }, 1000);
    expect(() => assertSafePreSubmission(view, questions)).not.toThrow();
    expect(view.questions[0]).toEqual({
      id: "mock-n5-draft-001",
      questionIndex: 0,
      type: "kanji_reading",
      timedSection: "vocabulary",
      scoringSection: "language_reading",
      order: 1,
      prompt: examQuestions[0]!.prompt,
      choices: examQuestions[0]!.choices.map((choice) => ({ text: choice.text })),
      audio: null,
    });
    expect(view.result).toBeNull();
    expect(view.questions).toHaveLength(4);
    expect(view.totalQuestionCount).toBe(12);
    expect(view.unansweredCount).toBe(12);
  });

  it("terbukti gagal jika kunci sengaja dibocorkan", () => {
    expect(() => assertSafePreSubmission({ question: { answerIndex: 2 } }, questions)).toThrow(/answerIndex/);
    expect(() => assertSafePreSubmission({ leak: questions[0]!.evidence }, questions)).toThrow(/PENANDA_KUNCI/);
  });

  it("terbukti gagal jika pembahasan sengaja dibocorkan", () => {
    expect(() => assertSafePreSubmission({ leak: questions[0]!.explanation }, questions)).toThrow(/図書館 dibaca/);
    expect(() => assertSafePreSubmission({ explanation: "bocor" }, questions)).toThrow(/field:explanation/);
  });

  it("terbukti gagal jika transkrip sengaja dibocorkan", () => {
    const audio = questions.find((question) => question.audioSegments.length)!;
    expect(() => assertSafePreSubmission({ leak: audio.audioSegments[0]!.script }, questions)).toThrow(/TRANSKRIP_UNIK/);
    expect(() => assertSafePreSubmission({ audioSegments: audio.audioSegments }, questions)).toThrow(/audioSegments/);
  });

  it("terbukti gagal jika urutan benar sengaja dibocorkan", () => {
    const ordered = questions.find((question) => question.type === "sentence_ordering");
    if (!ordered || ordered.type !== "sentence_ordering") {
      throw new Error("Soal susun kalimat tidak ditemukan");
    }
    expect(() => assertSafePreSubmission({ correctOrder: ordered.correctOrder }, questions)).toThrow(/correctOrder/);
    expect(scanMockSecretMarkers(JSON.stringify({ correctOrder: ordered.correctOrder }), questions)).toContain("0,1,2,3");
  });

  it("mendeteksi ketiga jenis penanda pada HTML atau bundle mentah", () => {
    const key = questions[0]!.evidence;
    const explanation = questions[0]!.explanation;
    const transcript = questions.find((question) => question.audioSegments.length)!.audioSegments[0]!.script;
    expect(scanMockSecretMarkers(`${key} ${explanation} ${transcript}`, questions)).toHaveLength(3);
  });
});
