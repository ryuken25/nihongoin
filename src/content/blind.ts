import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { z } from "zod";

import { EXAM_IDS, QUESTION_TYPE_META } from "@/config/exams";
import { getQuestionInstruction } from "@/config/question-instructions";
import {
  questionSchema,
  stimulusSchema,
  type Question,
  type Review,
  type Stimulus,
} from "@/content/schema";
import { appendReviewLog, readReviewLog, type ReviewLogEntry } from "@/content/review-log";

const nameSchema = z.string().regex(/^[a-z0-9][a-z0-9_-]*$/);

interface DocumentData {
  file: string;
  raw: unknown;
  items: unknown[];
}

interface Corpus {
  documents: Map<string, DocumentData>;
  questions: Map<string, Question>;
  stimuli: Map<string, Stimulus>;
  questionFiles: Map<string, string>;
  stimulusFiles: Map<string, string>;
}

const choiceToOriginalSchema = z.array(z.number().int().min(0)).min(2).max(4);
const blindMapSchema = z.strictObject({
  formatVersion: z.literal(1),
  name: nameSchema,
  createdAt: z.string(),
  contentRoot: z.string().min(1),
  extraFiles: z.array(z.string()),
  questions: z.array(z.strictObject({
    nomor: z.string().min(1),
    id: z.string().min(1),
    file: z.string().min(1),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    choiceToOriginal: choiceToOriginalSchema,
  })),
  stimuli: z.array(z.strictObject({
    id: z.string().min(1),
    file: z.string().min(1),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    questionIds: z.array(z.string().min(1)),
  })),
});

type BlindMap = z.infer<typeof blindMapSchema>;

const alternativeSchema = z.strictObject({
  indeks: z.number().int().min(0),
  alasanTerkuatBisaBenar: z.string().trim().min(1),
  bisaDiterima: z.boolean(),
});

export const checkerAnswerSchema = z.strictObject({
  nomor: z.string().min(1),
  jawaban: z.number().int().min(0),
  yakin: z.number().int().min(0).max(100),
  pilihanLain: z.array(alternativeSchema),
  masalahBahasa: z.array(z.string().trim().min(1)),
  levelTerlaluTinggi: z.array(z.string().trim().min(1)),
});

const checkerAnswersSchema = z.array(checkerAnswerSchema);
export type CheckerAnswer = z.infer<typeof checkerAnswerSchema>;

export interface BlindGenerateOptions {
  contentRoot: string;
  outputRoot: string;
  mapRoot?: string;
  name: string;
  file?: string;
  ids?: string[];
}

export interface BlindCompareOptions {
  outputRoot: string;
  mapRoot?: string;
  name: string;
  reviewLogFile?: string;
  apply?: {
    writer: string;
    checker: string;
  };
  accept?: {
    ids: string[];
    note: string;
  };
  now?: Date;
}

