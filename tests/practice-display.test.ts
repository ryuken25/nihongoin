import { describe, expect, it } from "vitest";

import {
  isSentenceOrderingScaffold,
  practiceProgress,
  sentenceEnd,
  sentenceFromTokenOrder,
} from "@/lib/practice-display";

describe("tampilan susun kalimat", () => {
  const activity = {
    tokens: [
      { choiceIndex: 0, text: "おにぎりを" },
      { choiceIndex: 1, text: "すみません、" },
      { choiceIndex: 2, text: "一つ" },
      { choiceIndex: 3, text: "ください" },
    ],
  };

  it("menggabungkan potongan tanpa spasi dan tanpa tanda baca ganda", () => {
    const sentence = sentenceFromTokenOrder(activity, [1, 0, 2, 3]);
    expect(sentence).toBe("すみません、おにぎりを一つください");
    expect(sentenceEnd(sentence)).toBe(".");
    expect(sentenceEnd("すみません、")).toBe("");
    expect(sentenceEnd("ありますか。")).toBe("");
  });

  it("mengenali prompt yang hanya berisi kerangka jawaban", () => {
    expect(isSentenceOrderingScaffold("＿＿ ★ ＿＿ ＿＿。")).toBe(true);
    expect(isSentenceOrderingScaffold("＿＿ ＿＿ ★ ＿＿")).toBe(true);
    expect(isSentenceOrderingScaffold("すみません、＿＿ ★ ＿＿。")).toBe(false);
  });
});

describe("penomoran dan progres latihan", () => {
  it("memisahkan soal utama dari ulangan", () => {
    expect(practiceProgress({ currentIndex: 2, originalCount: 10, retryCount: 3, answeredCount: 2 })).toEqual({
      label: "Soal 3 dari 10",
      value: 2,
      max: 10,
    });
    expect(practiceProgress({ currentIndex: 10, originalCount: 10, retryCount: 3, answeredCount: 10 })).toEqual({
      label: "Ulangan 1 dari 3",
      value: 10,
      max: 10,
    });
    expect(practiceProgress({ currentIndex: 12, originalCount: 10, retryCount: 3, answeredCount: 12 })).toEqual({
      label: "Ulangan 3 dari 3",
      value: 10,
      max: 10,
    });
  });

  it("tidak menurunkan progres saat ulangan ditambahkan atau dijawab", () => {
    const values = [
      practiceProgress({ currentIndex: 0, originalCount: 10, retryCount: 0, answeredCount: 0 }),
      practiceProgress({ currentIndex: 0, originalCount: 10, retryCount: 1, answeredCount: 1 }),
      practiceProgress({ currentIndex: 1, originalCount: 10, retryCount: 1, answeredCount: 1 }),
      practiceProgress({ currentIndex: 9, originalCount: 10, retryCount: 1, answeredCount: 10 }),
      practiceProgress({ currentIndex: 10, originalCount: 10, retryCount: 1, answeredCount: 10 }),
      practiceProgress({ currentIndex: 10, originalCount: 10, retryCount: 1, answeredCount: 11 }),
    ].map((progress) => progress.value / progress.max);
    expect(values).toEqual([...values].sort((left, right) => left - right));
  });
});
