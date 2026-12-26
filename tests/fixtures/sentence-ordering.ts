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
      : [{ text: "兄が" }, { text: "作った" }, { text: "弁当を" }, { text: "食べました" }],
    answerIndex: 2,
    translation: practice
      ? "Saya meminjam buku yang sedang dibaca adik perempuan saya."
      : "Saya makan bekal yang dibuat kakak laki-laki saya.",
    explanation: practice
      ? "Urutan yang wajar hanya 私は妹が読んでいる本を借りました。Klausa 妹が読んでいる menerangkan 本を, jadi ★ ketiga adalah 本を。"
      : "Pada fixture ini, 私は兄が作った弁当を食べました adalah satu-satunya urutan yang diuji benar. ★ ketiga adalah 弁当を.",
    whyWrong: [
      { choiceIndex: 0, reason: practice ? "Pilihan ini berada di slot pertama sebagai pelaku klausa relatif, bukan pada ★." : "兄が membuka klausa pembuat bekal, bukan isi ★ ketiga." },
      { choiceIndex: 1, reason: practice ? "Pilihan ini berada di slot kedua sebagai bagian klausa relatif, bukan pada ★." : "作った mengikuti 兄が sebelum 弁当を, bukan isi ★ ketiga." },
      { choiceIndex: 3, reason: practice ? "Pilihan ini adalah predikat utama pada slot keempat, bukan pada ★." : "食べました menutup kalimat setelah 弁当を, bukan isi ★ ketiga." },
    ],
    evidence: `PENANDA_KUNCI_FIXTURE_${kind.toUpperCase()}_006: urutan ${correctOrder.join(",")} menempatkan pilihan 2 pada ★ ketiga.`,
    tags: ["fixture", "susun-kalimat"],
    difficulty: 2,
    version: 1,
    status: "ai_checked",
    starPosition: 3,
    correctOrder,
    review: {
      method: "Semua 24 permutasi fixture diperiksa terhadap struktur klausa relatif dan predikat utama.",
      notes: "Fixture ini hanya menerima urutan 0,1,2,3.",
      starOrderChecks: starOrderChecks(correctOrder),
    },
  }) as SentenceOrderingFixture;
}

export const practiceSentenceOrdering = makeSentenceOrderingFixture("practice");
export const mockSentenceOrdering = makeSentenceOrderingFixture("mock");
