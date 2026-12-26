import { describe, expect, it } from "vitest";

import {
  QUESTION_TYPES,
  QUESTION_TYPE_META,
  type QuestionType,
} from "@/config/exams";
import { questionSchema, stimulusSchema } from "@/content/schema";

function makeQuestion(type: QuestionType): Record<string, unknown> {
  const meta = QUESTION_TYPE_META[type];
  const exam = meta.family === "jft" ? "jft" : "n5";
  const timedSection =
    exam === "jft"
      ? meta.listening
        ? "listening"
        : type === "jft_conversation_grammar" || type === "jft_expression"
          ? "conversation_expressions"
          : meta.requiresStimulus
            ? "reading"
            : "letters_vocabulary"
      : meta.listening
        ? "listening"
        : meta.requiresStimulus
          ? "grammar_reading"
          : "vocabulary";
  const scoringSection =
    exam === "jft"
      ? "scale"
      : meta.listening
        ? "listening"
        : "language_reading";

  return {
    id: `uji-${type}`,
    exam,
    type,
    timedSection,
    scoringSection,
    ...(meta.requiresStimulus ? { stimulusId: "stim-uji" } : {}),
    order: 1,
    prompt:
      type === "sentence_ordering"
        ? "私は ★ ＿＿ ＿＿ ＿＿。正しい並びで★に入るものを選んでください。"
        : "{毎朝|まいあさ}、水を飲みます。",
    choices: [
      { text: "pilihan satu" },
      { text: "pilihan dua" },
      { text: "pilihan tiga" },
      { text: "pilihan empat" },
    ],
    answerIndex: 0,
    translation: "Terjemahan contoh.",
    explanation: "Alasan contoh.",
    whyWrong: [
      { choiceIndex: 1, reason: "Pilihan dua kurang tepat." },
      { choiceIndex: 2, reason: "Pilihan tiga kurang tepat." },
      { choiceIndex: 3, reason: "Pilihan empat kurang tepat." },
    ],
    evidence: "Bukti contoh.",
    tags: ["uji"],
    difficulty: 1,
    version: 1,
    status: "draft",
    ...(meta.listening
      ? {
          audioSegments: [
            {
              speaker: "misaki",
              reading: "こんにちは。",
              script: "こんにちは。",
            },
          ],
        }
      : {}),
    ...(type === "sentence_ordering"
      ? { starPosition: 1, correctOrder: [0, 1, 2, 3] }
      : {}),
  };
}

