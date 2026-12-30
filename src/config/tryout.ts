import {
  JFT_TOTAL_MINUTES,
  timedSections,
  type ExamId,
  type QuestionType,
} from "@/config/exams";

export type TryoutPart = readonly [type: QuestionType, count: number];

/**
 * Susunan try out penuh, urut seperti lembar ujiannya. N5 sampai N3 memakai jumlah per bagian
 * di format sekarang. N2 dan N1 bisa beda satu dua soal dari ujian asli.
 */
export const TRYOUT_PLAN: Record<ExamId, Record<string, readonly TryoutPart[]>> = {
  n5: {
    vocabulary: [["kanji_reading", 7], ["kanji_writing", 5], ["vocabulary_context", 6], ["vocabulary_paraphrase", 3]],
    grammar_reading: [["grammar_form", 9], ["sentence_ordering", 4], ["grammar_in_text", 4], ["reading_short", 2], ["reading_medium", 2], ["reading_information", 1]],
    listening: [["listening_task", 7], ["listening_specific", 6], ["listening_situation", 5], ["listening_quick_response", 6]],
  },
  n4: {
    vocabulary: [["kanji_reading", 7], ["kanji_writing", 5], ["vocabulary_context", 8], ["vocabulary_paraphrase", 4], ["vocabulary_usage", 4]],
    grammar_reading: [["grammar_form", 13], ["sentence_ordering", 4], ["grammar_in_text", 4], ["reading_short", 3], ["reading_medium", 3], ["reading_information", 2]],
    listening: [["listening_task", 8], ["listening_specific", 7], ["listening_situation", 5], ["listening_quick_response", 8]],
  },
  n3: {
    vocabulary: [["kanji_reading", 8], ["kanji_writing", 6], ["vocabulary_context", 11], ["vocabulary_paraphrase", 5], ["vocabulary_usage", 5]],
    grammar_reading: [["grammar_form", 13], ["sentence_ordering", 5], ["grammar_in_text", 4], ["reading_short", 4], ["reading_medium", 6], ["reading_long", 4], ["reading_information", 2]],
    listening: [["listening_task", 6], ["listening_specific", 6], ["listening_gist", 3], ["listening_situation", 4], ["listening_quick_response", 9]],
  },
  n2: {
    language_reading: [["kanji_reading", 5], ["kanji_writing", 5], ["word_formation", 3], ["vocabulary_context", 7], ["vocabulary_paraphrase", 5], ["vocabulary_usage", 5], ["grammar_form", 12], ["sentence_ordering", 5], ["grammar_in_text", 4], ["reading_short", 5], ["reading_medium", 8], ["reading_compare", 2], ["reading_main_idea", 3], ["reading_information", 2]],
    listening: [["listening_task", 5], ["listening_specific", 6], ["listening_gist", 5], ["listening_quick_response", 11], ["listening_integrated", 3]],
  },
  n1: {
    language_reading: [["kanji_reading", 6], ["vocabulary_context", 7], ["vocabulary_paraphrase", 6], ["vocabulary_usage", 6], ["grammar_form", 10], ["sentence_ordering", 5], ["grammar_in_text", 4], ["reading_short", 4], ["reading_medium", 8], ["reading_long", 3], ["reading_compare", 2], ["reading_main_idea", 3], ["reading_information", 2]],
    listening: [["listening_task", 5], ["listening_specific", 6], ["listening_gist", 5], ["listening_quick_response", 11], ["listening_integrated", 3]],
  },
  jft: {
    letters_vocabulary: [["jft_word_meaning", 3], ["jft_word_usage", 3], ["jft_kanji_reading", 3], ["jft_kanji_meaning_usage", 3]],
    conversation_expressions: [["jft_conversation_grammar", 6], ["jft_expression", 6]],
    listening: [["jft_listening_daily", 4], ["jft_listening_public", 4], ["jft_listening_announcement", 4]],
    reading: [["jft_text_comprehension", 6], ["jft_information_search", 6]],
  },
};

/** Di ujian aslinya pilihan soal ini tidak dicetak, cuma dibacakan. */
export const SPOKEN_CHOICE_TYPES: ReadonlySet<QuestionType> = new Set([
  "listening_gist",
  "listening_situation",
  "listening_quick_response",
  "listening_integrated",
]);

/** Detik untuk menjawab setelah suara habis. */
export function listeningAnswerSeconds(type: QuestionType): number {
  return type === "listening_quick_response" ? 8 : 12;
}

/** Detik sebelum suara mulai. Soal informasi tertentu memberi waktu membaca pilihannya. */
export function listeningLeadSeconds(type: QuestionType, firstOfPart: boolean): number {
  if (type === "listening_specific") return 15;
  return firstOfPart ? 8 : 3;
}

export function tryoutSectionCount(exam: ExamId, sectionId: string): number {
  return (TRYOUT_PLAN[exam][sectionId] ?? []).reduce((sum, [, count]) => sum + count, 0);
}

export function tryoutQuestionCount(exam: ExamId): number {
  return timedSections[exam].reduce((sum, section) => sum + tryoutSectionCount(exam, section.id), 0);
}

export function tryoutMinutes(exam: ExamId): number {
  return exam === "jft"
    ? JFT_TOTAL_MINUTES
    : timedSections[exam].reduce((sum, section) => sum + (section.minutes ?? 0), 0);
}

/** Petunjuk bagian mendengar. Di ujian asli petunjuk ini dibacakan sebelum soal pertama. */
export const LISTENING_GUIDE: Partial<Record<QuestionType, { ja: string; id: string }>> = {
  listening_task: { ja: "まず質問を聞いてください。それから話を聞いて、いちばんいいものを一つ選んでください。", id: "Dengar pertanyaannya dulu, lalu percakapannya. Pilih apa yang harus dilakukan." },
  listening_specific: { ja: "質問を聞く前に、選択肢を読んでください。それから話を聞いて、いちばんいいものを一つ選んでください。", id: "Baca dulu pilihannya, lalu cari informasi yang ditanyakan." },
  listening_gist: { ja: "話を聞いてから、質問と選択肢を聞いて、いちばんいいものを一つ選んでください。", id: "Pertanyaan dan pilihannya baru dibacakan setelah percakapan selesai." },
  listening_situation: { ja: "場面の説明を聞いて、いちばんいい言い方を一つ選んでください。", id: "Dengar situasinya, lalu pilih ucapan yang paling pas." },
  listening_quick_response: { ja: "文を聞いて、いちばんいい返事を一つ選んでください。", id: "Dengar satu kalimat, lalu pilih balasan yang paling pas." },
  listening_integrated: { ja: "長めの話を聞いてから、質問と選択肢を聞いて、いちばんいいものを一つ選んでください。", id: "Percakapannya lebih panjang. Pertanyaan dan pilihannya dibacakan di akhir." },
};
