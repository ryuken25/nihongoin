import { describe, expect, it } from "vitest";

import { QUESTION_TYPES } from "@/config/exams";
import {
  getQuestionInstruction,
  QUESTION_INSTRUCTIONS,
} from "@/config/question-instructions";

describe("perintah per jenis soal", () => {
  it("mencakup semua jenis tanpa perintah kosong", () => {
    expect(Object.keys(QUESTION_INSTRUCTIONS).sort()).toEqual([...QUESTION_TYPES].sort());
    for (const type of QUESTION_TYPES) {
      const instruction = QUESTION_INSTRUCTIONS[type];
      for (const text of [instruction.indonesia, instruction.japanese]) {
        expect(text === null || text.trim().length > 0, type).toBe(true);
        if (text !== null) expect(text).not.toMatch(/—|Anda/);
      }
    }
  });

  it("memilih bahasa latihan, simulasi JLPT, dan simulasi JFT", () => {
    expect(getQuestionInstruction("kanji_reading", "id")).toBe("Pilih cara baca kata yang digarisbawahi.");
    expect(getQuestionInstruction("kanji_reading", "ja")).toBe("下線の言葉の読み方を選んでください。");
    expect(getQuestionInstruction("jft_kanji_reading", "id")).toBe("Pilih cara baca kata yang digarisbawahi.");
    expect(getQuestionInstruction("sentence_ordering", "id")).toBe("Pilih kata untuk posisi ★.");
  });

  it("membiarkan pertanyaan utuh tanpa perintah tambahan", () => {
    for (const type of ["reading_short", "reading_medium", "listening_task", "listening_quick_response"] as const) {
      expect(QUESTION_INSTRUCTIONS[type]).toEqual({ indonesia: null, japanese: null });
    }
  });
});