export interface BlindCompareEntry {
  nomor: string;
  id: string;
  status: "LOLOS" | "GAGAL";
  reasons: string[];
  checkerAnswerIndex: number | null;
  acceptedNote?: string;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function contentHash(value: Question | Stimulus): string {
  const copy = { ...value } as Record<string, unknown>;
  delete copy.status;
  delete copy.review;
  return createHash("sha256").update(canonical(copy)).digest("hex");
}

function shuffled<T>(values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = randomInt(index + 1);
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

function sourceFiles(contentRoot: string): string[] {
  const files: string[] = [];
  for (const collection of ["practice", "mock"]) {
    for (const exam of EXAM_IDS) {
      const directory = path.join(contentRoot, collection, exam);
      if (!existsSync(directory)) continue;
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (entry.isFile() && entry.name.endsWith(".json")) {
          files.push(path.join(directory, entry.name));
        }
      }
    }
  }
  return files.sort();
}

function readCorpus(contentRoot: string, extraFiles: string[] = []): Corpus {
  const corpus: Corpus = {
    documents: new Map(),
    questions: new Map(),
    stimuli: new Map(),
    questionFiles: new Map(),
    stimulusFiles: new Map(),
  };
  const files = [...new Set([...sourceFiles(path.resolve(contentRoot)), ...extraFiles.map((file) => path.resolve(file))])];
  for (const file of files) {
    const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
    const items = Array.isArray(raw) ? raw : [raw];
    corpus.documents.set(file, { file, raw, items });
    for (const item of items) {
      if (typeof item !== "object" || item === null) {
        throw new Error(`Isi ${file} harus objek soal atau stimulus`);
      }
      if ("kind" in item && item.kind === "stimulus") {
        const stimulus = stimulusSchema.parse(item);
        if (corpus.stimuli.has(stimulus.id)) throw new Error(`Id stimulus ganda: ${stimulus.id}`);
        corpus.stimuli.set(stimulus.id, stimulus);
        corpus.stimulusFiles.set(stimulus.id, file);
      } else {
        const question = questionSchema.parse(item);
        if (corpus.questions.has(question.id)) throw new Error(`Id soal ganda: ${question.id}`);
        corpus.questions.set(question.id, question);
        corpus.questionFiles.set(question.id, file);
      }
    }
  }
  return corpus;
}

export function blindPaths(outputRoot: string, nameInput: string, mapRootInput?: string) {
  const name = nameSchema.parse(nameInput);
  const root = path.resolve(outputRoot);
  const mapRoot = path.resolve(mapRootInput ?? `${root}-peta`);
  if (
    mapRoot === root ||
    mapRoot.startsWith(`${root}${path.sep}`) ||
    root.startsWith(`${mapRoot}${path.sep}`)
  ) {
    throw new Error("Folder set dan peta harus terpisah dan tidak boleh bersarang");
  }
  return {
    root,
    mapRoot,
    checkerDir: path.join(root, name),
    questionsFile: path.join(root, name, "soal.json"),
    instructionsFile: path.join(root, name, "PETUNJUK.md"),
    mapFile: path.join(mapRoot, `${name}.json`),
    resultFile: path.join(mapRoot, "hasil.json"),
  };
}

const instructions = `# Pemeriksaan buta

Buka hanya folder ini. Jangan membuka folder lain, berkas sumber, peta pengacakan, kunci, atau pembahasan.

Kerjakan setiap soal di \`soal.json\`. Pilihan sudah diacak dan \`nomor\` adalah nomor buatan, bukan id soal. Indeks pilihan dimulai dari 0. Untuk setiap pilihan selain jawaban utama, pikirkan alasan terkuat mengapa pilihan itu mungkin benar; tandai \`bisaDiterima: true\` hanya jika menurutmu pilihan itu benar-benar dapat diterima.

Pada \`prompt\`, penanda \`[[...]]\` menunjukkan kata yang diuji. Di aplikasi, bagian itu tampil bergaris bawah dan tanda kurungnya tidak ditampilkan. Kolom \`perintah\` berisi perintah Jepang untuk mengerjakan soal; nilai \`null\` berarti prompt sudah berupa pertanyaan utuh.

Tulis \`jawaban.json\` di folder ini sebagai larik objek dengan bentuk berikut. Semua kolom wajib ada pada setiap objek.

\`\`\`json
[
  {
    "nomor": "salin nomor buatan dari soal.json",
    "jawaban": 0,
    "yakin": 85,
    "pilihanLain": [
      {
        "indeks": 1,
        "alasanTerkuatBisaBenar": "Alasan paling kuat pilihan ini mungkin benar.",
        "bisaDiterima": false
      }
    ],
    "masalahBahasa": [],
    "levelTerlaluTinggi": []
  }
]
\`\`\`

- \`yakin\` berisi 0 sampai 100. Nilai di bawah 70 akan ditandai.
- Tulis setiap masalah bahasa secara spesifik di \`masalahBahasa\`.
- Tulis kosakata atau tata bahasa yang melampaui level di \`levelTerlaluTinggi\`.
- Jangan menebak berdasarkan urutan asli, id sumber, atau metadata di luar folder ini.
`;

export function generateBlindSet(options: BlindGenerateOptions) {
  const paths = blindPaths(options.outputRoot, options.name, options.mapRoot);
  const extraFile = options.file ? path.resolve(options.file) : undefined;
  const corpus = readCorpus(options.contentRoot, extraFile ? [extraFile] : []);
  let candidates = [...corpus.questions.values()];
  if (extraFile) {
    candidates = candidates.filter((question) => corpus.questionFiles.get(question.id) === extraFile);
  }
  if (options.ids) {
    const requested = [...new Set(options.ids)];
    const byId = new Map(candidates.map((question) => [question.id, question]));
    const missing = requested.filter((id) => !byId.has(id));
    if (missing.length > 0) throw new Error(`Soal tidak ditemukan pada sumber: ${missing.join(", ")}`);
    candidates = requested.map((id) => byId.get(id)!);
  }
  if (candidates.length === 0) throw new Error("Tidak ada soal yang dipilih");

  const usedNumbers = new Set<string>();
  const blindQuestions: unknown[] = [];
  const mapQuestions: BlindMap["questions"] = [];
  const usedStimuli = new Set<string>();
  for (const question of candidates) {
    let nomor: string;
    do {
      nomor = `B-${randomBytes(12).toString("base64url")}`;
    } while (usedNumbers.has(nomor) || corpus.questions.has(nomor));
    usedNumbers.add(nomor);
    const indexedChoices = shuffled(question.choices.map((choice, originalIndex) => ({ choice, originalIndex })));
    const stimulus = question.stimulusId ? corpus.stimuli.get(question.stimulusId) : undefined;
    if (question.stimulusId && !stimulus) throw new Error(`Stimulus ${question.stimulusId} tidak ditemukan`);
    if (stimulus) usedStimuli.add(stimulus.id);
    blindQuestions.push({
      nomor,
      ujian: question.exam,
      jenis: question.type,
      perintah: getQuestionInstruction(question.type, "ja"),
      prompt: question.prompt,
      stimulus: stimulus ? {
        ...(stimulus.title ? { judul: stimulus.title } : {}),
        teks: stimulus.text,
      } : null,
      pilihan: indexedChoices.map(({ choice }) => ({
        ...(choice.text !== undefined ? { text: choice.text } : {}),
        ...(choice.imageSrc !== undefined ? { imageSrc: choice.imageSrc } : {}),
        ...(choice.imageAlt !== undefined ? { imageAlt: choice.imageAlt } : {}),
        ...(choice.audioSrc !== undefined ? { audioSrc: choice.audioSrc } : {}),
      })),
      ...(question.type === "sentence_ordering" ? { posisiBintang: question.starPosition } : {}),
      segmenAudio: question.audioSegments.map((segment, index) => ({
        urutan: index + 1,
        penutur: segment.speaker,
        naskah: segment.script,
      })),
    });
    mapQuestions.push({
      nomor,
      id: question.id,
      file: corpus.questionFiles.get(question.id)!,
      contentHash: contentHash(question),
      choiceToOriginal: indexedChoices.map(({ originalIndex }) => originalIndex),
    });
  }

  const map: BlindMap = {
    formatVersion: 1,
    name: options.name,
    createdAt: new Date().toISOString(),
    contentRoot: path.resolve(options.contentRoot),
    extraFiles: extraFile ? [extraFile] : [],
    questions: mapQuestions,
    stimuli: [...usedStimuli].map((id) => ({
      id,
      file: corpus.stimulusFiles.get(id)!,
      contentHash: contentHash(corpus.stimuli.get(id)!),
      questionIds: [...corpus.questions.values()]
        .filter((question) => question.stimulusId === id)
        .map((question) => question.id)
        .sort(),
    })),
  };
  mkdirSync(paths.checkerDir, { recursive: true });
  mkdirSync(paths.mapRoot, { recursive: true });
  writeFileSync(paths.questionsFile, `${JSON.stringify(blindQuestions, null, 2)}\n`, "utf8");
  writeFileSync(paths.instructionsFile, instructions, "utf8");
  writeFileSync(paths.mapFile, `${JSON.stringify(map, null, 2)}\n`, "utf8");
  return { ...paths, count: blindQuestions.length };
}

function reviewFor(
  current: Review | undefined,
  version: number,
  checkedAt: string,
): Review {
  const methods = [current?.method, "Pemeriksaan buta AI dengan pilihan yang diacak secara kriptografis."]
    .filter((value): value is string => Boolean(value));
  return {
    checkedAt,
    checkedVersion: version,
    method: [...new Set(methods)].join(" "),
    ...(current?.notes ? { notes: current.notes } : {}),
    ...(current?.starOrderChecks ? { starOrderChecks: current.starOrderChecks } : {}),
  };
}

function updateDocumentFiles(corpus: Corpus, updates: Map<string, unknown>): void {
  const dirty = new Set<string>();
  for (const [id, replacement] of updates) {
    const file = corpus.questionFiles.get(id) ?? corpus.stimulusFiles.get(id);
    const document = file ? corpus.documents.get(file) : undefined;
    if (!file || !document) throw new Error(`Berkas sumber untuk ${id} tidak ditemukan`);
    const itemIndex = document.items.findIndex((item) =>
      typeof item === "object" && item !== null && "id" in item && item.id === id);
    if (itemIndex < 0) throw new Error(`${id} tidak ada di ${file}`);
    document.items[itemIndex] = replacement;
    document.raw = Array.isArray(document.raw) ? document.items : replacement;
    dirty.add(file);
  }
  for (const file of dirty) {
    const document = corpus.documents.get(file)!;
    writeFileSync(file, `${JSON.stringify(document.raw, null, 2)}\n`, "utf8");
  }
}

export function compareBlindSet(options: BlindCompareOptions) {
  const paths = blindPaths(options.outputRoot, options.name, options.mapRoot);
  const map = blindMapSchema.parse(JSON.parse(readFileSync(paths.mapFile, "utf8"))) as BlindMap;
  const corpus = readCorpus(map.contentRoot, map.extraFiles);
  const answersPath = path.join(paths.checkerDir, "jawaban.json");
  const parsedAnswers = checkerAnswersSchema.safeParse(JSON.parse(readFileSync(answersPath, "utf8")));
  if (!parsedAnswers.success) {
    throw new Error(`jawaban.json tidak valid: ${parsedAnswers.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`);
  }
  const answerEntries = parsedAnswers.data;
  const answersByNumber = new Map<string, CheckerAnswer>();
  for (const answer of answerEntries) {
    if (answersByNumber.has(answer.nomor)) throw new Error(`Nomor jawaban ganda: ${answer.nomor}`);
    answersByNumber.set(answer.nomor, answer);
  }
  const validNumbers = new Set(map.questions.map((question) => question.nomor));
  const unknownNumber = answerEntries.find((answer) => !validNumbers.has(answer.nomor));
  if (unknownNumber) throw new Error(`Nomor jawaban tidak dikenal: ${unknownNumber.nomor}`);

  const accepted = new Set(options.accept?.ids ?? []);
  const acceptedNote = options.accept?.note.trim();
  if (accepted.size > 0 && !acceptedNote) throw new Error("--accept membutuhkan --note yang tidak kosong");
  for (const id of accepted) {
    if (!map.questions.some((question) => question.id === id)) throw new Error(`Id --accept tidak ada di peta: ${id}`);
  }

  const now = options.now ?? new Date();
  const entries: BlindCompareEntry[] = [];
  const currentQuestions = new Map<string, Question>();
  for (const mapped of map.questions) {
    const question = corpus.questions.get(mapped.id);
    if (!question) throw new Error(`Soal sumber tidak ditemukan: ${mapped.id}`);
    currentQuestions.set(mapped.id, question);
    const answer = answersByNumber.get(mapped.nomor);
    let originalAnswer: number | null = null;
    if (answer) {
      if (answer.jawaban >= mapped.choiceToOriginal.length) {
        throw new Error(`Indeks jawaban di luar pilihan untuk ${mapped.nomor}`);
      }
      originalAnswer = mapped.choiceToOriginal[answer.jawaban]!;
      for (const alternative of answer.pilihanLain) {
        if (alternative.indeks >= mapped.choiceToOriginal.length) {
          throw new Error(`Indeks pilihanLain di luar pilihan untuk ${mapped.nomor}`);
        }
      }
    }
    const hashMatches = contentHash(question) === mapped.contentHash;
    const isAccepted = accepted.has(mapped.id);
    if (isAccepted && (originalAnswer === null || originalAnswer !== question.answerIndex)) {
      throw new Error(`--accept ${mapped.id} hanya boleh jika kunci pemeriksa sama dengan kunci soal`);
    }
    const reasons: string[] = [];
    if (!hashMatches) {
      reasons.push("isi soal berubah sejak berkas buta dibuat");
    } else if (isAccepted) {
      // Pengecualian hanya mengesampingkan keberatan, bukan hash atau kunci.
    } else {
      if (!answer) reasons.push("soal tidak dijawab");
      if (answer && originalAnswer !== question.answerIndex) reasons.push("kunci beda");
      if (answer?.yakin !== undefined && answer.yakin < 70) reasons.push(`yakin di bawah 70 (${answer.yakin})`);
      if (answer && answer.pilihanLain.some((alternative) =>
        alternative.bisaDiterima && mapped.choiceToOriginal[alternative.indeks] !== question.answerIndex)) {
        reasons.push("ada pilihan lain yang bisa diterima");
      }
      if (answer && answer.masalahBahasa.length > 0) reasons.push(`masalah bahasa: ${answer.masalahBahasa.join("; ")}`);
      if (answer && answer.levelTerlaluTinggi.length > 0) reasons.push(`level terlalu tinggi: ${answer.levelTerlaluTinggi.join("; ")}`);
    }
    entries.push({
      nomor: mapped.nomor,
      id: mapped.id,
      status: reasons.length === 0 ? "LOLOS" : "GAGAL",
      reasons,
      checkerAnswerIndex: originalAnswer,
      ...(isAccepted ? { acceptedNote: acceptedNote! } : {}),
    });
  }

  const result = {
    formatVersion: 1 as const,
    name: map.name,
    comparedAt: now.toISOString(),
    questions: entries,
  };
  mkdirSync(path.dirname(paths.resultFile), { recursive: true });
  writeFileSync(paths.resultFile, `${JSON.stringify(result, null, 2)}\n`, "utf8");

  if (!options.apply) return { ...result, applied: undefined, paths };
  const writer = options.apply.writer.trim();
  const checker = options.apply.checker.trim();
  if (!writer || !checker) throw new Error("--apply membutuhkan --writer dan --checker");
  if (entries.some((entry) => entry.reasons.some((reason) => reason.includes("isi soal berubah")))) {
    throw new Error("--apply ditolak karena ada isi soal yang berubah");
  }
  for (const stimulus of map.stimuli) {
    const current = corpus.stimuli.get(stimulus.id);
    if (!current || contentHash(current) !== stimulus.contentHash) {
      throw new Error(`--apply ditolak karena stimulus ${stimulus.id} berubah atau hilang`);
    }
  }

  const checkedAt = now.toISOString();
  const reviewLogFile = path.resolve(options.reviewLogFile ?? path.join(path.dirname(map.contentRoot), "private", "review-log.json"));
  readReviewLog(reviewLogFile);
  const updates = new Map<string, unknown>();
  const reviewEntries: ReviewLogEntry[] = [];
  const appliedQuestionIds: string[] = [];
  const skippedReviewedIds: string[] = [];
  const draftWithoutAudioIds: string[] = [];
  for (const entry of entries) {
    if (entry.status !== "LOLOS") continue;
    const question = currentQuestions.get(entry.id)!;
    if (question.status === "reviewed") {
      skippedReviewedIds.push(question.id);
      continue;
    }
    const missingAudio = QUESTION_TYPE_META[question.type].listening &&
      question.audioSegments.some((segment) => !segment.audioSrc);
    if (missingAudio) draftWithoutAudioIds.push(question.id);
    const file = corpus.questionFiles.get(question.id)!;
    const document = corpus.documents.get(file)!;
    const raw = document.items.find((item) =>
      typeof item === "object" && item !== null && "id" in item && item.id === question.id) as Record<string, unknown>;
    const review = reviewFor(question.review, question.version, checkedAt);
    updates.set(question.id, {
      ...raw,
      status: missingAudio ? "draft" : "ai_checked",
      review,
    });
    reviewEntries.push({
      id: question.id,
      version: question.version,
      writer,
      checker,
      checkedAt,
      kind: "question",
      method: review.method!,
      ...(entry.acceptedNote ? { note: `Pengecualian pemeriksa: ${entry.acceptedNote}` } : {}),
    });
    appliedQuestionIds.push(question.id);
  }

  const appliedStimulusIds: string[] = [];
  for (const mapped of map.stimuli) {
    const stimulus = corpus.stimuli.get(mapped.id)!;
    if (stimulus.status === "reviewed") continue;
    const linkedIds = [...corpus.questions.values()]
      .filter((question) => question.stimulusId === stimulus.id)
      .map((question) => question.id);
    const allPassed = linkedIds.length > 0 && linkedIds.every((id) =>
      entries.some((entry) => entry.id === id && entry.status === "LOLOS"));
    if (!allPassed) continue;
    const file = corpus.stimulusFiles.get(stimulus.id)!;
    const document = corpus.documents.get(file)!;
    const raw = document.items.find((item) =>
      typeof item === "object" && item !== null && "id" in item && item.id === stimulus.id) as Record<string, unknown>;
    const review = reviewFor(stimulus.review, stimulus.version, checkedAt);
    updates.set(stimulus.id, {
      ...raw,
      status: "ai_checked",
      review,
    });
    reviewEntries.push({
      id: stimulus.id,
      version: stimulus.version,
      writer,
      checker,
      checkedAt,
      kind: "stimulus",
      method: review.method!,
    });
    appliedStimulusIds.push(stimulus.id);
  }
  updateDocumentFiles(corpus, updates);
  const applied = {
    writer,
    checker,
    checkedAt,
    reviewLogFile,
    appliedQuestionIds,
    skippedReviewedIds,
    draftWithoutAudioIds,
    appliedStimulusIds,
  };
  if (reviewEntries.length > 0) appendReviewLog(reviewLogFile, reviewEntries);
  writeFileSync(paths.resultFile, `${JSON.stringify({ ...result, applied }, null, 2)}\n`, "utf8");
  return { ...result, applied, paths };
}
