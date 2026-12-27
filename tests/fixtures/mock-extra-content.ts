import type { ExamId, QuestionType } from "@/config/exams";
import { questionSchema, type Question, type Stimulus } from "@/content/schema";

export type ExtraMockExam = "n4" | "n3" | "n2" | "n1";

const sectionTypes: Record<ExtraMockExam, { section: string; scoring: string; types: QuestionType[] }[]> = {
  n4: [
    { section: "vocabulary", scoring: "language_reading", types: ["kanji_reading", "kanji_writing", "vocabulary_context", "vocabulary_usage"] },
    { section: "grammar_reading", scoring: "language_reading", types: ["grammar_form", "grammar_form", "grammar_form", "grammar_form"] },
    { section: "listening", scoring: "listening", types: ["listening_task", "listening_specific", "listening_situation", "listening_quick_response"] },
  ],
  n3: [
    { section: "vocabulary", scoring: "language", types: ["kanji_reading", "kanji_writing", "vocabulary_context"] },
    { section: "grammar_reading", scoring: "reading", types: ["grammar_form", "grammar_form", "grammar_form", "grammar_form", "grammar_form"] },
    { section: "listening", scoring: "listening", types: ["listening_task", "listening_specific", "listening_gist", "listening_quick_response"] },
  ],
  n2: [
    { section: "language_reading", scoring: "language", types: ["kanji_reading", "kanji_writing", "word_formation", "vocabulary_context"] },
    { section: "language_reading", scoring: "reading", types: ["grammar_form", "grammar_form", "grammar_form", "grammar_form"] },
    { section: "listening", scoring: "listening", types: ["listening_task", "listening_specific", "listening_gist", "listening_quick_response"] },
  ],
  n1: [
    { section: "language_reading", scoring: "language", types: ["kanji_reading", "vocabulary_context", "vocabulary_paraphrase", "vocabulary_usage"] },
    { section: "language_reading", scoring: "reading", types: ["grammar_form", "grammar_form", "grammar_form", "grammar_form"] },
    { section: "listening", scoring: "listening", types: ["listening_task", "listening_specific", "listening_gist", "listening_quick_response"] },
  ],
};

export function isExtraMockExam(exam: ExamId): exam is ExtraMockExam {
  return exam === "n4" || exam === "n3" || exam === "n2" || exam === "n1";
}

export function makeExtraMockContent(exam: ExtraMockExam): { questions: Question[]; stimuli: Stimulus[] } {
  let order = 0;
  const questions = sectionTypes[exam].flatMap(({ section, scoring, types }) => types.map((type) => {
    order += 1;
    const suffix = String(order).padStart(3, "0");
    const answerIndex = (order - 1) % 4;
    const listening = type.startsWith("listening_");
    return questionSchema.parse({
      id: `fixture-${exam}-${suffix}`,
      exam,
      type,
      timedSection: section,
      scoringSection: scoring,
      order,
      prompt: `これは ${exam.toUpperCase()} の fixture ${suffix} です。`,
      choices: ["選択肢一", "選択肢二", "選択肢三", "選択肢四"].map((text) => ({ text })),
      answerIndex,
      translation: `Terjemahan tiruan ${exam} ${suffix}.`,
      explanation: `Penjelasan tiruan ${exam} ${suffix}.`,
      whyWrong: [0, 1, 2, 3].filter((index) => index !== answerIndex).map((choiceIndex) => ({
        choiceIndex,
        reason: `Pilihan ${choiceIndex} bukan kunci fixture ${exam} ${suffix}.`,
      })),
      evidence: `PENANDA_KUNCI_TIRUAN_${exam.toUpperCase()}_${suffix}: kunci ${answerIndex}.`,
      tags: ["fixture", "tiruan", exam],
      difficulty: 1,
      version: 1,
      status: "ai_checked",
      choiceMode: listening ? "audioOnly" : "text",
      audioSegments: listening ? [{
        speaker: "misaki",
        reading: "これは ちょうさ です。",
        script: `TRANSKRIP_TIRUAN_${exam.toUpperCase()}_${suffix} これは調査です。`,
        audioSrc: "/media/mock/contoh-audio.wav",
      }] : [],
    });
  }));
  return { questions, stimuli: [] };
}
