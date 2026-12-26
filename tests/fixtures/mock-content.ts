import { QUESTION_TYPE_META, type QuestionType } from "@/config/exams";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import { mockSentenceOrdering } from "./sentence-ordering";

interface QuestionSpec {
  type: QuestionType;
  timedSection: string;
  scoringSection: string;
  stimulusId?: string;
}

const specs: Record<"n5" | "jft", QuestionSpec[]> = {
  n5: [
    { type: "kanji_reading", timedSection: "vocabulary", scoringSection: "language_reading" },
    { type: "vocabulary_context", timedSection: "vocabulary", scoringSection: "language_reading" },
    { type: "vocabulary_paraphrase", timedSection: "vocabulary", scoringSection: "language_reading" },
    { type: "kanji_writing", timedSection: "vocabulary", scoringSection: "language_reading" },
    { type: "grammar_form", timedSection: "grammar_reading", scoringSection: "language_reading" },
    { type: "sentence_ordering", timedSection: "grammar_reading", scoringSection: "language_reading" },
    { type: "reading_short", timedSection: "grammar_reading", scoringSection: "language_reading", stimulusId: "fixture-n5-stim-ren" },
    { type: "reading_information", timedSection: "grammar_reading", scoringSection: "language_reading", stimulusId: "fixture-n5-stim-jadwal" },
    { type: "listening_task", timedSection: "listening", scoringSection: "listening" },
    { type: "listening_specific", timedSection: "listening", scoringSection: "listening" },
    { type: "listening_situation", timedSection: "listening", scoringSection: "listening" },
    { type: "listening_quick_response", timedSection: "listening", scoringSection: "listening" },
  ],
  jft: [
    { type: "jft_word_meaning", timedSection: "letters_vocabulary", scoringSection: "scale" },
    { type: "jft_word_usage", timedSection: "letters_vocabulary", scoringSection: "scale" },
    { type: "jft_kanji_reading", timedSection: "letters_vocabulary", scoringSection: "scale" },
    { type: "jft_conversation_grammar", timedSection: "conversation_expressions", scoringSection: "scale" },
    { type: "jft_conversation_grammar", timedSection: "conversation_expressions", scoringSection: "scale" },
    { type: "jft_expression", timedSection: "conversation_expressions", scoringSection: "scale" },
    { type: "jft_listening_daily", timedSection: "listening", scoringSection: "scale" },
    { type: "jft_listening_public", timedSection: "listening", scoringSection: "scale" },
    { type: "jft_listening_announcement", timedSection: "listening", scoringSection: "scale" },
    { type: "jft_text_comprehension", timedSection: "reading", scoringSection: "scale", stimulusId: "fixture-jft-stim-pesan" },
    { type: "jft_information_search", timedSection: "reading", scoringSection: "scale", stimulusId: "fixture-jft-stim-toko" },
    { type: "jft_text_comprehension", timedSection: "reading", scoringSection: "scale", stimulusId: "fixture-jft-stim-pesan" },
  ],
};

function makeQuestion(exam: "n5" | "jft", spec: QuestionSpec, index: number): Question {
  if (spec.type === "sentence_ordering") return mockSentenceOrdering;
  const listening = QUESTION_TYPE_META[spec.type].listening;
  const marker = `${exam.toUpperCase()}_${String(index + 1).padStart(3, "0")}`;
  const answerIndex = index % 4;
  return questionSchema.parse({
    id: `fixture-${exam}-${String(index + 1).padStart(3, "0")}`,
    exam,
    type: spec.type,
    timedSection: spec.timedSection,
    scoringSection: spec.scoringSection,
    ...(spec.stimulusId ? { stimulusId: spec.stimulusId } : {}),
    order: index + 1,
    prompt: listening ? "音声を聞いて、正しい答えを選んでください。" : "これは fixture の問題です。「漢字」の読み方を選んでください。",
    choices: [{ text: "選択肢一" }, { text: "選択肢二" }, { text: "選択肢三" }, { text: "選択肢四" }],
    answerIndex,
    translation: "Terjemahan fixture soal.",
    explanation: exam === "n5" && index === 0 ? "図書館 dibaca としょかん pada fixture ini." : "Penjelasan fixture soal.",
    whyWrong: [0, 1, 2, 3]
      .filter((choiceIndex) => choiceIndex !== answerIndex)
      .map((choiceIndex) => ({ choiceIndex, reason: `Pilihan ${choiceIndex} bukan kunci fixture ${marker}.` })),
    evidence: `PENANDA_KUNCI_FIXTURE_${marker}: kunci ${answerIndex}.`,
    tags: ["fixture", "mock"],
    difficulty: 1,
    version: 1,
    status: "ai_checked",
    choiceMode: listening ? "audioOnly" : "text",
    audioSegments: listening ? [{
      speaker: "misaki",
      reading: "これはテストです。",
      script: `TRANSKRIP_UNIK_FIXTURE_${marker} これはテストです。`,
      audioSrc: "/media/mock/contoh-audio.wav",
    }] : [],
  });
}

export function mockContent(exam: "n5" | "jft"): { questions: Question[]; stimuli: Stimulus[] } {
  const stimulusIds = [...new Set(specs[exam].map((spec) => spec.stimulusId).filter((id): id is string => Boolean(id)))];
  const stimuli = stimulusIds.map((id, index) => stimulusSchema.parse({
    kind: "stimulus",
    id,
    exam,
    title: `Fixture ${index + 1}`,
    text: "これは fixture の文章です。",
    translation: "Ini adalah teks fixture.",
    version: 1,
    status: "ai_checked",
  }));
  return {
    questions: specs[exam].map((spec, index) => makeQuestion(exam, spec, index)),
    stimuli,
  };
}
