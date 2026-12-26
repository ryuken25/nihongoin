import type { QuestionType } from "@/config/exams";

export type QuestionInstructionLanguage = "id" | "ja";

interface QuestionInstruction {
  indonesia: string | null;
  japanese: string | null;
}

const noInstruction: QuestionInstruction = {
  indonesia: null,
  japanese: null,
};

export const QUESTION_INSTRUCTIONS: Record<QuestionType, QuestionInstruction> = {
  kanji_reading: {
    indonesia: "Pilih cara baca kata yang digarisbawahi.",
    japanese: "下線の言葉の読み方を選んでください。",
  },
  kanji_writing: {
    indonesia: "Pilih kanji untuk kata yang digarisbawahi.",
    japanese: "下線の言葉の漢字を選んでください。",
  },
  word_formation: {
    indonesia: "Pilih bentuk kata yang tepat.",
    japanese: "正しい言葉の形を選んでください。",
  },
  vocabulary_context: {
    indonesia: "Pilih kata yang cocok untuk mengisi bagian kosong.",
    japanese: "＿＿＿に入る言葉を選んでください。",
  },
  vocabulary_paraphrase: {
    indonesia: "Pilih kalimat yang artinya sama.",
    japanese: "同じ意味の文を選んでください。",
  },
  vocabulary_usage: {
    indonesia: "Pilih penggunaan kata yang tepat.",
    japanese: "言葉の正しい使い方を選んでください。",
  },
  grammar_form: {
    indonesia: "Pilih kata yang cocok untuk mengisi bagian kosong.",
    japanese: "＿＿＿に入る言葉を選んでください。",
  },
  sentence_ordering: {
    indonesia: "Pilih kata untuk posisi ★.",
    japanese: "正しい並びで★に入るものを選んでください。",
  },
  grammar_in_text: {
    indonesia: "Pilih kata yang cocok untuk mengisi bagian kosong.",
    japanese: "（　）に入る言葉を選んでください。",
  },
  reading_short: noInstruction,
  reading_medium: noInstruction,
  reading_long: noInstruction,
  reading_compare: noInstruction,
  reading_main_idea: noInstruction,
  reading_information: noInstruction,
  listening_task: noInstruction,
  listening_specific: noInstruction,
  listening_gist: noInstruction,
  listening_situation: noInstruction,
  listening_quick_response: noInstruction,
  listening_integrated: noInstruction,
  jft_word_meaning: {
    indonesia: "Pilih arti kata yang digarisbawahi.",
    japanese: "下線の言葉の意味を選んでください。",
  },
  jft_word_usage: {
    indonesia: "Pilih kata yang cocok untuk mengisi bagian kosong.",
    japanese: "＿＿＿に入る言葉を選んでください。",
  },
  jft_kanji_reading: {
    indonesia: "Pilih cara baca kata yang digarisbawahi.",
    japanese: "下線の言葉の読み方を選んでください。",
  },
  jft_kanji_meaning_usage: {
    indonesia: "Pilih arti atau penggunaan kanji yang tepat.",
    japanese: "漢字の意味や使い方を選んでください。",
  },
  jft_conversation_grammar: {
    indonesia: "Pilih kata yang cocok untuk mengisi bagian kosong.",
    japanese: "＿＿＿に入る言葉を選んでください。",
  },
  jft_expression: {
    indonesia: "Pilih ungkapan yang tepat.",
    japanese: "適切な表現を選んでください。",
  },
  jft_listening_daily: noInstruction,
  jft_listening_public: noInstruction,
  jft_listening_announcement: noInstruction,
  jft_text_comprehension: noInstruction,
  jft_information_search: noInstruction,
};

export function getQuestionInstruction(
  type: QuestionType,
  language: QuestionInstructionLanguage,
): string | null {
  const instruction = QUESTION_INSTRUCTIONS[type];
  return language === "ja" ? instruction.japanese : instruction.indonesia;
}
