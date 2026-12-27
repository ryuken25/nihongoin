export const EXAM_IDS = ["n5", "n4", "n3", "n2", "n1", "jft"] as const;

export type ExamId = (typeof EXAM_IDS)[number];
export type ExamFamily = "jlpt" | "jft";

export const JLPT_QUESTION_TYPES = [
  "kanji_reading",
  "kanji_writing",
  "word_formation",
  "vocabulary_context",
  "vocabulary_paraphrase",
  "vocabulary_usage",
  "grammar_form",
  "sentence_ordering",
  "grammar_in_text",
  "reading_short",
  "reading_medium",
  "reading_long",
  "reading_compare",
  "reading_main_idea",
  "reading_information",
  "listening_task",
  "listening_specific",
  "listening_gist",
  "listening_situation",
  "listening_quick_response",
  "listening_integrated",
] as const;

export const JFT_QUESTION_TYPES = [
  "jft_word_meaning",
  "jft_word_usage",
  "jft_kanji_reading",
  "jft_kanji_meaning_usage",
  "jft_conversation_grammar",
  "jft_expression",
  "jft_listening_daily",
  "jft_listening_public",
  "jft_listening_announcement",
  "jft_text_comprehension",
  "jft_information_search",
] as const;

export const QUESTION_TYPES = [
  ...JLPT_QUESTION_TYPES,
  ...JFT_QUESTION_TYPES,
] as const;

export type JlptQuestionType = (typeof JLPT_QUESTION_TYPES)[number];
export type JftQuestionType = (typeof JFT_QUESTION_TYPES)[number];
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface QuestionTypeMeta {
  label: string;
  family: ExamFamily;
  listening: boolean;
  requiresStimulus: boolean;
}

