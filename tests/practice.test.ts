import { describe, expect, it } from "vitest";

import { practiceQuotas, QUESTION_TYPE_META, type QuestionType } from "@/config/exams";
import { loadPracticeContent } from "@/content/practice-reader";
import { selectPracticeQuestions } from "@/lib/practice";

const content = loadPracticeContent("n5");

describe("bank dan pemilihan soal latihan", () => {
  it("punya 20 soal N5 draft yang mewakili semua jenis N5", () => {
    expect(content.questions).toHaveLength(20);
    expect(content.questions.every((question) => question.status === "draft")).toBe(true);
    expect(content.questions.every((question) => question.exam === "n5")).toBe(true);
    const required = Object.entries(practiceQuotas.n5)
      .filter(([, quota]) => (quota ?? 0) > 0)
      .map(([type]) => type)
      .sort();
    expect([...new Set(content.questions.map((question) => question.type))].sort()).toEqual(required);
    expect(required).toHaveLength(14);
  });

  it("mengambil jumlah sesuai pilihan tanpa mengacak urutan", () => {
    const selected = selectPracticeQuestions(content.questions, { exam: "n5", count: 5 });
    expect(selected.map((question) => question.id)).toEqual(content.questions.slice(0, 5).map((question) => question.id));
  });

  it("tidak memecah soal dengan stimulus yang sama saat ulangan", () => {
    const selected = selectPracticeQuestions(content.questions, {
      exam: "n5",
      count: 1,
      questionIds: ["n5-draft-012"],
    });
    expect(selected.map((question) => question.id)).toEqual(["n5-draft-012", "n5-draft-013"]);
    expect(selected.map((question) => question.stimulusId)).toEqual(["n5-stim-sabtu", "n5-stim-sabtu"]);
  });

  it("dapat memfilter jenis mendengar dan seluruh medianya punya penutur", () => {
    const selected = selectPracticeQuestions(content.questions, { exam: "n5", count: 20, type: "listening_task" });
    expect(selected).toHaveLength(2);
    expect(selected.every((question) => QUESTION_TYPE_META[question.type as QuestionType].listening)).toBe(true);
    expect(selected.every((question) => question.audioSegments.every((segment) => segment.reading.length > 0))).toBe(true);
  });
});
