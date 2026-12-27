import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import path from "node:path";

import type { ZodError } from "zod";

import {
  EXAM_IDS,
  QUESTION_TYPE_META,
  isValidScoringSection,
  isValidTimedSection,
  practiceQuotas,
  type ExamId,
  type QuestionType,
} from "@/config/exams";
import { getQuestionInstruction } from "@/config/question-instructions";
import { PEMERAN } from "@/config/pemeran";
import { checkSentenceOrdering } from "@/lib/sentence-ordering";
import { getFuriganaReading, stripFurigana } from "@/lib/furigana";
import {
  type AudioSegment,
  questionSchema,
  stimulusSchema,
  type Question,
  type Stimulus,
} from "@/content/schema";
import { activityFileSchema } from "@/content/activity-schema";
import {
  lessonConceptIds,
  lessonLevelSchema,
  type LessonLevel,
} from "@/content/lesson-schema";
import { storySchema, type LessonStory } from "@/content/story-schema";

export type IssueCode =
  | "SKEMA_SALAH"
  | "ID_GANDA"
  | "KUNCI_DI_LUAR_RENTANG"
  | "PILIHAN_KEMBAR"
  | "PEMBAHASAN_KOSONG"
  | "MEDIA_HILANG"
  | "WHYWRONG_TIDAK_LENGKAP"
  | "KUNCI_MENUMPUK"
  | "KUOTA_KURANG"
  | "SIMULASI_SAMA_DENGAN_LATIHAN"
  | "FURIGANA_TIDAK_VALID"
  | "REVIEW_TIDAK_LENGKAP"
  | "BAGIAN_TIDAK_DIKENAL"
  | "STIMULUS_TIDAK_ADA"
  | "EXAM_TIDAK_SESUAI"
  | "FOLDER_TIDAK_DIKENAL"
  | "PENUTUR_TIDAK_DIKENAL"
  | "PEMERAN_TIDAK_DIIZINKAN"
  | "SUSUN_KALIMAT_TIDAK_VALID"
  | "AUDIO_BELUM_ADA"
  | "NASKAH_AUDIO_BOCOR"
  | "READING_TIDAK_SAMA"
  | "PROMPT_DENGAR_TANPA_FURIGANA"
  | "MATERI_TIDAK_DIKENAL"
  | "MATERI_DI_LUAR_CAKUPAN"
  | "REAKSI_SOAL_TIDAK_DIKENAL"
  | "AKTIVITAS_ID_GANDA"
  | "AKTIVITAS_ARTI_GANDA"
  | "AKTIVITAS_SOAL_TIDAK_ADA"
  | "AKTIVITAS_SOAL_BUKAN_MENDENGAR"
  | "AKTIVITAS_AUDIO_TIDAK_TUNGGAL"
  | "AKTIVITAS_POTONGAN_TIDAK_SAMA"
  | "FIXTURE_SUITE_GAGAL";

export interface ValidationIssue {
  code: IssueCode;
  file?: string;
  message: string;
}

export type ContentWarningCode =
  | "PANJANG_STIMULUS_DI_LUAR_TOLERANSI"
  | "PROMPT_JFT_BUKAN_INDONESIA";

export interface ContentWarning {
  code: ContentWarningCode;
  file?: string;
  message: string;
}

type Collection = "practice" | "mock";

interface LoadedQuestion {
  collection: Collection;
  folderExam: ExamId;
  file: string;
  question: Question;
}

interface LoadedStimulus {
  collection: Collection;
  folderExam: ExamId;
  file: string;
  stimulus: Stimulus;
}

export interface ContentCheckOptions {
  publicDir: string;
  requireQuota?: boolean;
  exams?: readonly ExamId[];
}

export interface ContentCheckResult {
  issues: ValidationIssue[];
  warnings: ContentWarning[];
  statusCounts: Record<Collection, Record<Question["status"], number>>;
  counts: {
    practice: number;
    mock: number;
    stimuli: number;
  };
}

type LengthGuide = Partial<Record<ExamId, readonly [number, number]>>;

const STIMULUS_LENGTH_GUIDE: Partial<Record<QuestionType, LengthGuide>> = {
  reading_short: {
    n5: [80, 80],
    n4: [100, 200],
    n3: [150, 200],
    n2: [200, 200],
    n1: [200, 200],
  },
  reading_medium: {
    n5: [250, 250],
    n4: [450, 450],
    n3: [350, 350],
    n2: [500, 500],
    n1: [500, 500],
  },
  reading_long: { n3: [550, 550], n1: [1000, 1000] },
  reading_compare: { n2: [600, 600], n1: [600, 600] },
  reading_main_idea: { n2: [900, 900], n1: [1000, 1000] },
  reading_information: {
    n5: [250, 250],
    n4: [400, 400],
    n3: [600, 600],
    n2: [700, 700],
    n1: [700, 700],
  },
};

export function countJapaneseLetters(input: string): number {
  return stripFurigana(input).match(
    /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/gu,
  )?.length ?? 0;
}

export function stimulusLengthTolerance(
  exam: ExamId,
  type: QuestionType,
): { min: number; max: number } | null {
  const guide = STIMULUS_LENGTH_GUIDE[type]?.[exam];
  if (!guide) return null;
  return { min: (guide[0] * 85) / 100, max: (guide[1] * 115) / 100 };
}

const INDONESIAN_PROMPT_WORDS = new Set([
  "apa", "apakah", "arti", "audio", "bagaimana", "bacaan", "berapa", "cara",
  "dengar", "dengarkan", "dimana", "isi", "jawab", "jawaban", "kalimat",
  "kapan", "kata", "kemana", "lengkapi", "makna", "mana", "manakah",
  "mengapa", "pengumuman", "penggunaan", "perhatikan", "pernyataan",
  "percakapan", "pilih", "pilihlah", "respons", "siapa", "tanggapan",
  "tentukan", "tepat", "wajar",
]);