export const QUESTION_TYPE_META: Record<QuestionType, QuestionTypeMeta> = {
  kanji_reading: {
    label: "Baca kanji",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  kanji_writing: {
    label: "Penulisan kanji",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  word_formation: {
    label: "Pembentukan kata",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  vocabulary_context: {
    label: "Kosakata sesuai konteks",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  vocabulary_paraphrase: {
    label: "Padanan kata",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  vocabulary_usage: {
    label: "Penggunaan kata",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  grammar_form: {
    label: "Bentuk tata bahasa",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  sentence_ordering: {
    label: "Susun kalimat",
    family: "jlpt",
    listening: false,
    requiresStimulus: false,
  },
  grammar_in_text: {
    label: "Tata bahasa dalam teks",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_short: {
    label: "Bacaan pendek",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_medium: {
    label: "Bacaan sedang",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_long: {
    label: "Bacaan panjang",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_compare: {
    label: "Banding dua teks",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_main_idea: {
    label: "Gagasan utama penulis",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  reading_information: {
    label: "Cari informasi",
    family: "jlpt",
    listening: false,
    requiresStimulus: true,
  },
  listening_task: {
    label: "Dengar, tindakan",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  listening_specific: {
    label: "Dengar, informasi tertentu",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  listening_gist: {
    label: "Dengar, inti pembicaraan",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  listening_situation: {
    label: "Dengar, ungkapan situasi",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  listening_quick_response: {
    label: "Dengar, respons cepat",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  listening_integrated: {
    label: "Dengar, pemahaman terpadu",
    family: "jlpt",
    listening: true,
    requiresStimulus: false,
  },
  jft_word_meaning: {
    label: "Arti kata",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_word_usage: {
    label: "Penggunaan kata",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_kanji_reading: {
    label: "Baca kanji",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_kanji_meaning_usage: {
    label: "Arti dan penggunaan kanji",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_conversation_grammar: {
    label: "Tata bahasa percakapan",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_expression: {
    label: "Ungkapan",
    family: "jft",
    listening: false,
    requiresStimulus: false,
  },
  jft_listening_daily: {
    label: "Dengar percakapan sehari-hari",
    family: "jft",
    listening: true,
    requiresStimulus: false,
  },
  jft_listening_public: {
    label: "Dengar di toko dan tempat umum",
    family: "jft",
    listening: true,
    requiresStimulus: false,
  },
  jft_listening_announcement: {
    label: "Dengar pengumuman",
    family: "jft",
    listening: true,
    requiresStimulus: false,
  },
  jft_text_comprehension: {
    label: "Pemahaman teks",
    family: "jft",
    listening: false,
    requiresStimulus: true,
  },
  jft_information_search: {
    label: "Cari informasi",
    family: "jft",
    listening: false,
    requiresStimulus: true,
  },
};

export interface TimedSection {
  id: string;
  label: string;
  minutes?: number;
  partCount?: number;
  // Patokan tempo simulasi mini, bukan jumlah soal resmi ujian.
  approxQuestionCount?: number;
  canReturnToPreviousSection?: boolean;
  canGoBackward?: boolean;
  canSkip?: boolean;
  maxAudioPlays?: number;
  canMark?: boolean;
}

export const JFT_TOTAL_MINUTES = 60;
export const JFT_REFERENCE_QUESTION_COUNT = 60;

export interface ScoringSection {
  id: string;
  label: string;
  maxScore: number;
  minPassScore?: number;
  minPossibleScore?: number;
}

export interface PassCriteria {
  totalMax: number;
  passScore: number;
  sectionMinimums?: Record<string, number>;
}

export interface ExamInfo {
  id: ExamId;
  name: string;
  shortName: string;
  family: ExamFamily;
  mockQuestionCount: number;
  scoreNote: string;
}

export const timedSections: Record<ExamId, readonly TimedSection[]> = {
  n5: [
    { id: "vocabulary", label: "Kosakata", minutes: 20, approxQuestionCount: 24 },
    { id: "grammar_reading", label: "Tata bahasa dan Membaca", minutes: 40, approxQuestionCount: 24 },
    { id: "listening", label: "Mendengar", minutes: 30, approxQuestionCount: 24 },
  ],
  n4: [
    { id: "vocabulary", label: "Kosakata", minutes: 25, approxQuestionCount: 24 },
    { id: "grammar_reading", label: "Tata bahasa dan Membaca", minutes: 55, approxQuestionCount: 24 },
    { id: "listening", label: "Mendengar", minutes: 35, approxQuestionCount: 24 },
  ],
  n3: [
    { id: "vocabulary", label: "Kosakata", minutes: 30, approxQuestionCount: 24 },
    { id: "grammar_reading", label: "Tata bahasa dan Membaca", minutes: 70, approxQuestionCount: 24 },
    { id: "listening", label: "Mendengar", minutes: 40, approxQuestionCount: 24 },
  ],
  n2: [
    { id: "language_reading", label: "Bahasa dan Membaca", minutes: 105, approxQuestionCount: 48 },
    { id: "listening", label: "Mendengar", minutes: 50, approxQuestionCount: 24 },
  ],
  n1: [
    { id: "language_reading", label: "Bahasa dan Membaca", minutes: 110, approxQuestionCount: 48 },
    { id: "listening", label: "Mendengar", minutes: 55, approxQuestionCount: 24 },
  ],
  jft: [
    {
      id: "letters_vocabulary",
      label: "Huruf dan kosakata",
      approxQuestionCount: 15,
      canReturnToPreviousSection: false,
      canGoBackward: true,
      canSkip: true,
    },
    {
      id: "conversation_expressions",
      label: "Percakapan dan ungkapan",
      approxQuestionCount: 15,
      canReturnToPreviousSection: false,
      canGoBackward: true,
      canSkip: true,
    },
    {
      id: "listening",
      label: "Mendengar",
      approxQuestionCount: 15,
      canReturnToPreviousSection: false,
      canGoBackward: false,
      canSkip: false,
      maxAudioPlays: 2,
      canMark: false,
    },
    {
      id: "reading",
      label: "Membaca",
      approxQuestionCount: 15,
      canReturnToPreviousSection: false,
      canGoBackward: true,
      canSkip: true,
    },
  ],
};

export const scoringSections: Record<ExamId, readonly ScoringSection[]> = {
  n5: [
    {
      id: "language_reading",
      label: "Bahasa dan Membaca",
      maxScore: 120,
      minPassScore: 38,
    },
    {
      id: "listening",
      label: "Mendengar",
      maxScore: 60,
      minPassScore: 19,
    },
  ],
  n4: [
    {
      id: "language_reading",
      label: "Bahasa dan Membaca",
      maxScore: 120,
      minPassScore: 38,
    },
    {
      id: "listening",
      label: "Mendengar",
      maxScore: 60,
      minPassScore: 19,
    },
  ],
  n3: [
    {
      id: "language",
      label: "Bahasa",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "reading",
      label: "Membaca",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "listening",
      label: "Mendengar",
      maxScore: 60,
      minPassScore: 19,
    },
  ],
  n2: [
    {
      id: "language",
      label: "Bahasa",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "reading",
      label: "Membaca",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "listening",
      label: "Mendengar",
      maxScore: 60,
      minPassScore: 19,
    },
  ],
  n1: [
    {
      id: "language",
      label: "Bahasa",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "reading",
      label: "Membaca",
      maxScore: 60,
      minPassScore: 19,
    },
    {
      id: "listening",
      label: "Mendengar",
      maxScore: 60,
      minPassScore: 19,
    },
  ],
  jft: [
    {
      id: "scale",
      label: "Skala JFT-Basic",
      maxScore: 250,
      minPossibleScore: 10,
    },
  ],
};

export const passCriteria: Partial<Record<ExamId, PassCriteria>> = {
  n5: {
    totalMax: 180,
    passScore: 80,
    sectionMinimums: { language_reading: 38, listening: 19 },
  },
  n4: {
    totalMax: 180,
    passScore: 90,
    sectionMinimums: { language_reading: 38, listening: 19 },
  },
  n3: {
    totalMax: 180,
    passScore: 95,
    sectionMinimums: { language: 19, reading: 19, listening: 19 },
  },
  n2: {
    totalMax: 180,
    passScore: 90,
    sectionMinimums: { language: 19, reading: 19, listening: 19 },
  },
  n1: {
    totalMax: 180,
    passScore: 100,
    sectionMinimums: { language: 19, reading: 19, listening: 19 },
  },
};

export const JFT_LEVEL_THRESHOLDS = [
  { level: "A1", minScore: 145 },
  { level: "A2.1", minScore: 175 },
  { level: "A2.2", minScore: 200 },
] as const;

export const EXAM_INFO: Record<ExamId, ExamInfo> = {
  n5: {
    id: "n5",
    name: "JLPT N5",
    shortName: "N5",
    family: "jlpt",
    mockQuestionCount: 12,
    scoreNote: "Nilai ujian asli memakai skala khusus. Tabel ini hanya info format.",
  },
  n4: {
    id: "n4",
    name: "JLPT N4",
    shortName: "N4",
    family: "jlpt",
    mockQuestionCount: 12,
    scoreNote: "Nilai ujian asli memakai skala khusus. Tabel ini hanya info format.",
  },
  n3: {
    id: "n3",
    name: "JLPT N3",
    shortName: "N3",
    family: "jlpt",
    mockQuestionCount: 12,
    scoreNote: "Nilai ujian asli memakai skala khusus. Tabel ini hanya info format.",
  },
  n2: {
    id: "n2",
    name: "JLPT N2",
    shortName: "N2",
    family: "jlpt",
    mockQuestionCount: 12,
    scoreNote: "Nilai ujian asli memakai skala khusus. Tabel ini hanya info format.",
  },
  n1: {
    id: "n1",
    name: "JLPT N1",
    shortName: "N1",
    family: "jlpt",
    mockQuestionCount: 12,
    scoreNote: "Nilai ujian asli memakai skala khusus. Tabel ini hanya info format.",
  },
  jft: {
    id: "jft",
    name: "JFT-Basic",
    shortName: "JFT",
    family: "jft",
    mockQuestionCount: 12,
    scoreNote:
      "Nilai ujian asli memakai skala 10 sampai 250. Tabel ini hanya info format.",
  },
};

export const practiceQuotas: Record<
  ExamId,
  Partial<Record<QuestionType, number>>
> = {
  n5: {
    kanji_reading: 6,
    kanji_writing: 5,
    word_formation: 0,
    vocabulary_context: 6,
    vocabulary_paraphrase: 3,
    vocabulary_usage: 0,
    grammar_form: 7,
    sentence_ordering: 4,
    grammar_in_text: 3,
    reading_short: 4,
    reading_medium: 3,
    reading_long: 0,
    reading_compare: 0,
    reading_main_idea: 0,
    reading_information: 3,
    listening_task: 5,
    listening_specific: 4,
    listening_gist: 0,
    listening_situation: 3,
    listening_quick_response: 4,
    listening_integrated: 0,
  },
  n4: {
    kanji_reading: 5,
    kanji_writing: 4,
    word_formation: 0,
    vocabulary_context: 5,
    vocabulary_paraphrase: 3,
    vocabulary_usage: 3,
    grammar_form: 7,
    sentence_ordering: 4,
    grammar_in_text: 3,
    reading_short: 4,
    reading_medium: 4,
    reading_long: 0,
    reading_compare: 0,
    reading_main_idea: 0,
    reading_information: 2,
    listening_task: 5,
    listening_specific: 4,
    listening_gist: 0,
    listening_situation: 3,
    listening_quick_response: 4,
    listening_integrated: 0,
  },
  n3: {
    kanji_reading: 4,
    kanji_writing: 3,
    word_formation: 0,
    vocabulary_context: 5,
    vocabulary_paraphrase: 3,
    vocabulary_usage: 3,
    grammar_form: 6,
    sentence_ordering: 3,
    grammar_in_text: 3,
    reading_short: 4,
    reading_medium: 5,
    reading_long: 3,
    reading_compare: 0,
    reading_main_idea: 0,
    reading_information: 2,
    listening_task: 4,
    listening_specific: 3,
    listening_gist: 3,
    listening_situation: 2,
    listening_quick_response: 4,
    listening_integrated: 0,
  },
  n2: {
    kanji_reading: 3,
    kanji_writing: 3,
    word_formation: 3,
    vocabulary_context: 4,
    vocabulary_paraphrase: 3,
    vocabulary_usage: 2,
    grammar_form: 6,
    sentence_ordering: 3,
    grammar_in_text: 3,
    reading_short: 3,
    reading_medium: 5,
    reading_long: 0,
    reading_compare: 2,
    reading_main_idea: 2,
    reading_information: 2,
    listening_task: 3,
    listening_specific: 3,
    listening_gist: 3,
    listening_situation: 0,
    listening_quick_response: 4,
    listening_integrated: 3,
  },
  n1: {
    kanji_reading: 4,
    kanji_writing: 0,
    word_formation: 0,
    vocabulary_context: 5,
    vocabulary_paraphrase: 4,
    vocabulary_usage: 5,
    grammar_form: 6,
    sentence_ordering: 3,
    grammar_in_text: 3,
    reading_short: 2,
    reading_medium: 4,
    reading_long: 2,
    reading_compare: 2,
    reading_main_idea: 2,
    reading_information: 2,
    listening_task: 3,
    listening_specific: 3,
    listening_gist: 3,
    listening_situation: 0,
    listening_quick_response: 4,
    listening_integrated: 3,
  },
  jft: {
    jft_word_meaning: 4,
    jft_word_usage: 4,
    jft_kanji_reading: 4,
    jft_kanji_meaning_usage: 3,
    jft_conversation_grammar: 8,
    jft_expression: 7,
    jft_listening_daily: 5,
    jft_listening_public: 5,
    jft_listening_announcement: 5,
    jft_text_comprehension: 8,
    jft_information_search: 7,
  },
};

export const MOCK_QUESTION_COUNT = 12;

export function isListeningType(type: QuestionType): boolean {
  return QUESTION_TYPE_META[type].listening;
}

export function requiresStimulus(type: QuestionType): boolean {
  return QUESTION_TYPE_META[type].requiresStimulus;
}

export function isQuestionTypeAllowedForExam(
  type: QuestionType,
  exam: ExamId,
): boolean {
  return QUESTION_TYPE_META[type].family === EXAM_INFO[exam].family;
}

export function isValidTimedSection(exam: ExamId, sectionId: string): boolean {
  return timedSections[exam].some((section) => section.id === sectionId);
}

export function isValidScoringSection(
  exam: ExamId,
  sectionId: string,
): boolean {
  return scoringSections[exam].some((section) => section.id === sectionId);
}
