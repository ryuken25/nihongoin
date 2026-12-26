import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { questionSchema } from "@/content/schema";
import {
  checkSentenceOrdering,
  enumerateOrderings,
  starPositionFromPrompt,
} from "@/lib/sentence-ordering";

describe("pemeriksaan semua urutan susun kalimat", () => {
  it("menghasilkan 24 permutasi unik untuk empat bagian", () => {
    const orders = enumerateOrderings(4).map((order) => order.join(","));
    expect(orders).toHaveLength(24);
    expect(new Set(orders).size).toBe(24);
  });

  it("menghitung ★ sebagai slot ketiga pada prompt empat slot", () => {
    expect(starPositionFromPrompt("私は ＿＿ ＿＿ ★ ＿＿。正しい並びで★に入るものを選んでください。")).toBe(3);
    expect(starPositionFromPrompt("私は ★ ＿＿ ＿＿ ＿＿。")).toBe(1);
    expect(starPositionFromPrompt("私は ＿＿ ＿＿ ＿＿ ＿＿。")).toBeNull();
  });

  it("menerima kunci yang tepat untuk dua soal yang sebelumnya salah", () => {
    const practiceRaw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", "practice", "n5", "questions.json"), "utf8"));
    const mockRaw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", "mock", "n5", "questions.json"), "utf8"));
    const practice = (practiceRaw as unknown[]).map((item) => questionSchema.parse(item)).find((question) => question.id === "n5-draft-010")!;
    const mock = (mockRaw as unknown[]).map((item) => questionSchema.parse(item)).find((question) => question.id === "mock-n5-draft-006")!;
    for (const question of [practice, mock]) {
      expect(question.type).toBe("sentence_ordering");
      if (question.type !== "sentence_ordering") continue;
      expect(question.starPosition).toBe(3);
      expect(question.answerIndex).toBe(2);
      expect(question.choices[question.answerIndex]?.text).toBe(question.id === "n5-draft-010" ? "本を" : "写真を");
      expect(question.whyWrong.map((entry) => entry.choiceIndex).sort()).toEqual([0, 1, 3]);
      expect(checkSentenceOrdering(question)).toEqual([]);
    }
    expect(practice.translation).not.toContain("Susun kalimat");
    expect(practice.translation).toBe("Saya meminjam buku yang sedang dibaca adik perempuan saya.");
  });

  it("menolak kunci dan starPosition lama pada kedua kasus tersebut", () => {
    const files = [
      ["practice", "n5-draft-010"],
      ["mock", "mock-n5-draft-006"],
    ] as const;
    for (const [collection, id] of files) {
      const raw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", collection, "n5", "questions.json"), "utf8"));
      const question = (raw as unknown[]).map((item) => questionSchema.parse(item)).find((item) => item.id === id)!;
      if (question.type !== "sentence_ordering") throw new Error("Fixture bukan susun kalimat");
      const issues = checkSentenceOrdering({ ...question, answerIndex: 1, starPosition: 2 });
      expect(issues.some((issue) => issue.includes("starPosition"))).toBe(true);
      expect(issues.some((issue) => issue.includes("answerIndex"))).toBe(true);
    }
  });

  it("memeriksa soal latihan dan simulasi dengan aturan yang sama", () => {
    for (const [collection, file] of [["practice", "questions.json"], ["mock", "questions.json"]] as const) {
      const raw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", collection, "n5", file), "utf8"));
      const ordered = (raw as unknown[]).map((item) => questionSchema.parse(item)).filter((question) => question.type === "sentence_ordering");
      expect(ordered).toHaveLength(1);
      for (const question of ordered) {
        expect(checkSentenceOrdering(question)).toEqual([]);
        expect(question.review?.starOrderChecks).toHaveLength(24);
        expect(question.review?.starOrderChecks?.filter((entry) => entry.endsWith(":diterima"))).toEqual([`${question.correctOrder.join(",")}:diterima`]);
      }
    }
  });

  it("menolak catatan yang menerima lebih dari satu urutan", () => {
    const raw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", "mock", "n5", "questions.json"), "utf8"));
    const question = (raw as unknown[]).map((item) => questionSchema.parse(item)).find((item) => item.type === "sentence_ordering")!;
    const review = question.review!;
    const checks = [...review.starOrderChecks!];
    checks[1] = "0,1,3,2:diterima";
    expect(checkSentenceOrdering({ ...question, review: { ...review, starOrderChecks: checks } })).not.toEqual([]);
  });
});
