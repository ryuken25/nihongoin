import { describe, expect, it } from "vitest";

import { EXAM_IDS } from "@/config/exams";
import { loadActivityFile } from "@/content/activity-reader";
import { loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";
import { canWrite } from "@/lib/goresan";
import { buildLevelSession, buildRandomSession } from "@/lib/lesson-session";
import { buildWritingInterlude, isKanjiQuestion, testedWord, writableCharacters, writingPositionInLevel } from "@/lib/light-activities";
import { buildRandomInterludes } from "@/lib/random-activities";

const isKanji = (char: string) => /\p{Script=Han}/u.test(char);
const textOf = (question: Question) => stripFurigana([question.prompt, ...question.choices.map((choice) => choice.text ?? "")].join(" "));

describe("huruf yang bisa ditulis", () => {
  it("mengambil huruf sesuai urutan, termasuk kana, tanpa dobel dan tanpa tanda baca", () => {
    expect(writableCharacters("{起|お}きます")).toEqual(["起", "き", "ま", "す"]);
    expect(writableCharacters("はじめまして")).toEqual(["は", "じ", "め", "ま", "し", "て"]);
    expect(writableCharacters("、。12")).toEqual([]);
  });

  it("menemukan kata yang diuji di soal atau di jawabannya", () => {
    const questions = EXAM_IDS.flatMap((exam) => loadPracticeContent(exam).questions);
    const kanji = questions.filter(isKanjiQuestion);
    expect(kanji.length).toBeGreaterThan(100);
    // Semua soal kanji punya kata yang bisa dibuka di lembar cara nulis.
    expect(kanji.filter((question) => !testedWord(question)).map((question) => question.id)).toEqual([]);
    for (const question of questions) {
      const word = testedWord(question);
      if (!word) continue;
      expect(textOf(question)).toContain(word);
      expect(word).not.toMatch(/[。、？！\s]/);
    }
    expect(questions.filter((question) => question.type === "jft_expression" || question.type.includes("listening")).some(testedWord)).toBe(false);
  });
});

describe("selingan menulis", () => {
  it.each(EXAM_IDS)("di latihan acak %s hanya dari soal yang sudah dijawab, paling banyak satu", (exam) => {
    const questions = loadPracticeContent(exam).questions;
    let shown = 0;
    for (let index = 0; index < 25; index += 1) {
      const seed = `tulis-${index}`;
      const plan = buildRandomSession({ exam, questions, seed, todayKey: "2026-01-10", reviews: {} })!;
      const input = { exam, bank: loadActivityFile(exam), questions, sessionQuestionIds: plan.questionIds, seed };
      const interludes = buildRandomInterludes(input);
      expect(buildRandomInterludes(input)).toEqual(interludes);
      expect(new Set(interludes.map((item) => item.afterIndex)).size).toBe(interludes.length);
      const writing = interludes.filter((item) => item.activity.kind === "tulis");
      expect(writing.length).toBeLessThanOrEqual(1);
      const item = writing[0];
      if (item?.activity.kind !== "tulis") continue;
      shown += 1;
      const { char, word } = item.activity;
      expect(item.afterIndex).toBe(plan.questionIds.length - 2);
      expect(canWrite(char)).toBe(true);
      expect(word).toContain(char);
      expect(plan.questions.slice(0, item.afterIndex + 1).some((question) => testedWord(question) === word)).toBe(true);
      // Kanji yang masih diuji sesudahnya tidak boleh muncul duluan.
      if (isKanji(char)) {
        for (const later of plan.questions.slice(item.afterIndex + 1)) expect(testedWord(later) ?? "").not.toContain(char);
      } else {
        expect(exam).toBe("n5");
      }
    }
    expect(shown).toBeGreaterThan(10);
  });

  it("tidak muncul di sesi pendek dan tidak menggeser selingan lain", () => {
    const questions = loadPracticeContent("n5").questions;
    const plan = buildRandomSession({ exam: "n5", questions, seed: "pendek", todayKey: "2026-01-10", reviews: {} })!;
    for (const count of [4, 5, 8, 10]) {
      const input = { exam: "n5" as const, bank: loadActivityFile("n5"), questions, sessionQuestionIds: plan.questionIds.slice(0, count), seed: "pendek" };
      const kinds = buildRandomInterludes(input).map((item) => item.activity.kind);
      expect(kinds.slice(0, 2)).toEqual(["match_words", "listen_order"]);
      if (count < 9) expect(kinds).not.toContain("tulis");
    }
  });

  it("di latihan level mendahulukan kanji materinya, lalu kana kalau belum ada kanji", () => {
    const questions = loadPracticeContent("n5").questions;
    const pick = (chapter: string, level: string) => {
      const lesson = loadLessonLevel("n5", chapter, level)!;
      const plan = buildLevelSession({ exam: "n5", lessonId: lesson.id, questions, seed: "level", todayKey: "2026-01-10", reviews: {} })!;
      const input = { exam: "n5" as const, questions: plan.questions, afterIndex: writingPositionInLevel(plan.questions.length)!, lesson, seed: "level" };
      expect(buildWritingInterlude(input)).toEqual(buildWritingInterlude(input));
      return buildWritingInterlude(input);
    };
    expect(isKanji(pick("baru-sampai", "angka-harga")!.char)).toBe(true);
    const kana = pick("baru-sampai", "belanja-konbini")!;
    expect(isKanji(kana.char)).toBe(false);
    expect(kana.word).toContain(kana.char);
    expect(writingPositionInLevel(10)).toBe(6);
    expect(writingPositionInLevel(4)).toBeNull();
  });

  it("menyerah kalau semua hurufnya masih diuji di soal berikutnya", () => {
    const kanji = loadPracticeContent("n4").questions.find((question) => question.type === "kanji_reading")!;
    expect(buildWritingInterlude({ exam: "n4", questions: [kanji, kanji], afterIndex: 0, seed: "x" })).toBeNull();
    expect(buildWritingInterlude({ exam: "n4", questions: [kanji], afterIndex: 0, seed: "x" })).not.toBeNull();
  });
});