export function isLikelyIndonesianJftPrompt(prompt: string): boolean {
  const words = stripFurigana(prompt).toLocaleLowerCase("id-ID").match(/[a-z]+/g) ?? [];
  return words.some((word) => INDONESIAN_PROMPT_WORDS.has(word));
}

function normalizeAudioText(input: string): string {
  return getFuriganaReading(input)
    .normalize("NFKC")
    .replace(/[\p{White_Space}\p{P}\p{S}]/gu, "")
    .replace(/[\u30a1-\u30f6]/g, (character) =>
      String.fromCharCode(character.charCodeAt(0) - 0x60),
    );
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function audioReadingMatchesScript(reading: string, script: string): boolean {
  const normalizedScript = normalizeAudioText(script);
  const unknownPattern = /[\p{Script=Han}\p{Number}]+/gu;
  const kanaPattern = "[\\p{Script=Hiragana}ー]+";
  let pattern = "^";
  let lastIndex = 0;

  for (const match of normalizedScript.matchAll(unknownPattern)) {
    const index = match.index ?? 0;
    pattern += escapeRegex(normalizedScript.slice(lastIndex, index));
    pattern += kanaPattern;
    lastIndex = index + match[0].length;
  }
  pattern += `${escapeRegex(normalizedScript.slice(lastIndex))}$`;

  return new RegExp(pattern, "u").test(normalizeAudioText(reading));
}

function validateAudioReadings(
  segments: readonly AudioSegment[],
  owner: string,
  file: string,
  issues: ValidationIssue[],
) {
  segments.forEach((segment, index) => {
    if (!audioReadingMatchesScript(segment.reading, segment.script)) {
      issues.push({
        code: "READING_TIDAK_SAMA",
        file,
        message: `Reading segmen ${index + 1} pada ${owner} tidak sesuai script`,
      });
    }
  });
}

function validateLessonAudioReadings(
  lesson: LessonLevel,
  file: string,
  issues: ValidationIssue[],
) {
  for (const card of lesson.cards) {
    validateAudioReadings(
      card.audioSegments,
      `kartu ${card.id} materi ${lesson.id}`,
      file,
      issues,
    );
    if (card.type === "term") {
      for (const term of card.terms) {
        validateAudioReadings(
          term.audioSegments,
          `kata ${term.id} materi ${lesson.id}`,
          file,
          issues,
        );
      }
    }
  }
}

interface RawDocument {
  collection: Collection;
  folderExam: string;
  file: string;
  data: unknown;
}

interface RawLessonDocument {
  folderExam: string;
  folderChapter: string;
  folderLevel: string;
  file: string;
  data: unknown;
}

interface LoadedLesson {
  file: string;
  lesson: LessonLevel;
}

interface RawStoryDocument {
  folderExam: string;
  file: string;
  data: unknown;
}

interface LoadedStory {
  folderExam: string;
  file: string;
  story: LessonStory;
}

interface RawActivityDocument {
  fileExam: string;
  file: string;
  data: unknown;
}

function toPosix(value: string): string {
  return value.split(path.sep).join("/");
}

function relativeFile(rootDir: string, filePath: string): string {
  return toPosix(path.relative(rootDir, filePath));
}

function readJsonDocuments(
  rootDir: string,
  collection: Collection,
  issues: ValidationIssue[],
  exams?: readonly ExamId[],
): RawDocument[] {
  const collectionDir = path.join(rootDir, collection);
  if (!existsSync(collectionDir)) {
    return [];
  }

  const docs: RawDocument[] = [];
  const examEntries = readdirSync(collectionDir, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name),
  );

  for (const entry of examEntries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const examDir = path.join(collectionDir, entry.name);
    if (exams && !exams.includes(entry.name as ExamId)) continue;
    const jsonFiles = readdirSync(examDir, { withFileTypes: true })
      .filter((file) => file.isFile() && file.name.endsWith(".json"))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (!EXAM_IDS.includes(entry.name as ExamId)) {
      for (const file of jsonFiles) {
        issues.push({
          code: "FOLDER_TIDAK_DIKENAL",
          file: relativeFile(rootDir, path.join(examDir, file.name)),
          message: `Folder ujian ${entry.name} tidak dikenal`,
        });
      }
      continue;
    }

    for (const file of jsonFiles) {
      const filePath = path.join(examDir, file.name);
      const displayFile = relativeFile(rootDir, filePath);
      try {
        const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          docs.push({
            collection,
            folderExam: entry.name,
            file: displayFile,
            data: item,
          });
        }
      } catch (error) {
        issues.push({
          code: "SKEMA_SALAH",
          file: displayFile,
          message: `JSON tidak bisa dibaca: ${
            error instanceof Error ? error.message : String(error)
          }`,
        });
      }
    }
  }

  return docs;
}

