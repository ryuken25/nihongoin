import { describe, expect, it } from "vitest";

import {
  checkSentenceOrdering,
  enumerateOrderings,
  starPositionFromPrompt,
} from "@/lib/sentence-ordering";
import { mockSentenceOrdering, practiceSentenceOrdering } from "./fixtures/sentence-ordering";

const fixtures = [practiceSentenceOrdering, mockSentenceOrdering];

describe("pemeriksaan semua urutan susun kalimat", () => {
  it("menghasilkan 24 permutasi unik untuk empat bagian", () => {
    const orders = enumerateOrderings(4).map((order) => order.join(","));
    expect(orders).toHaveLength(24);
    expect(new Set(orders).size).toBe(24);
  });

  it("menghitung ★ sebagai slot ketiga pada prompt empat slot", () => {
    expect(starPositionFromPrompt("私は ＿＿ ＿＿ ★ ＿＿。")).toBe(3);
    expect(starPositionFromPrompt("私は ★ ＿＿ ＿＿ ＿＿。")).toBe(1);
    expect(starPositionFromPrompt("私は ＿＿ ＿＿ ＿＿ ＿＿。")).toBeNull();
  });

  it("menerima kunci yang tepat untuk dua soal yang sebelumnya salah", () => {
    const cases = [
      [practiceSentenceOrdering, "本を"],
      [mockSentenceOrdering, "弁当を"],
    ] as const;
    for (const [question, starChoice] of cases) {
      expect(question.type).toBe("sentence_ordering");
      expect(question.starPosition).toBe(3);
      expect(question.answerIndex).toBe(2);
      expect(question.choices[question.answerIndex]?.text).toBe(starChoice);
      expect(question.whyWrong.map((entry) => entry.choiceIndex).sort()).toEqual([0, 1, 3]);
      expect(checkSentenceOrdering(question)).toEqual([]);
    }
    expect(practiceSentenceOrdering.translation).not.toContain("Susun kalimat");
    expect(practiceSentenceOrdering.translation).toBe("Saya meminjam buku yang sedang dibaca adik perempuan saya.");
  });

  it("menolak kunci dan starPosition lama pada kedua kasus tersebut", () => {
    for (const question of fixtures) {
      const issues = checkSentenceOrdering({ ...question, answerIndex: 1, starPosition: 2 });
      expect(issues.some((issue) => issue.includes("starPosition"))).toBe(true);
      expect(issues.some((issue) => issue.includes("answerIndex"))).toBe(true);
    }
  });

  it("memeriksa soal latihan dan simulasi dengan aturan yang sama", () => {
    for (const question of fixtures) {
      expect(checkSentenceOrdering(question)).toEqual([]);
      expect(question.review?.starOrderChecks).toHaveLength(24);
      expect(question.review?.starOrderChecks?.filter((entry) => entry.endsWith(":diterima"))).toEqual([`${question.correctOrder.join(",")}:diterima`]);
    }
  });

  it("menolak catatan yang menerima lebih dari satu urutan", () => {
    const question = mockSentenceOrdering;
    const review = question.review!;
    const checks = [...review.starOrderChecks!];
    checks[1] = "0,1,3,2:diterima";
    expect(checkSentenceOrdering({ ...question, review: { ...review, starOrderChecks: checks } })).not.toEqual([]);
  });

  it("membolehkan soal yang belum reviewed tanpa catatan pemeriksaan urutan", () => {
    for (const status of ["draft", "ai_checked"] as const) {
      expect(checkSentenceOrdering({
        ...practiceSentenceOrdering,
        status,
        review: undefined,
      })).toEqual([]);
    }
  });
});
