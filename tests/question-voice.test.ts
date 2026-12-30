import { describe, expect, it } from "vitest";

import { EXAM_IDS, QUESTION_TYPE_META } from "@/config/exams";
import { questionVoiceUrl } from "@/config/voice";
import { trainSummary } from "@/components/ResultTrain";
import { loadExamContentPackage } from "@/content/exam-package";
import { questionVoiceSchema } from "@/content/voice-schema";
import { choiceAt } from "@/lib/question-voice";

/** Membacakan soal jenis ini sebelum dijawab sama saja dengan memberi jawabannya. */
const spoken = new Set(["kanji_reading", "jft_kanji_reading", "kanji_writing", "vocabulary_paraphrase", "sentence_ordering"]);

describe("suara soal", () => {
  it("menunjuk pilihan yang sedang dibaca", () => {
    const marks = [[-1, 0.1], [0, 2], [1, 3.5]] as const;
    expect(choiceAt(marks, 0)).toBeNull();
    expect(choiceAt(marks, 1.9)).toBeNull();
    expect(choiceAt(marks, 2)).toBe(0);
    expect(choiceAt(marks, 9)).toBe(1);
  });

  it("diminta lewat alamat situs sendiri", () => {
    expect(questionVoiceUrl("0123456789abcd")).toBe("/suara-soal/v1/0123456789abcd.mp3");
  });

  it("menolak suara soal tanpa tanda waktu", () => {
    expect(questionVoiceSchema.safeParse({ question: "0123456789abcd" }).success).toBe(false);
  });

  it.each(EXAM_IDS)("%s cocok dengan soalnya dan tidak membocorkan jawaban", (exam) => {
    const { questions, voices } = loadExamContentPackage(exam);
    const byId = new Map(questions.map((question) => [question.id, question]));
    for (const [id, voice] of Object.entries(voices)) {
      const question = byId.get(id);
      expect(question, id).toBeDefined();
      // Suara pilihan hanya untuk soal mendengar, selain itu hanya untuk soal tulis.
      const listening = QUESTION_TYPE_META[question!.type].listening;
      expect(Boolean(voice.options), id).toBe(listening);
      expect(Boolean(voice.question || voice.sentence), id).toBe(!listening);
      if (voice.options) expect(voice.optionMarks!.map(([index]) => index), id).toEqual(question!.choices.map((_, index) => index));
      if (voice.question) expect(spoken.has(question!.type), id).toBe(false);
      for (const [choiceIndex] of voice.marks ?? []) expect(choiceIndex, id).toBeLessThan(question!.choices.length);
    }
    for (const question of questions) {
      if (!QUESTION_TYPE_META[question.type].listening) expect(voices[question.id], question.id).toBeDefined();
    }
  });

  it("merangkum gerbong tanpa menyebut yang kosong", () => {
    expect(trainSummary(["right", "fixed", "right"])).toBe("2 benar langsung, 1 diperbaiki");
  });
});