function readLessonDocuments(
  rootDir: string,
  issues: ValidationIssue[],
  exams?: readonly ExamId[],
): RawLessonDocument[] {
  const lessonsDir = path.join(rootDir, "lessons");
  if (!existsSync(lessonsDir)) return [];
  const documents: RawLessonDocument[] = [];
  const examEntries = readdirSync(lessonsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((left, right) => left.name.localeCompare(right.name));

  for (const examEntry of examEntries) {
    if (exams && !exams.includes(examEntry.name as ExamId)) continue;
    const examDir = path.join(lessonsDir, examEntry.name);
    const chapterEntries = readdirSync(examDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .sort((left, right) => left.name.localeCompare(right.name));
    for (const chapterEntry of chapterEntries) {
      const chapterDir = path.join(examDir, chapterEntry.name);
      const files = readdirSync(chapterDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .sort((left, right) => left.name.localeCompare(right.name));
      for (const file of files) {
        const filePath = path.join(chapterDir, file.name);
        const displayFile = relativeFile(rootDir, filePath);
        if (!EXAM_IDS.includes(examEntry.name as ExamId)) {
          issues.push({
            code: "FOLDER_TIDAK_DIKENAL",
            file: displayFile,
            message: `Folder ujian ${examEntry.name} tidak dikenal`,
          });
          continue;
        }
        try {
          documents.push({
            folderExam: examEntry.name,
            folderChapter: chapterEntry.name,
            folderLevel: file.name.slice(0, -".json".length),
            file: displayFile,
            data: JSON.parse(readFileSync(filePath, "utf8")),
          });
        } catch (error) {
          issues.push({
            code: "SKEMA_SALAH",
            file: displayFile,
            message: `JSON materi tidak bisa dibaca: ${error instanceof Error ? error.message : String(error)}`,
          });
        }
      }
    }
  }
  return documents;
}

function readStoryDocuments(
  rootDir: string,
  issues: ValidationIssue[],
  exams?: readonly ExamId[],
): RawStoryDocument[] {
  const storiesDir = path.join(rootDir, "stories");
  if (!existsSync(storiesDir)) return [];
  const documents: RawStoryDocument[] = [];
  const examEntries = readdirSync(storiesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((left, right) => left.name.localeCompare(right.name));

  for (const examEntry of examEntries) {
    if (exams && !exams.includes(examEntry.name as ExamId)) continue;
    const examDir = path.join(storiesDir, examEntry.name);
    const files = readdirSync(examDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .sort((left, right) => left.name.localeCompare(right.name));
    for (const file of files) {
      const filePath = path.join(examDir, file.name);
      const displayFile = relativeFile(rootDir, filePath);
      if (!EXAM_IDS.includes(examEntry.name as ExamId)) {
        issues.push({
          code: "FOLDER_TIDAK_DIKENAL",
          file: displayFile,
          message: `Folder ujian ${examEntry.name} tidak dikenal`,
        });
        continue;
      }
      try {
        documents.push({
          folderExam: examEntry.name,
          file: displayFile,
          data: JSON.parse(readFileSync(filePath, "utf8")),
        });
      } catch (error) {
        issues.push({
          code: "SKEMA_SALAH",
          file: displayFile,
          message: `JSON cerita tidak bisa dibaca: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }
  }
  return documents;
}

function readActivityDocuments(
  rootDir: string,
  issues: ValidationIssue[],
  exams?: readonly ExamId[],
): RawActivityDocument[] {
  const activitiesDir = path.join(rootDir, "aktivitas");
  if (!existsSync(activitiesDir)) return [];
  const documents: RawActivityDocument[] = [];
  const files = readdirSync(activitiesDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((left, right) => left.name.localeCompare(right.name));
  for (const file of files) {
    const fileExam = file.name.slice(0, -".json".length);
    const filePath = path.join(activitiesDir, file.name);
    const displayFile = relativeFile(rootDir, filePath);
    if (!EXAM_IDS.includes(fileExam as ExamId)) {
      issues.push({
        code: "FOLDER_TIDAK_DIKENAL",
        file: displayFile,
        message: `Nama file aktivitas ${file.name} tidak memakai ujian yang dikenal`,
      });
      continue;
    }
    if (exams && !exams.includes(fileExam as ExamId)) continue;
    try {
      documents.push({
        fileExam,
        file: displayFile,
        data: JSON.parse(readFileSync(filePath, "utf8")),
      });
    } catch (error) {
      issues.push({
        code: "SKEMA_SALAH",
        file: displayFile,
        message: `JSON aktivitas tidak bisa dibaca: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }
  return documents;
}

function mapSchemaIssues(
  error: ZodError,
  file: string,
): ValidationIssue[] {
  return error.issues.map((issue) => {
    const issuePath = issue.path.join(".");
    const message = `${issuePath ? `${issuePath} ` : ""}${issue.message}`.trim();
    let code: IssueCode = "SKEMA_SALAH";

    if (issue.path[0] === "explanation") {
      code = "PEMBAHASAN_KOSONG";
    } else if (
      issue.path[0] === "answerIndex" &&
      issue.message.toLowerCase().includes("rentang")
    ) {
      code = "KUNCI_DI_LUAR_RENTANG";
    } else if (
      issue.message.toLowerCase().includes("furigana")
    ) {
      code = "FURIGANA_TIDAK_VALID";
    } else if (issue.path[0] === "review") {
      code = "REVIEW_TIDAK_LENGKAP";
    } else if (
      issue.path[0] === "audioSegments" &&
      issue.path[2] === "speaker"
    ) {
      code = "PENUTUR_TIDAK_DIKENAL";
    } else if (issue.message.includes("Id kata")) {
      code = "AKTIVITAS_ID_GANDA";
    } else if (issue.message.includes("Arti kata")) {
      code = "AKTIVITAS_ARTI_GANDA";
    }

    return { code, file, message };
  });
}

function choiceSignature(question: Question, index: number): string {
  const choice = question.choices[index];
  if (!choice) {
    return "";
  }
  if (question.choiceMode === "image") {
    return (choice.imageSrc ?? choice.text ?? "").trim();
  }
  return (choice.text ?? choice.imageSrc ?? "").trim();
}

function validateQuestionSemantics(
  item: LoadedQuestion,
  stimuli: Map<string, LoadedStimulus>,
  publicDir: string,
  issues: ValidationIssue[],
) {
  const { question, file, folderExam } = item;

  validateAudioReadings(question.audioSegments, `soal ${question.id}`, file, issues);

  if (
    QUESTION_TYPE_META[question.type].listening &&
    /\p{Script=Han}/u.test(getFuriganaReading(question.prompt))
  ) {
    issues.push({
      code: "PROMPT_DENGAR_TANPA_FURIGANA",
      file,
      message: `Prompt soal mendengar ${question.id} memiliki kanji tanpa furigana`,
    });
  }

  if (question.exam !== folderExam) {
    issues.push({
      code: "EXAM_TIDAK_SESUAI",
      file,
      message: `exam ${question.exam} tidak sama dengan folder ${folderExam}`,
    });
  }

  if (!isValidTimedSection(question.exam, question.timedSection)) {
    issues.push({
      code: "BAGIAN_TIDAK_DIKENAL",
      file,
      message: `timedSection ${question.timedSection} tidak ada di ${question.exam}`,
    });
  }

  if (!isValidScoringSection(question.exam, question.scoringSection)) {
    issues.push({
      code: "BAGIAN_TIDAK_DIKENAL",
      file,
      message: `scoringSection ${question.scoringSection} tidak ada di ${question.exam}`,
    });
  }

  if (question.answerIndex >= question.choices.length) {
    issues.push({
      code: "KUNCI_DI_LUAR_RENTANG",
      file,
      message: `answerIndex ${question.answerIndex} di luar ${question.choices.length} pilihan`,
    });
  }

  const signatures = question.choices.map((_, index) =>
    choiceSignature(question, index),
  );
  if (new Set(signatures).size !== signatures.length) {
    issues.push({
      code: "PILIHAN_KEMBAR",
      file,
      message: "Ada pilihan jawaban yang isinya sama",
    });
  }

  if (question.explanation.trim().length === 0) {
    issues.push({
      code: "PEMBAHASAN_KOSONG",
      file,
      message: "Pembahasan tidak boleh kosong",
    });
  }

  if (question.type === "sentence_ordering") {
    for (const message of checkSentenceOrdering(question)) {
      issues.push({ code: "SUSUN_KALIMAT_TIDAK_VALID", file, message });
    }
  }

  if (question.answerIndex < question.choices.length) {
    const expectedWrong = question.choices
      .map((_, index) => index)
      .filter((index) => index !== question.answerIndex);
    const seen = new Set<number>();
    let complete = true;

    for (const entry of question.whyWrong) {
      if (
        !expectedWrong.includes(entry.choiceIndex) ||
        seen.has(entry.choiceIndex) ||
        entry.reason.trim().length === 0
      ) {
        complete = false;
        break;
      }
      seen.add(entry.choiceIndex);
    }

    if (complete) {
      complete = expectedWrong.every((index) => seen.has(index));
    }

    if (!complete) {
      issues.push({
        code: "WHYWRONG_TIDAK_LENGKAP",
        file,
        message:
          "whyWrong harus menjelaskan semua pilihan salah, masing-masing satu kali",
      });
    }
  }

  if (
    QUESTION_TYPE_META[question.type].listening &&
    question.status === "ai_checked" &&
    question.audioSegments.some((segment) => !segment.audioSrc)
  ) {
    issues.push({
      code: "AUDIO_BELUM_ADA",
      file,
      message: "Soal mendengar ai_checked wajib punya audioSrc pada setiap segmen",
    });
  }

  const mediaSources: string[] = [];
  for (const choice of question.choices) {
    if (choice.imageSrc) {
      mediaSources.push(choice.imageSrc);
    }
    if (choice.audioSrc) {
      mediaSources.push(choice.audioSrc);
    }
  }
  for (const segment of question.audioSegments) {
    if (item.collection === "mock" && !PEMERAN[segment.speaker].allowedInMock) {
      issues.push({
        code: "PEMERAN_TIDAK_DIIZINKAN",
        file,
        message: `Pemeran ${segment.speaker} tidak boleh dipakai di soal simulasi`,
      });
    }
    if (segment.audioSrc) {
      mediaSources.push(segment.audioSrc);
    }
  }

  for (const src of mediaSources) {
    const relativeSrc = src.startsWith("/") ? src.slice(1) : src;
    const publicRoot = path.resolve(publicDir);
    const mediaRoot = item.collection === "mock" && src.startsWith("/media/mock/")
      ? path.resolve(publicDir, "..", "private")
      : publicRoot;
    const resolved = path.resolve(mediaRoot, relativeSrc);
    const insidePublic =
      resolved === mediaRoot || resolved.startsWith(`${mediaRoot}${path.sep}`);
    const exists =
      insidePublic && existsSync(resolved) && statSync(resolved).isFile();
    if (!exists) {
      issues.push({
        code: "MEDIA_HILANG",
        file,
        message: `Media ${src} tidak ditemukan di penyimpanan media yang benar`,
      });
    }
  }

  // Teks bacaan tampil sebelum soal dijawab, jadi naskah audio akan bocor lewat stimulus.
  if (QUESTION_TYPE_META[question.type].listening && question.stimulusId) {
    issues.push({
      code: "NASKAH_AUDIO_BOCOR",
      file,
      message: "Soal mendengar tidak boleh memakai stimulus. Taruh naskah di audioSegments",
    });
  }

  if (question.stimulusId) {
    const key = `${item.collection}:${question.exam}:${question.stimulusId}`;
    if (!stimuli.has(key)) {
      issues.push({
        code: "STIMULUS_TIDAK_ADA",
        file,
        message: `Stimulus ${question.stimulusId} tidak ditemukan`,
      });
    }
  }
}

function fingerprint(question: Question): string {
  return JSON.stringify({
    exam: question.exam,
    type: question.type,
    prompt: question.prompt,
    choices: question.choices.map((choice) => ({
      text: choice.text ?? null,
      imageSrc: choice.imageSrc ?? null,
      imageAlt: choice.imageAlt ?? null,
      audioSrc: choice.audioSrc ?? null,
    })),
    answerIndex: question.answerIndex,
    audioSegments: question.audioSegments.map((segment) => ({
      speaker: segment.speaker,
      reading: segment.reading,
      script: segment.script,
    })),
  });
}

export function checkPracticeQuotas(
  questions: Array<Pick<Question, "exam" | "type">>,
  exams: readonly ExamId[] = EXAM_IDS,
): ValidationIssue[] {
  const counts = new Map<string, number>();
  for (const question of questions) {
    const key = `${question.exam}:${question.type}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const issues: ValidationIssue[] = [];
  for (const exam of exams) {
    const quota = practiceQuotas[exam];
    for (const [type, required] of Object.entries(quota) as Array<
      [QuestionType, number | undefined]
    >) {
      if (!required) {
        continue;
      }
      const actual = counts.get(`${exam}:${type}`) ?? 0;
      if (actual < required) {
        issues.push({
          code: "KUOTA_KURANG",
          message: `Kuota ${exam} ${type} kurang: ${actual}/${required}`,
        });
      }
    }
  }
  return issues;
}

function lessonConceptClosure(
  lessonId: string,
  lessons: Map<string, LoadedLesson>,
  cache: Map<string, Set<string>>,
  visiting = new Set<string>(),
): Set<string> {
  const cached = cache.get(lessonId);
  if (cached) return cached;
  const lesson = lessons.get(lessonId)?.lesson;
  if (!lesson || visiting.has(lessonId)) return new Set();
  const nextVisiting = new Set(visiting).add(lessonId);
  const concepts = lessonConceptIds(lesson);
  for (const prerequisite of lesson.prerequisites) {
    for (const concept of lessonConceptClosure(prerequisite, lessons, cache, nextVisiting)) {
      concepts.add(concept);
    }
  }
  cache.set(lessonId, concepts);
  return concepts;
}

function validateLessonPrerequisites(
  lessons: Map<string, LoadedLesson>,
  issues: ValidationIssue[],
) {
  for (const { lesson, file } of lessons.values()) {
    for (const prerequisite of lesson.prerequisites) {
      const required = lessons.get(prerequisite)?.lesson;
      if (!required) {
        issues.push({
          code: "MATERI_TIDAK_DIKENAL",
          file,
          message: `Prasyarat ${prerequisite} tidak ditemukan`,
        });
      } else if (required.exam !== lesson.exam) {
        issues.push({
          code: "EXAM_TIDAK_SESUAI",
          file,
          message: `Prasyarat ${prerequisite} berasal dari ujian lain`,
        });
      }
    }

    const visiting = new Set<string>();
    const visit = (id: string): boolean => {
      if (visiting.has(id)) return true;
      const current = lessons.get(id)?.lesson;
      if (!current) return false;
      visiting.add(id);
      const cyclic = current.prerequisites.some(visit);
      visiting.delete(id);
      return cyclic;
    };
    if (visit(lesson.id)) {
      issues.push({
        code: "MATERI_DI_LUAR_CAKUPAN",
        file,
        message: "Prasyarat materi membentuk siklus",
      });
    }
  }
}

function validateQuestionLessons(
  item: LoadedQuestion,
  lessons: Map<string, LoadedLesson>,
  conceptCache: Map<string, Set<string>>,
  issues: ValidationIssue[],
) {
  const { question, file } = item;
  if (!question.lessonIds) return;
  const concepts = question.tags
    .filter((tag) => tag.startsWith("concept:"))
    .map((tag) => tag.slice("concept:".length));
  if (concepts.length === 0) {
    issues.push({
      code: "MATERI_DI_LUAR_CAKUPAN",
      file,
      message: `Soal ${question.id} terhubung ke materi tetapi tidak punya tag concept:`,
    });
  }

  for (const lessonId of question.lessonIds) {
    const loaded = lessons.get(lessonId);
    if (!loaded) {
      issues.push({
        code: "MATERI_TIDAK_DIKENAL",
        file,
        message: `Materi ${lessonId} untuk soal ${question.id} tidak ditemukan`,
      });
      continue;
    }
    if (loaded.lesson.exam !== question.exam) {
      issues.push({
        code: "EXAM_TIDAK_SESUAI",
        file,
        message: `Materi ${lessonId} dan soal ${question.id} berasal dari ujian berbeda`,
      });
    }
    if (concepts.length === 0) continue;
    const allowed = lessonConceptClosure(lessonId, lessons, conceptCache);
    const outside = concepts.filter((concept) => !allowed.has(concept));
    if (outside.length > 0) {
      issues.push({
        code: "MATERI_DI_LUAR_CAKUPAN",
        file,
        message: `Soal ${question.id} menguji ${outside.join(", ")} di luar materi ${lessonId} dan prasyaratnya`,
      });
    }
  }
}

export function checkContentRoot(
  rootDir: string,
  options: ContentCheckOptions,
): ContentCheckResult {
  const issues: ValidationIssue[] = [];
  const warnings: ContentWarning[] = [];
  const rawPractice = readJsonDocuments(rootDir, "practice", issues, options.exams);
  const rawMock = readJsonDocuments(rootDir, "mock", issues, options.exams);
  const rawDocs = [...rawPractice, ...rawMock];

  const lessons = new Map<string, LoadedLesson>();
  for (const doc of readLessonDocuments(rootDir, issues, options.exams)) {
    const parsed = lessonLevelSchema.safeParse(doc.data);
    if (!parsed.success) {
      issues.push(...mapSchemaIssues(parsed.error, doc.file));
      continue;
    }
    const lesson = parsed.data;
    validateLessonAudioReadings(lesson, doc.file, issues);
    const expectedId = `${doc.folderExam}/${doc.folderChapter}/${doc.folderLevel}`;
    if (lesson.id !== expectedId) {
      issues.push({
        code: "MATERI_TIDAK_DIKENAL",
        file: doc.file,
        message: `Materi ${lesson.id} tidak cocok dengan lokasi ${expectedId}`,
      });
    }
    if (lesson.exam !== doc.folderExam) {
      issues.push({
        code: "EXAM_TIDAK_SESUAI",
        file: doc.file,
        message: `exam ${lesson.exam} tidak sama dengan folder ${doc.folderExam}`,
      });
    }
    if (lessons.has(lesson.id)) {
      issues.push({
        code: "ID_GANDA",
        file: doc.file,
        message: `Id materi ${lesson.id} ganda`,
      });
    } else {
      lessons.set(lesson.id, { file: doc.file, lesson });
    }
  }
  validateLessonPrerequisites(lessons, issues);
  const lessonConceptCache = new Map<string, Set<string>>();

  const stories: LoadedStory[] = [];
  for (const doc of readStoryDocuments(rootDir, issues, options.exams)) {
    const parsed = storySchema.safeParse(doc.data);
    if (!parsed.success) {
      issues.push(...mapSchemaIssues(parsed.error, doc.file));
      continue;
    }
    stories.push({ folderExam: doc.folderExam, file: doc.file, story: parsed.data });
  }

  const stimuli = new Map<string, LoadedStimulus>();
  const questions: LoadedQuestion[] = [];

  for (const doc of rawDocs) {
    const data = doc.data;
    const isStimulus =
      typeof data === "object" &&
      data !== null &&
      "kind" in data &&
      (data as { kind?: unknown }).kind === "stimulus";

    if (isStimulus) {
      const parsed = stimulusSchema.safeParse(data);
      if (!parsed.success) {
        issues.push(...mapSchemaIssues(parsed.error, doc.file));
        continue;
      }
      const stimulus = parsed.data;
      if (stimulus.exam !== doc.folderExam) {
        issues.push({
          code: "EXAM_TIDAK_SESUAI",
          file: doc.file,
          message: `exam ${stimulus.exam} tidak sama dengan folder ${doc.folderExam}`,
        });
      }
      const key = `${doc.collection}:${stimulus.exam}:${stimulus.id}`;
      if (stimuli.has(key)) {
        issues.push({
          code: "ID_GANDA",
          file: doc.file,
          message: `Id stimulus ${stimulus.id} ganda`,
        });
      } else {
        stimuli.set(key, {
          collection: doc.collection,
          folderExam: doc.folderExam as ExamId,
          file: doc.file,
          stimulus,
        });
      }
      continue;
    }

    if (
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data)
    ) {
      issues.push({
        code: "SKEMA_SALAH",
        file: doc.file,
        message: "Isi file harus objek soal atau stimulus",
      });
      continue;
    }

    if (!("type" in data)) {
      const looksLikeStimulus = "text" in data && "kind" in data;
      if (looksLikeStimulus) {
        issues.push({
          code: "SKEMA_SALAH",
          file: doc.file,
          message: "kind stimulus tidak dikenali",
        });
      } else {
        issues.push({
          code: "SKEMA_SALAH",
          file: doc.file,
          message: "Soal tidak punya field type",
        });
      }
      continue;
    }

    const parsed = questionSchema.safeParse(data);
    if (!parsed.success) {
      issues.push(...mapSchemaIssues(parsed.error, doc.file));
      continue;
    }

    questions.push({
      collection: doc.collection,
      folderExam: doc.folderExam as ExamId,
      file: doc.file,
      question: parsed.data,
    });
  }

  const practiceById = new Map(
    questions
      .filter((item) => item.collection === "practice")
      .map((item) => [item.question.id, item] as const),
  );
  const activityWordIds = new Map<string, string>();
  for (const doc of readActivityDocuments(rootDir, issues, options.exams)) {
    const parsed = activityFileSchema.safeParse(doc.data);
    if (!parsed.success) {
      issues.push(...mapSchemaIssues(parsed.error, doc.file));
      continue;
    }
    const activityFile = parsed.data;
    if (activityFile.exam !== doc.fileExam) {
      issues.push({
        code: "EXAM_TIDAK_SESUAI",
        file: doc.file,
        message: `exam ${activityFile.exam} tidak sama dengan nama file ${doc.fileExam}`,
      });
    }
    for (const word of activityFile.words) {
      const previous = activityWordIds.get(word.id);
      if (previous) {
        issues.push({
          code: "AKTIVITAS_ID_GANDA",
          file: doc.file,
          message: `Id kata ${word.id} sudah dipakai di ${previous}`,
        });
      } else {
        activityWordIds.set(word.id, doc.file);
      }
    }
    for (const entry of activityFile.listenOrder) {
      const practice = practiceById.get(entry.questionId);
      if (!practice || practice.question.exam !== activityFile.exam) {
        issues.push({
          code: "AKTIVITAS_SOAL_TIDAK_ADA",
          file: doc.file,
          message: `Soal ${entry.questionId} tidak ada di latihan ${activityFile.exam}`,
        });
        continue;
      }
      if (!QUESTION_TYPE_META[practice.question.type].listening) {
        issues.push({
          code: "AKTIVITAS_SOAL_BUKAN_MENDENGAR",
          file: doc.file,
          message: `Soal ${entry.questionId} bukan soal mendengar`,
        });
        continue;
      }
      if (practice.question.audioSegments.length !== 1) {
        issues.push({
          code: "AKTIVITAS_AUDIO_TIDAK_TUNGGAL",
          file: doc.file,
          message: `Soal ${entry.questionId} harus punya tepat satu audioSegment`,
        });
        continue;
      }
      const script = practice.question.audioSegments[0]!.script;
      if (entry.chunks.join("") !== script) {
        issues.push({
          code: "AKTIVITAS_POTONGAN_TIDAK_SAMA",
          file: doc.file,
          message: `Gabungan potongan soal ${entry.questionId} tidak sama persis dengan script audio`,
        });
      }
    }
  }

  const idSeen = new Map<string, string>();
  for (const stimulus of stimuli.values()) {
    const previous = idSeen.get(stimulus.stimulus.id);
    if (previous) {
      issues.push({
        code: "ID_GANDA",
        file: stimulus.file,
        message: `Id ${stimulus.stimulus.id} sudah dipakai di ${previous}`,
      });
    } else {
      idSeen.set(stimulus.stimulus.id, stimulus.file);
    }
  }
  for (const item of questions) {
    const previous = idSeen.get(item.question.id);
    if (previous) {
      issues.push({
        code: "ID_GANDA",
        file: item.file,
        message: `Id ${item.question.id} sudah dipakai di ${previous}`,
      });
    } else {
      idSeen.set(item.question.id, item.file);
    }
    validateQuestionSemantics(
      item,
      stimuli,
      options.publicDir,
      issues,
    );
    validateQuestionLessons(item, lessons, lessonConceptCache, issues);
    if (
      item.question.exam === "jft" &&
      getQuestionInstruction(item.question.type, "id") === null &&
      !isLikelyIndonesianJftPrompt(item.question.prompt)
    ) {
      warnings.push({
        code: "PROMPT_JFT_BUKAN_INDONESIA",
        file: item.file,
        message: `Prompt ${item.question.id} harus berbahasa Indonesia karena ${item.question.type} tidak memiliki perintah Indonesia di config`,
      });
    }
    const tolerance = stimulusLengthTolerance(item.question.exam, item.question.type);
    if (tolerance && item.question.stimulusId) {
      const key = `${item.collection}:${item.question.exam}:${item.question.stimulusId}`;
      const stimulus = stimuli.get(key);
      if (stimulus) {
        const count = countJapaneseLetters(stimulus.stimulus.text);
        if (count < tolerance.min || count > tolerance.max) {
          warnings.push({
            code: "PANJANG_STIMULUS_DI_LUAR_TOLERANSI",
            file: item.file,
            message: `Stimulus ${stimulus.stimulus.id} berisi ${count} huruf Jepang, di luar toleransi ${tolerance.min} sampai ${tolerance.max} untuk ${item.question.type} ${item.question.exam}`,
          });
        }
      }
    }
  }

  for (const loaded of stories) {
    const { story, file, folderExam } = loaded;
    const lesson = lessons.get(story.lessonId)?.lesson;
    if (!lesson) {
      issues.push({
        code: "MATERI_TIDAK_DIKENAL",
        file,
        message: `Materi ${story.lessonId} untuk cerita ${story.id} tidak ditemukan`,
      });
      continue;
    }
    if (lesson.exam !== folderExam) {
      issues.push({
        code: "EXAM_TIDAK_SESUAI",
        file,
        message: `Cerita ${story.id} tidak berada di folder ujian ${lesson.exam}`,
      });
    }
    for (const reaction of story.reactions) {
      for (const questionId of reaction.questionIds ?? []) {
        const belongsToLesson = questions.some((item) =>
          item.collection === "practice" &&
          item.question.id === questionId &&
          item.question.lessonIds?.includes(story.lessonId)
        );
        if (!belongsToLesson) {
          issues.push({
            code: "REAKSI_SOAL_TIDAK_DIKENAL",
            file,
            message: `Reaksi ${reaction.id} menunjuk soal ${questionId} yang tidak ada di materi ${story.lessonId}`,
          });
        }
      }
    }
  }

  const groups = new Map<string, LoadedQuestion[]>();
  for (const item of questions) {
    const key = `${item.collection}:${item.question.exam}`;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }

  for (const [key, group] of groups) {
    const valid = group.filter(
      (item) => item.question.answerIndex < item.question.choices.length,
    );
    if (valid.length === 0) {
      continue;
    }
    const positionCounts = new Map<number, number>();
    for (const item of valid) {
      const index = item.question.answerIndex;
      positionCounts.set(index, (positionCounts.get(index) ?? 0) + 1);
    }
    for (const [position, count] of positionCounts) {
      if (count / valid.length > 0.4) {
        const [collection, exam] = key.split(":");
        issues.push({
          code: "KUNCI_MENUMPUK",
          message: `Kunci ${collection} ${exam} menumpuk di posisi ${position + 1}: ${count}/${valid.length}`,
        });
      }
    }
  }

  const practiceFingerprints = new Map<string, string>();
  for (const item of questions) {
    if (item.collection !== "practice") {
      continue;
    }
    practiceFingerprints.set(fingerprint(item.question), item.file);
  }
  for (const item of questions) {
    if (item.collection !== "mock") {
      continue;
    }
    const original = practiceFingerprints.get(fingerprint(item.question));
    if (original) {
      issues.push({
        code: "SIMULASI_SAMA_DENGAN_LATIHAN",
        file: item.file,
        message: `Soal simulasi sama dengan soal latihan di ${original}`,
      });
    }
  }

  const practiceQuestions = questions
    .filter((item) => item.collection === "practice")
    .map((item) => item.question);
  if (options.requireQuota) {
    issues.push(...checkPracticeQuotas(practiceQuestions, options.exams));
  }

  return {
    issues,
    warnings,
    statusCounts: {
      practice: {
        draft: practiceQuestions.filter((question) => question.status === "draft").length,
        ai_checked: practiceQuestions.filter((question) => question.status === "ai_checked").length,
        reviewed: practiceQuestions.filter((question) => question.status === "reviewed").length,
      },
      mock: {
        draft: questions.filter((item) => item.collection === "mock" && item.question.status === "draft").length,
        ai_checked: questions.filter((item) => item.collection === "mock" && item.question.status === "ai_checked").length,
        reviewed: questions.filter((item) => item.collection === "mock" && item.question.status === "reviewed").length,
      },
    },
    counts: {
      practice: practiceQuestions.length,
      mock: questions.filter((item) => item.collection === "mock").length,
      stimuli: stimuli.size,
    },
  };
}

export interface FixtureSuiteResult {
  issues: ValidationIssue[];
  validCases: number;
  invalidCases: number;
}

interface FixtureCaseMeta {
  rule: IssueCode;
  quota?: boolean;
  validWithoutQuota?: boolean;
}

export function runFixtureSuite(
  fixturesDir: string,
  publicDir: string,
): FixtureSuiteResult {
  const issues: ValidationIssue[] = [];
  let validCases = 0;
  let invalidCases = 0;

  const validRoot = path.join(fixturesDir, "valid");
  if (!existsSync(validRoot)) {
    issues.push({
      code: "FIXTURE_SUITE_GAGAL",
      message: `Folder fixture benar tidak ditemukan: ${validRoot}`,
    });
  } else {
    const result = checkContentRoot(validRoot, {
      publicDir,
      requireQuota: false,
    });
    if (result.counts.practice === 0) {
      issues.push({
        code: "FIXTURE_SUITE_GAGAL",
        message: "Fixture benar harus punya minimal satu soal latihan",
      });
    }
    for (const issue of result.issues) {
      issues.push({
        code: "FIXTURE_SUITE_GAGAL",
        message: `Fixture benar ditolak (${issue.code}) ${issue.file ?? ""} ${issue.message}`.trim(),
      });
    }
    validCases += 1;
  }

  const invalidRoot = path.join(fixturesDir, "invalid");
  if (!existsSync(invalidRoot)) {
    issues.push({
      code: "FIXTURE_SUITE_GAGAL",
      message: `Folder fixture rusak tidak ditemukan: ${invalidRoot}`,
    });
    return { issues, validCases, invalidCases };
  }

  const caseDirs = readdirSync(invalidRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of caseDirs) {
    const caseDir = path.join(invalidRoot, entry.name);
    const metaPath = path.join(caseDir, "case.json");
    if (!existsSync(metaPath)) {
      issues.push({
        code: "FIXTURE_SUITE_GAGAL",
        message: `Fixture rusak ${entry.name} tidak punya case.json`,
      });
      continue;
    }

    let meta: FixtureCaseMeta;
    try {
      meta = JSON.parse(readFileSync(metaPath, "utf8")) as FixtureCaseMeta;
    } catch {
      issues.push({
        code: "FIXTURE_SUITE_GAGAL",
        message: `case.json fixture ${entry.name} tidak bisa dibaca`,
      });
      continue;
    }

    if (!meta.rule) {
      issues.push({
        code: "FIXTURE_SUITE_GAGAL",
        message: `case.json fixture ${entry.name} tidak punya rule`,
      });
      continue;
    }

    if (meta.quota || meta.validWithoutQuota) {
      const withoutQuota = checkContentRoot(caseDir, {
        publicDir,
        requireQuota: false,
      });
      if (withoutQuota.issues.length > 0) {
        issues.push({
          code: "FIXTURE_SUITE_GAGAL",
          message: `Fixture ${entry.name} harus lolos tanpa --quota, tapi: ${withoutQuota.issues
            .map((issue) => issue.code)
            .join(", ")}`,
        });
      }
      const withQuota = checkContentRoot(caseDir, {
        publicDir,
        requireQuota: true,
      });
      if (!withQuota.issues.some((issue) => issue.code === meta.rule)) {
        issues.push({
          code: "FIXTURE_SUITE_GAGAL",
          message: `Fixture ${entry.name} tidak ditolak dengan ${meta.rule}`,
        });
      }
    } else {
      const result = checkContentRoot(caseDir, {
        publicDir,
        requireQuota: false,
      });
      if (result.issues.length === 0) {
        issues.push({
          code: "FIXTURE_SUITE_GAGAL",
          message: `Fixture rusak ${entry.name} diterima`,
        });
      } else if (!result.issues.some((issue) => issue.code === meta.rule)) {
        issues.push({
          code: "FIXTURE_SUITE_GAGAL",
          message: `Fixture ${entry.name} tidak menghasilkan ${meta.rule}, dapat: ${[
            ...new Set(result.issues.map((issue) => issue.code)),
          ].join(", ")}`,
        });
      }
    }
    invalidCases += 1;
  }

  return { issues, validCases, invalidCases };
}