describe("skema soal", () => {
  it("menerima semua jenis soal bagian 8 termasuk JFT", () => {
    for (const type of QUESTION_TYPES) {
      const result = questionSchema.safeParse(makeQuestion(type));
      expect(
        result.success,
        `${type}: ${result.success ? "" : JSON.stringify(result.error.issues)}`,
      ).toBe(true);
    }
  });

  it("menolak jenis soal yang tidak cocok dengan ujian", () => {
    const jlptOnJft = { ...makeQuestion("kanji_reading"), exam: "jft" };
    expect(questionSchema.safeParse(jlptOnJft).success).toBe(false);

    const jftOnJlpt = { ...makeQuestion("jft_word_meaning"), exam: "n5" };
    expect(questionSchema.safeParse(jftOnJlpt).success).toBe(false);
  });

  it("menolak field asing karena objek strict", () => {
    const result = questionSchema.safeParse({
      ...makeQuestion("grammar_form"),
      fieldAneh: true,
    });
    expect(result.success).toBe(false);
  });

  it("mewajibkan audioSegments untuk soal mendengar", () => {
    const question = makeQuestion("listening_quick_response");
    delete question.audioSegments;
    expect(questionSchema.safeParse(question).success).toBe(false);
  });

  it("hanya menerima id pemeran dan reading kana pada audio", () => {
    const question = makeQuestion("listening_quick_response");
    expect(
      questionSchema.safeParse({
        ...question,
        audioSegments: [{ speaker: "orang_asing", reading: "こんにちは", script: "こんにちは" }],
      }).success,
    ).toBe(false);
    expect(
      questionSchema.safeParse({
        ...question,
        audioSegments: [{ speaker: "ren", reading: "今日", script: "今日" }],
      }).success,
    ).toBe(false);
  });

  it("mewajibkan stimulusId untuk soal bacaan", () => {
    const question = makeQuestion("reading_short");
    delete question.stimulusId;
    expect(questionSchema.safeParse(question).success).toBe(false);
  });

  it("mewajibkan starPosition untuk susun kalimat", () => {
    const question = makeQuestion("sentence_ordering");
    delete question.starPosition;
    expect(questionSchema.safeParse(question).success).toBe(false);

    expect(
      questionSchema.safeParse({
        ...makeQuestion("sentence_ordering"),
        starPosition: 5,
      }).success,
    ).toBe(false);
  });

  it("menolak kunci di luar rentang", () => {
    const result = questionSchema.safeParse({
      ...makeQuestion("grammar_form"),
      answerIndex: 4,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) =>
          issue.message.includes("rentang"),
        ),
      ).toBe(true);
    }
  });

  it("menolak pilihan kembar di tipe gambar tanpa imageAlt", () => {
    const result = questionSchema.safeParse({
      ...makeQuestion("vocabulary_context"),
      choiceMode: "image",
      choices: [
        { imageSrc: "/media/dev/pagi.svg" },
        { imageSrc: "/media/dev/malam.svg", imageAlt: "Malam" },
      ],
      whyWrong: [{ choiceIndex: 1, reason: "Kurang cocok." }],
    });
    expect(result.success).toBe(false);
  });

  it("mewajibkan audioSegments untuk mode audioOnly", () => {
    const result = questionSchema.safeParse({
      ...makeQuestion("kanji_reading"),
      choiceMode: "audioOnly",
      audioSegments: [],
    });
    expect(result.success).toBe(false);
  });

  it("menolak pembahasan kosong dan furigana rusak", () => {
    expect(
      questionSchema.safeParse({
        ...makeQuestion("grammar_form"),
        explanation: "   ",
      }).success,
    ).toBe(false);

    const badFurigana = questionSchema.safeParse({
      ...makeQuestion("grammar_form"),
      prompt: "{漢字|かんじ",
    });
    expect(badFurigana.success).toBe(false);
    if (!badFurigana.success) {
      expect(
        badFurigana.error.issues.some((issue) =>
          issue.message.toLowerCase().includes("furigana"),
        ),
      ).toBe(true);
    }
  });

  it("mengatur status reviewed dan review", () => {
    const reviewed = {
      ...makeQuestion("grammar_form"),
      status: "reviewed",
      review: {
        checkedAt: "2026-01-02T00:00:00.000Z",
        checkedVersion: 1,
        method: "Pemeriksaan manusia terhadap soal dan pembahasan.",
      },
    };
    expect(questionSchema.safeParse(reviewed).success).toBe(true);

    expect(
      questionSchema.safeParse({ ...reviewed, review: undefined }).success,
    ).toBe(false);

    expect(
      questionSchema.safeParse({
        ...reviewed,
        review: { ...reviewed.review, checkedVersion: 2 },
      }).success,
    ).toBe(false);

    const orderedReviewed = {
      ...makeQuestion("sentence_ordering"),
      status: "reviewed",
      review: {
        checkedAt: "2026-01-02T00:00:00.000Z",
        checkedVersion: 1,
        method: "Pemeriksaan manusia terhadap semua urutan.",
        starOrderChecks: ["昨日>友達と>公園へ>行きました"],
      },
    };
    expect(questionSchema.safeParse(orderedReviewed).success).toBe(true);

    expect(
      questionSchema.safeParse({
        ...orderedReviewed,
        review: { ...orderedReviewed.review, starOrderChecks: [] },
      }).success,
    ).toBe(false);
  });

  it("menolak identitas penulis dan pemeriksa pada berkas soal", () => {
    for (const field of ["writer", "checker", "checkedBy"]) {
      expect(questionSchema.safeParse({
        ...makeQuestion("grammar_form"),
        review: { [field]: "nama-internal" },
      }).success).toBe(false);
    }
  });

  it("memvalidasi stimulus", () => {
    const stimulus = {
      kind: "stimulus",
      id: "stim-uji",
      exam: "n5",
      text: "{今日|きょう}は{日曜日|にちようび}です。",
      translation: "Hari ini hari Minggu.",
      version: 1,
      status: "draft",
    };
    expect(stimulusSchema.safeParse(stimulus).success).toBe(true);
    expect(
      stimulusSchema.safeParse({ ...stimulus, kind: "soal" }).success,
    ).toBe(false);
    expect(
      stimulusSchema.safeParse({
        ...stimulus,
        status: "reviewed",
      }).success,
    ).toBe(false);
  });
});
