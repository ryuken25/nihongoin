import type { QuestionType } from "@/config/exams";
import type { Question } from "@/content/schema";

/** Jenis yang jawabannya bisa diingat tanpa melihat pilihan. */
const recallTypes = new Set<QuestionType>([
  "kanji_reading", "kanji_writing", "word_formation", "vocabulary_context", "grammar_form",
  "jft_word_meaning", "jft_kanji_reading", "jft_kanji_meaning_usage", "jft_conversation_grammar", "jft_expression",
]);
export function canRecall(question: Pick<Question, "type" | "stimulusId">): boolean {
  return !question.stimulusId && recallTypes.has(question.type);
}
