import { questionSchema, type Question } from "@/content/schema";
import { enumerateOrderings } from "@/lib/sentence-ordering";

export type SentenceOrderingFixture = Extract<Question, { type: "sentence_ordering" }>;

function starOrderChecks(correctOrder: number[]) {
  const expected = correctOrder.join(",");
  return enumerateOrderings(4).map((order) => {
    const key = order.join(",");
    return `${key}:${key === expected ? "diterima" : "ditolak"}`;
  });
}

function makeSentenceOrderingFixture(kind: "practice" | "mock"): SentenceOrderingFixture {
  const practice = kind === "practice";
  const correctOrder = [0, 1, 2, 3];
  return questionSchema.parse({
    id: `fixture-${kind}-sentence-ordering`,
    exam: "n5",
    type: "sentence_ordering",
    timedSection: "grammar_reading",
    scoringSection: "language_reading",
    order: practice ? 10 : 6,
    prompt: "私は ＿＿ ＿＿ ★ ＿＿。正しい並びで★に入るものを選んでください。",
    choices: practice
      ? [{ text: "妹が" }, { text: "読んでいる" }, { text: "本を" }, { text: "借りました" }]
      : [{ text: "姉が" }, { text: "撮った" }, { text: "写真を" }, { text: "見ました" }],
    answerIndex: 2,
    translation: practice
      ? "Saya meminjam buku yang sedang dibaca adik perempuan saya."
      : "Saya melihat foto yang diambil kakak perempuan saya.",
    explanation: practice
      ? "Urutan yang wajar hanya 私は妹が読んでいる本を借りました。Klausa 妹が読んでいる menerangkan 本を, jadi ★ ketiga adalah 本を。"
      : "Hanya 私は姉が撮った写真を見ました yang wajar. Klausa 姉が撮った menerangkan 写真を, jadi ★ ketiga adalah 写真を.",
    whyWrong: [
      { choiceIndex: 0, reason: "Pilihan ini berada di slot pertama sebagai pelaku klausa relatif, bukan pada ★." },
      { choiceIndex: 1, reason: "Pilihan ini berada di slot kedua sebagai bagian klausa relatif, bukan pada ★." },
      { choiceIndex: 3, reason: "Pilihan ini adalah predikat utama pada slot keempat, bukan pada ★." },
    ],
    evidence: `Urutan benar ${correctOrder.join(",")} menempatkan pilihan 2 pada ★ ketiga.`,
    tags: ["fixture", "susun-kalimat"],
    difficulty: 2,
    version: 1,
    status: "ai_checked",
    starPosition: 3,
    correctOrder,
    review: {
      method: "Semua 24 permutasi diperiksa terhadap struktur klausa relatif dan predikat utama.",
      notes: "Hanya urutan 0,1,2,3 yang membentuk kalimat wajar.",
      starOrderChecks: starOrderChecks(correctOrder),
    },
  }) as SentenceOrderingFixture;
}

export const practiceSentenceOrdering = makeSentenceOrderingFixture("practice");
export const mockSentenceOrdering = makeSentenceOrderingFixture("mock");
