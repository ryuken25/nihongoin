import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { questionSchema } from "@/content/schema";
import { checkSentenceOrdering, enumerateOrderings } from "@/lib/sentence-ordering";

describe("pemeriksaan semua urutan susun kalimat", () => {
  it("menghasilkan 24 permutasi unik untuk empat bagian", () => {
    const orders = enumerateOrderings(4).map((order) => order.join(","));
    expect(orders).toHaveLength(24);
    expect(new Set(orders).size).toBe(24);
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
