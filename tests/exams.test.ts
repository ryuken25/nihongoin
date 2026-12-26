import {
  JFT_LEVEL_THRESHOLDS,
  JFT_REFERENCE_QUESTION_COUNT,
  JFT_TOTAL_MINUTES,
  JFT_QUESTION_TYPES,
  JLPT_QUESTION_TYPES,
  QUESTION_TYPES,
  EXAM_IDS,
  EXAM_INFO,
  MOCK_QUESTION_COUNT,
  passCriteria,
  practiceQuotas,
  scoringSections,
  timedSections,
  type ExamId,
} from "@/config/exams";
import { describe, expect, it } from "vitest";

describe("config ujian", () => {
  it("menyimpan timedSections dan scoringSections terpisah", () => {
    expect(timedSections).not.toBe(scoringSections);
    for (const exam of EXAM_IDS) {
      expect(timedSections[exam]).toBeDefined();
      expect(scoringSections[exam]).toBeDefined();
    }
    expect(timedSections.jft.map((section) => section.id)).toEqual([
      "letters_vocabulary",
      "conversation_expressions",
      "listening",
      "reading",
    ]);
    expect(scoringSections.jft.map((section) => section.id)).toEqual(["scale"]);
  });

  it("mencatat blok waktu asli sesuai tabel", () => {
    expect(timedSections.n1.map((section) => section.minutes)).toEqual([
      110, 55,
    ]);
    expect(timedSections.n2.map((section) => section.minutes)).toEqual([
      105, 50,
    ]);
    expect(timedSections.n3.map((section) => section.minutes)).toEqual([
      30, 70, 40,
    ]);
    expect(timedSections.n4.map((section) => section.minutes)).toEqual([
      25, 55, 35,
    ]);
    expect(timedSections.n5.map((section) => section.minutes)).toEqual([
      20, 40, 30,
    ]);

    expect(JFT_TOTAL_MINUTES).toBe(60);
    expect(JFT_REFERENCE_QUESTION_COUNT).toBe(60);
    expect(timedSections.jft.every((section) => section.minutes === undefined)).toBe(true);
    expect(timedSections.jft.filter((section) => section.id !== "listening").every(
      (section) => section.canGoBackward && section.canSkip,
    )).toBe(true);
    expect(
      timedSections.jft.every(
        (section) => section.canReturnToPreviousSection === false,
      ),
    ).toBe(true);
    expect(timedSections.jft[2]).toMatchObject({
      id: "listening",
      canGoBackward: false,
      canSkip: false,
      maxAudioPlays: 2,
    });
  });

  it("mencatat kelompok nilai asli sesuai tabel", () => {
    for (const exam of ["n1", "n2", "n3"] as const) {
      expect(scoringSections[exam]).toHaveLength(3);
      expect(scoringSections[exam].map((section) => section.maxScore)).toEqual([
        60, 60, 60,
      ]);
      expect(
        scoringSections[exam].map((section) => section.minPassScore),
      ).toEqual([19, 19, 19]);
    }

    for (const exam of ["n4", "n5"] as const) {
      expect(scoringSections[exam]).toHaveLength(2);
      expect(scoringSections[exam].map((section) => section.maxScore)).toEqual([
        120, 60,
      ]);
      expect(
        scoringSections[exam].map((section) => section.minPassScore),
      ).toEqual([38, 19]);
    }

    expect(scoringSections.jft[0]).toMatchObject({
      maxScore: 250,
      minPossibleScore: 10,
    });
  });

  it("mencatat syarat lulus asli untuk JLPT", () => {
    expect(passCriteria.n1).toMatchObject({ totalMax: 180, passScore: 100 });
    expect(passCriteria.n2).toMatchObject({ totalMax: 180, passScore: 90 });
    expect(passCriteria.n3).toMatchObject({ totalMax: 180, passScore: 95 });
    expect(passCriteria.n4).toMatchObject({ totalMax: 180, passScore: 90 });
    expect(passCriteria.n5).toMatchObject({ totalMax: 180, passScore: 80 });
    expect(passCriteria.n4?.sectionMinimums).toEqual({
      language_reading: 38,
      listening: 19,
    });
    expect(passCriteria.n5?.sectionMinimums).toEqual({
      language_reading: 38,
      listening: 19,
    });
    expect(passCriteria.jft).toBeUndefined();
  });

  it("mencatat ambang skala JFT-Basic", () => {
    expect(JFT_LEVEL_THRESHOLDS).toEqual([
      { level: "A1", minScore: 145 },
      { level: "A2.1", minScore: 175 },
      { level: "A2.2", minScore: 200 },
    ]);
  });

  it("mencakup semua jenis soal dari bagian 8 termasuk JFT", () => {
    expect(JLPT_QUESTION_TYPES).toHaveLength(21);
    expect(JFT_QUESTION_TYPES).toHaveLength(11);
    expect(QUESTION_TYPES).toHaveLength(32);
    expect(new Set(QUESTION_TYPES).size).toBe(32);
  });

  it("kuota latihan tiap ujian berjumlah 60", () => {
    for (const exam of EXAM_IDS) {
      const entries = Object.entries(practiceQuotas[exam]) as Array<
        [string, number]
      >;
      const total = entries.reduce((sum, [, count]) => sum + count, 0);
      expect(total).toBe(60);
    }
  });

  it("kuota memakai kunci jenis soal yang cocok dengan keluarga ujian", () => {
    for (const exam of ["n5", "n4", "n3", "n2", "n1"] as const) {
      expect(Object.keys(practiceQuotas[exam]).sort()).toEqual(
        [...JLPT_QUESTION_TYPES].sort(),
      );
    }
    expect(Object.keys(practiceQuotas.jft).sort()).toEqual(
      [...JFT_QUESTION_TYPES].sort(),
    );
  });

  it("contoh angka kuota sesuai tabel bagian 8", () => {
    expect(practiceQuotas.n5.kanji_reading).toBe(6);
    expect(practiceQuotas.n5.kanji_writing).toBe(5);
    expect(practiceQuotas.n4.vocabulary_usage).toBe(3);
    expect(practiceQuotas.n3.reading_long).toBe(3);
    expect(practiceQuotas.n2.word_formation).toBe(3);
    expect(practiceQuotas.n2.listening_integrated).toBe(3);
    expect(practiceQuotas.n1.kanji_writing).toBe(0);
    expect(practiceQuotas.n1.listening_situation).toBe(0);
    expect(practiceQuotas.jft.jft_conversation_grammar).toBe(8);
    expect(practiceQuotas.jft.jft_expression).toBe(7);
    expect(practiceQuotas.jft.jft_information_search).toBe(7);
  });

  it("menyimpan simulasi mini 12 soal untuk tiap ujian", () => {
    expect(MOCK_QUESTION_COUNT).toBe(12);
    for (const exam of EXAM_IDS) {
      expect(EXAM_INFO[exam as ExamId].mockQuestionCount).toBe(12);
    }
  });
});
