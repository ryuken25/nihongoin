import { describe, expect, it } from "vitest";

import { checkSentenceOrdering } from "@/lib/sentence-ordering";
import { isQuestionReadyForSession } from "@/lib/lesson-session";
import { lessonConceptNames } from "@/lib/lesson-concepts";
import { lessonConceptIds } from "@/content/lesson-schema";
import { listLessonChapters, loadLessons, loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { loadStoryForLesson } from "@/content/story-reader";

const lessonId = "n5/baru-sampai/belanja-konbini";
const lesson = loadLessonLevel("n5", "baru-sampai", "belanja-konbini")!;
const questions = loadPracticeContent("n5").questions.filter(
  (question) => question.lessonIds?.includes(lessonId),
);

describe("materi konbini", () => {
  it("membaca enam kartu dan daftar level dengan status yang tepat", () => {
    expect(lesson.cards).toHaveLength(6);
    expect(lesson.cards.map((card) => card.type)).toEqual([
      "term",
      "pattern",
      "pattern",
      "mistake",
      "check",
      "recap",
    ]);
    const term = lesson.cards.find((card) => card.type === "term");
    expect(term?.type === "term" && term.terms.map((item) => item.word)).toEqual([
      "これ", "それ", "いくら", "ふくろ", "おはし",
    ]);
    expect(JSON.stringify(lesson)).not.toContain("audioSrc");
    expect(lesson.cards.every((card) => card.audioSegments.length > 0)).toBe(true);

    const chapters = listLessonChapters("n5");
    expect(chapters).toHaveLength(1);
    expect(chapters[0]?.levels.map((level) => [level.id, level.status])).toEqual([
      ["kenalan", "preparing"],
      ["belanja-konbini", "ready"],
      ["angka-harga", "preparing"],
      ["naik-kereta", "preparing"],
      ["janjian", "preparing"],
    ]);
    expect(chapters[0]?.levels[1]).toMatchObject({ cardCount: 6, questionCount: 12 });
  });

  it("menyediakan dua belas soal, cakupan konsep, dan batas bentuk N5", () => {
    expect(questions).toHaveLength(12);
    const counts = new Map<string, number>();
    for (const question of questions) {
      counts.set(question.type, (counts.get(question.type) ?? 0) + 1);
      expect(question.themes).toEqual(["konbini"]);
      expect(question.lessonIds).toEqual([lessonId]);
      expect(question.tags.some((tag) => tag.startsWith("concept:"))).toBe(true);
    }
    expect(counts.get("grammar_form")).toBeGreaterThanOrEqual(3);
    expect(counts.get("vocabulary_context")).toBeGreaterThanOrEqual(2);
    expect(counts.get("sentence_ordering")).toBe(2);
    expect(counts.get("listening_quick_response")).toBe(2);
    expect(counts.size).toBeGreaterThanOrEqual(4);

    const serialized = JSON.stringify(questions);
    expect(serialized).not.toMatch(/ば|たら|てもらう|までに|ことができます/);
    expect(serialized).not.toMatch(/買える|行ける|読める|食べられる|見られる|来られる/);
  });

  it("memberi nama yang enak dibaca untuk setiap concept id materi", () => {
    for (const item of loadLessons("n5")) {
      const names = lessonConceptNames(item);
      const unnamed = [...lessonConceptIds(item)].filter((id) => !names[id]?.trim());
      expect(unnamed, `Konsep tanpa nama di ${item.id}`).toEqual([]);
    }
    expect(lessonConceptNames(lesson)["fukuro-response"]).toBe("menjawab tawaran kantong");
  });

  it("memeriksa seluruh permutasi susun kalimat dan menahan soal tanpa audio", () => {
    const ordering = questions.filter((question) => question.type === "sentence_ordering");
    for (const question of ordering) {
      expect(checkSentenceOrdering(question)).toEqual([]);
      expect(question.review?.starOrderChecks).toHaveLength(24);
      expect(
        question.review?.starOrderChecks?.filter((check) => check.endsWith(":diterima")),
      ).toHaveLength(1);
    }
    const listening = questions.filter((question) => question.type === "listening_quick_response");
    expect(listening).toHaveLength(2);
    for (const question of listening) {
      expect(isQuestionReadyForSession(question)).toBe(true);
      const silent = {
        ...question,
        audioSegments: question.audioSegments.map((segment) => ({ ...segment, audioSrc: undefined })),
      };
      expect(isQuestionReadyForSession(silent)).toBe(false);
    }
  });
});

describe("cerita konbini", () => {
  it("menyimpan pembuka, reaksi, penutup, dan stempel sesuai naskah", () => {
    const story = loadStoryForLesson(lessonId)!;
    expect(story.opening.text).toBe(
      "Raka baru sampai di Jepang. Lapar, bingung, dan kasirnya sudah nanya sesuatu.",
    );
    expect(story.closing.text).toBe(
      "Raka pulang bawa onigiri, teh, dan tiga pasang sumpit. Makannya sendirian.",
    );
    expect(story.reactions.map((reaction) => [reaction.speaker, reaction.text, reaction.translation ?? ""])).toEqual([
      ["raka", "Nah, aku juga mau jawab itu. Untung kamu duluan.", ""],
      ["tanaka", "はい、どうぞ。", "Silakan. Onigirinya selamat."],
      ["raka", "Aku catat ya. Di tangan. Bukunya ketinggalan.", ""],
      ["tanaka", "いいですね。", "Bagus."],
      ["raka", "Kasirnya senyum. Kayaknya kita aman.", ""],
      ["raka", "Tenang, tadi aku bilang selamat pagi. Ini jam sembilan malam.", ""],
      ["tanaka", "だいじょうぶですよ。", "Tidak apa-apa."],
      ["raka", "Aku kira juga itu. Yuk lihat pembahasannya.", ""],
      ["raka", "Yang ini kita ulang nanti, sekalian aku hafalin.", ""],
    ]);
    expect(story.stamp).toMatchObject({
      shape: "circle",
      motif: "onigiri",
      label: "コンビニ",
    });
  });
});
