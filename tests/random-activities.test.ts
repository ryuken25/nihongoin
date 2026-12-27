import { describe, expect, it } from "vitest";

import type { ActivityFile } from "@/content/activity-schema";
import { questionSchema, type Question } from "@/content/schema";
import { buildRandomInterludes } from "@/lib/random-activities";

function listeningQuestion(id = "n4-lqr-001"): Question {
  return questionSchema.parse({
    id,
    exam: "n4",
    type: "listening_quick_response",
    timedSection: "listening",
    scoringSection: "listening",
    order: 1,
    prompt: "{返事|へんじ}はどれですか。",
    choices: [{ text: "はい。" }, { text: "いいえ。" }, { text: "そうですか。" }],
    answerIndex: 0,
    translation: "Manakah balasan yang tepat?",
    explanation: "Balasan ini cocok.",
    whyWrong: [
      { choiceIndex: 1, reason: "Tidak cocok." },
      { choiceIndex: 2, reason: "Tidak cocok." },
    ],
    evidence: "Bukti.",
    tags: ["mendengar"],
    difficulty: 1,
    version: 1,
    status: "draft",
    choiceMode: "audioOnly",
    audioSegments: [{
      speaker: "ren",
      reading: "これはてすとです。",
      script: "これはテストです。",
      audioSrc: "/media/dev/contoh-audio.wav",
    }],
  });
}

function bank(questionId = "n4-lqr-001"): ActivityFile {
  return {
    exam: "n4",
    words: Array.from({ length: 6 }, (_, index) => ({
      id: `n4-kata-0${index + 1}`,
      word: `{言葉|ことば}${index + 1}`,
      meaning: `arti ${index + 1}`,
    })),
    listenOrder: [{
      questionId,
      chunks: ["これは", "テスト", "です。"],
    }],
  };
}

const sessionIds = Array.from({ length: 10 }, (_, index) => `soal-${index + 1}`);

describe("pemilihan selingan latihan acak", () => {
  it("tidak membuat selingan tanpa file aktivitas", () => {
    expect(buildRandomInterludes({
      exam: "n4",
      bank: null,
      questions: [listeningQuestion()],
      sessionQuestionIds: sessionIds,
      seed: "sesi-a",
    })).toEqual([]);
  });

  it("membuat paling banyak satu selingan tiap jenis di tengah sesi", () => {
    const interludes = buildRandomInterludes({
      exam: "n4",
      bank: bank(),
      questions: [listeningQuestion()],
      sessionQuestionIds: sessionIds,
      seed: "sesi-a",
    });
    expect(interludes).toHaveLength(2);
    expect(interludes.map((item) => item.activity.kind).sort()).toEqual(["listen_order", "match_words"]);
    expect(interludes[0]?.activity.kind).toBe("match_words");
    expect(interludes[1]?.activity.kind).toBe("listen_order");
    expect(interludes[0]?.afterIndex).toBe(3);
    expect(interludes[1]?.afterIndex).toBe(6);
    const match = interludes[0]!.activity;
    if (match.kind !== "match_words") throw new Error("Jenis salah");
    expect(match.terms).toHaveLength(5);
    expect(match.meanings).toHaveLength(5);
    expect(new Set(match.terms.map((item) => item.pairId))).toEqual(new Set(match.meanings.map((item) => item.pairId)));
    const listen = interludes[1]!.activity;
    if (listen.kind !== "listen_order") throw new Error("Jenis salah");
    expect(listen.sourceQuestionId).toBe("n4-lqr-001");
    expect(listen.audioSegments).toHaveLength(1);
    expect(listen.tokens.map((token) => token.text)).not.toEqual(["これは", "テスト", "です。"]);
    expect(listen.correctOrder).toEqual([0, 1, 2]);
  });

  it("memilih hal yang sama untuk seed sesi yang sama", () => {
    const options = {
      exam: "n4" as const,
      bank: bank(),
      questions: [listeningQuestion()],
      sessionQuestionIds: sessionIds,
      seed: "sesi-tetap",
    };
    const first = buildRandomInterludes(options);
    const repeated = buildRandomInterludes(options);
    expect(repeated).toEqual(first);
    const other = buildRandomInterludes({ ...options, seed: "sesi-lain" });
    expect(other).not.toEqual(first);
  });

  it("tidak membocorkan soal mendengar yang belum dijawab di sesi", () => {
    const future = [...sessionIds];
    future[7] = "n4-lqr-001";
    const hidden = buildRandomInterludes({
      exam: "n4",
      bank: bank(),
      questions: [listeningQuestion()],
      sessionQuestionIds: future,
      seed: "bocor",
    });
    expect(hidden.some((item) => item.activity.kind === "listen_order")).toBe(false);

    const answered = [...sessionIds];
    answered[2] = "n4-lqr-001";
    const allowed = buildRandomInterludes({
      exam: "n4",
      bank: bank(),
      questions: [listeningQuestion()],
      sessionQuestionIds: answered,
      seed: "bocor",
    });
    expect(allowed.some((item) => item.activity.kind === "listen_order")).toBe(true);
  });

  it("melewati soal yang tidak ada di bank soal ujian", () => {
    const interludes = buildRandomInterludes({
      exam: "n4",
      bank: bank("n4-lqr-999"),
      questions: [listeningQuestion()],
      sessionQuestionIds: sessionIds,
      seed: "tanpa-soal",
    });
    expect(interludes.some((item) => item.activity.kind === "listen_order")).toBe(false);
  });
});
