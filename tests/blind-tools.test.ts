import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { audioNaskahRows, writeAudioNaskah } from "@/content/audio-naskah";
import { compareBlindSet, generateBlindSet, type BlindCompareEntry, type CheckerAnswer } from "@/content/blind";
import { checkContentRoot, checkPracticeQuotas } from "@/content/checker";
import { readMockContent } from "@/content/mock-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import { readReviewLog } from "@/content/review-log";
import type { QuestionType } from "@/config/exams";

let temporaryRoot = "";
let projectRoot = "";
let contentRoot = "";
let outputRoot = "";
let mapRoot = "";
let reviewLogFile = "";

function question(id: string, type: QuestionType = "grammar_form"): Question {
  const listening = type === "listening_quick_response";
  const reading = type === "reading_short";
  return questionSchema.parse({
    id,
    exam: "n5",
    type,
    timedSection: listening ? "listening" : reading || type === "sentence_ordering" ? "grammar_reading" : "vocabulary",
    scoringSection: listening ? "listening" : "language_reading",
    ...(reading ? { stimulusId: "stim-buta" } : {}),
    order: 1,
    prompt: type === "sentence_ordering" ? "私は ＿＿ ★ ＿＿ ＿＿。" : "{今日|きょう}の質問です。",
    choices: [{ text: "選択肢零" }, { text: "選択肢一" }, { text: "選択肢二" }, { text: "選択肢三" }],
    answerIndex: 1,
    translation: `TERJEMAHAN_RAHASIA_${id}`,
    explanation: `PENJELASAN_RAHASIA_${id}`,
    whyWrong: [
      { choiceIndex: 0, reason: `ALASAN_SALAH_RAHASIA_0_${id}` },
      { choiceIndex: 2, reason: `ALASAN_SALAH_RAHASIA_2_${id}` },
      { choiceIndex: 3, reason: `ALASAN_SALAH_RAHASIA_3_${id}` },
    ],
    evidence: `BUKTI_KUNCI_RAHASIA_${id}`,
    tags: ["tag-rahasia"],
    difficulty: 5,
    version: 1,
    status: "draft",
    ...(type === "sentence_ordering" ? {
      starPosition: 2,
      correctOrder: [0, 1, 2, 3],
      review: { starOrderChecks: ["URUTAN_RAHASIA"] },
    } : {}),
    ...(listening ? {
      audioSegments: [{
        speaker: "ren",
        script: "{明日|あした}に行きます。",
        reading: "あしたにいきます。",
      }],
    } : {}),
  });
}

function stimulus(): Stimulus {
  return stimulusSchema.parse({
    kind: "stimulus",
    id: "stim-buta",
    exam: "n5",
    title: "Judul bacaan",
    text: "{今日|きょう}は日曜日です。",
    translation: "TERJEMAHAN_STIMULUS_RAHASIA",
    version: 1,
    status: "draft",
  });
}

function writeJson(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function fixtureFiles(): string[] {
  const files = [
    path.join(contentRoot, "practice", "n5", "a.json"),
    path.join(contentRoot, "practice", "n5", "b.json"),
    path.join(contentRoot, "practice", "n5", "stimuli.json"),
  ];
  writeJson(files[0]!, [question("soal-a"), question("soal-susun", "sentence_ordering")]);
  writeJson(files[1]!, [question("soal-baca", "reading_short"), question("soal-dengar", "listening_quick_response")]);
  writeJson(files[2]!, stimulus());
  return files;
}

function readQuestions(file: string): Question[] {
  return (JSON.parse(readFileSync(file, "utf8")) as unknown[]).map((item) => questionSchema.parse(item));
}

function correctAnswers(): CheckerAnswer[] {
  const map = JSON.parse(readFileSync(path.join(mapRoot, "uji.json"), "utf8")) as {
    questions: Array<{ nomor: string; id: string; choiceToOriginal: number[] }>;
  };
  const sources = new Map([
    ...readQuestions(path.join(contentRoot, "practice", "n5", "a.json")),
    ...readQuestions(path.join(contentRoot, "practice", "n5", "b.json")),
  ].map((item) => [item.id, item]));
  return map.questions.map((entry) => ({
    nomor: entry.nomor,
    jawaban: entry.choiceToOriginal.indexOf(sources.get(entry.id)!.answerIndex),
    yakin: 95,
    pilihanLain: entry.choiceToOriginal.map((_, indeks) => ({
      indeks,
      alasanTerkuatBisaBenar: "Alasan terkuat versi pemeriksa.",
      bisaDiterima: false,
    })),
    masalahBahasa: [],
    levelTerlaluTinggi: [],
  }));
}

function status(entries: BlindCompareEntry[], id: string): BlindCompareEntry {
  return entries.find((entry) => entry.id === id)!;
}

beforeEach(() => {
  mkdirSync(path.join(process.cwd(), "test-results"), { recursive: true });
  temporaryRoot = mkdtempSync(path.join(process.cwd(), "test-results", "blind-test-"));
  projectRoot = path.join(temporaryRoot, "project");
  contentRoot = path.join(projectRoot, "content");
  outputRoot = path.join(temporaryRoot, "blind");
  mapRoot = path.join(temporaryRoot, "blind-peta");
  reviewLogFile = path.join(projectRoot, "private", "review-log.json");
  fixtureFiles();
});

afterEach(() => {
  rmSync(temporaryRoot, { recursive: true, force: true });
});

describe("alat pemeriksaan buta", () => {
  it("menulis allowlist tanpa id, kunci, penanda, atau metadata terlarang; peta tetap terpisah", () => {
    const generated = generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    expect(generated.count).toBe(4);
    const raw = readFileSync(generated.questionsFile, "utf8");
    for (const forbidden of [
      "soal-a", "soal-susun", "soal-baca", "soal-dengar", "stim-buta",
      "answerIndex", "correctOrder", "starOrderChecks", "explanation", "evidence",
      "whyWrong", "translation", "tags", "review", "difficulty", "RAHASIA",
    ]) {
      expect(raw).not.toContain(forbidden);
    }
    const blind = JSON.parse(raw) as Array<Record<string, unknown>>;
    const allowedTop = new Set(["nomor", "ujian", "jenis", "perintah", "prompt", "stimulus", "pilihan", "posisiBintang", "segmenAudio"]);
    for (const item of blind) {
      expect(Object.keys(item).every((key) => allowedTop.has(key))).toBe(true);
      expect(item.nomor).toMatch(/^B-[A-Za-z0-9_-]{16}$/);
      for (const choice of item.pilihan as Array<Record<string, unknown>>) {
        expect(Object.keys(choice).every((key) => ["text", "imageSrc", "imageAlt", "audioSrc"].includes(key))).toBe(true);
      }
      for (const segment of item.segmenAudio as Array<Record<string, unknown>>) {
        expect(Object.keys(segment).sort()).toEqual(["naskah", "penutur", "urutan"]);
      }
    }
    const reading = blind.find((item) => item.jenis === "reading_short")!;
    expect(Object.keys(reading.stimulus as object).sort()).toEqual(["judul", "teks"]);
    expect(reading.perintah).toBeNull();
    expect(blind.find((item) => item.jenis === "grammar_form")?.perintah).toBe("＿＿＿に入る言葉を選んでください。");
    expect(existsSync(generated.instructionsFile)).toBe(true);
    const instructions = readFileSync(generated.instructionsFile, "utf8");
    expect(instructions).toContain("Buka hanya folder ini");
    expect(instructions).toContain("[[...]]");
    expect(instructions).toContain("perintah");
    expect(generated.mapFile).toBe(path.join(mapRoot, "uji.json"));
    expect(generated.mapFile.startsWith(`${generated.checkerDir}${path.sep}`)).toBe(false);
    expect(readFileSync(generated.mapFile, "utf8")).toContain("soal-a");

    const selected = generateBlindSet({
      contentRoot,
      outputRoot,
      mapRoot,
      name: "uji",
      file: path.join(contentRoot, "practice", "n5", "b.json"),
      ids: ["soal-dengar"],
    });
    expect((JSON.parse(readFileSync(selected.questionsFile, "utf8")) as unknown[]).length).toBe(1);
  });

  it("memetakan jawaban dan menjelaskan semua penyebab GAGAL tanpa mengubah sumber", () => {
    generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    const before = readFileSync(path.join(contentRoot, "practice", "n5", "a.json"), "utf8");
    const answers = correctAnswers();
    const map = JSON.parse(readFileSync(path.join(mapRoot, "uji.json"), "utf8")) as {
      questions: Array<{ id: string; nomor: string; choiceToOriginal: number[] }>;
    };
    const numberFor = (id: string) => map.questions.find((entry) => entry.id === id)!.nomor;
    const wrong = answers.find((answer) => answer.nomor === numberFor("soal-a"))!;
    wrong.jawaban = wrong.jawaban === 0 ? 1 : 0;
    const uncertain = answers.find((answer) => answer.nomor === numberFor("soal-susun"))!;
    uncertain.yakin = 69;
    const alternative = answers.find((answer) => answer.nomor === numberFor("soal-baca"))!;
    const alternativeMap = map.questions.find((entry) => entry.id === "soal-baca")!;
    const alternativeIndex = alternativeMap.choiceToOriginal.findIndex((original) => original !== 1);
    alternative.pilihanLain[alternativeIndex]!.bisaDiterima = true;
    const language = answers.find((answer) => answer.nomor === numberFor("soal-dengar"))!;
    language.masalahBahasa = ["Kalimat tidak wajar"];
    language.levelTerlaluTinggi = ["漢字 terlalu sulit"];
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), answers);

    const result = compareBlindSet({ outputRoot, mapRoot, name: "uji", now: new Date("2032-01-02T00:00:00.000Z") });
    expect(status(result.questions, "soal-a").reasons).toContain("kunci beda");
    expect(status(result.questions, "soal-susun").reasons[0]).toContain("yakin di bawah 70");
    expect(status(result.questions, "soal-baca").reasons).toContain("ada pilihan lain yang bisa diterima");
    expect(status(result.questions, "soal-dengar").reasons.join(" ")).toContain("masalah bahasa");
    expect(status(result.questions, "soal-dengar").reasons.join(" ")).toContain("level terlalu tinggi");
    expect(readFileSync(path.join(contentRoot, "practice", "n5", "a.json"), "utf8")).toBe(before);
    expect(existsSync(path.join(mapRoot, "hasil.json"))).toBe(true);

    writeJson(path.join(outputRoot, "uji", "jawaban.json"), answers.slice(0, -1));
    const missing = compareBlindSet({ outputRoot, mapRoot, name: "uji" });
    expect(status(missing.questions, "soal-dengar").reasons).toContain("soal tidak dijawab");
    answers[0]!.yakin = 101;
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), answers);
    expect(() => compareBlindSet({ outputRoot, mapRoot, name: "uji" })).toThrow(/jawaban.json tidak valid/);
  });

  it("apply hanya memproses LOLOS, menjaga reviewed, mengisi review, dan menahan listening tanpa audio", () => {
    const sourceA = path.join(contentRoot, "practice", "n5", "a.json");
    const reviewed = {
      ...question("soal-a"),
      status: "reviewed",
      review: { checkedAt: "2030-01-01", checkedVersion: 1, method: "Pemeriksaan manusia." },
    };
    writeJson(sourceA, [reviewed, question("soal-susun", "sentence_ordering")]);
    generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), correctAnswers());
    const result = compareBlindSet({
      outputRoot,
      mapRoot,
      name: "uji",
      reviewLogFile,
      apply: { writer: "model-penulis", checker: "model-pemeriksa" },
      now: new Date("2032-01-02T03:04:05.000Z"),
    });
    expect(result.questions.every((entry) => entry.status === "LOLOS")).toBe(true);
    const a = readQuestions(sourceA);
    const b = readQuestions(path.join(contentRoot, "practice", "n5", "b.json"));
    expect(a.find((item) => item.id === "soal-a")?.status).toBe("reviewed");
    expect(a.find((item) => item.id === "soal-a")?.review).toEqual(reviewed.review);
    expect(a.find((item) => item.id === "soal-susun")).toMatchObject({
      status: "ai_checked",
      review: {
        checkedAt: "2032-01-02T03:04:05.000Z",
        checkedVersion: 1,
        method: "Pemeriksaan buta AI dengan pilihan yang diacak secara kriptografis.",
        starOrderChecks: ["URUTAN_RAHASIA"],
      },
    });
    expect(b.find((item) => item.id === "soal-dengar")).toMatchObject({
      status: "draft",
      review: {
        checkedAt: "2032-01-02T03:04:05.000Z",
        checkedVersion: 1,
        method: "Pemeriksaan buta AI dengan pilihan yang diacak secara kriptografis.",
      },
    });
    const updatedStimulus = stimulusSchema.parse(JSON.parse(readFileSync(path.join(contentRoot, "practice", "n5", "stimuli.json"), "utf8")));
    expect(updatedStimulus.status).toBe("ai_checked");
    expect(updatedStimulus.review).toMatchObject({ checkedAt: "2032-01-02T03:04:05.000Z", checkedVersion: 1 });
    const log = readReviewLog(reviewLogFile);
    expect(log).toHaveLength(4);
    expect(log.every((entry) => entry.writer === "model-penulis" && entry.checker === "model-pemeriksa")).toBe(true);
    expect(log.map((entry) => entry.id).sort()).toEqual(["soal-baca", "soal-dengar", "soal-susun", "stim-buta"].sort());
    expect(log.every((entry) => !("checkedBy" in entry))).toBe(true);
    expect(JSON.stringify([...a, ...b, updatedStimulus])).not.toMatch(/"writer"|"checker"|"checkedBy"/);
  });

  it("accept hanya berlaku dengan kunci yang sama dan menyimpan alasan; perubahan hash menolak apply", () => {
    generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    const answers = correctAnswers();
    const map = JSON.parse(readFileSync(path.join(mapRoot, "uji.json"), "utf8")) as {
      questions: Array<{ id: string; nomor: string }>;
    };
    const nomorA = map.questions.find((entry) => entry.id === "soal-a")!.nomor;
    answers.find((answer) => answer.nomor === nomorA)!.masalahBahasa = ["Keberatan yang keliru"];
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), answers);
    const accepted = compareBlindSet({
      outputRoot,
      mapRoot,
      name: "uji",
      reviewLogFile,
      accept: { ids: ["soal-a"], note: "Contoh salah tafsir pemeriksa" },
      apply: { writer: "writer", checker: "checker" },
    });
    expect(status(accepted.questions, "soal-a").status).toBe("LOLOS");
    expect(readReviewLog(reviewLogFile).find((entry) => entry.id === "soal-a")?.note).toContain("Contoh salah tafsir pemeriksa");

    generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    const wrongAnswers = correctAnswers();
    const currentMap = JSON.parse(readFileSync(path.join(mapRoot, "uji.json"), "utf8")) as {
      questions: Array<{ id: string; nomor: string }>;
    };
    const currentNomorA = currentMap.questions.find((entry) => entry.id === "soal-a")!.nomor;
    const wrong = wrongAnswers.find((answer) => answer.nomor === currentNomorA)!;
    wrong.jawaban = wrong.jawaban === 0 ? 1 : 0;
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), wrongAnswers);
    expect(() => compareBlindSet({
      outputRoot,
      mapRoot,
      name: "uji",
      accept: { ids: ["soal-a"], note: "Tidak boleh" },
    })).toThrow(/hanya boleh jika kunci pemeriksa sama/);

    fixtureFiles();
    generateBlindSet({ contentRoot, outputRoot, mapRoot, name: "uji" });
    writeJson(path.join(outputRoot, "uji", "jawaban.json"), correctAnswers());
    const sourceA = path.join(contentRoot, "practice", "n5", "a.json");
    const changed = JSON.parse(readFileSync(sourceA, "utf8")) as Array<Record<string, unknown>>;
    changed[0]!.prompt = "Prompt berubah setelah blind.";
    writeJson(sourceA, changed);
    const compared = compareBlindSet({ outputRoot, mapRoot, name: "uji" });
    expect(status(compared.questions, "soal-a").reasons).toContain("isi soal berubah sejak berkas buta dibuat");
    expect(() => compareBlindSet({
      outputRoot,
      mapRoot,
      name: "uji",
      reviewLogFile,
      apply: { writer: "writer", checker: "checker" },
    })).toThrow(/--apply ditolak/);
    expect(readQuestions(sourceA).every((item) => item.status === "draft")).toBe(true);
  });
});

describe("pembaca, kuota, audio, dan naskah", () => {
  it("membaca beberapa berkas per folder, memfilter kuota, dan menolak ai_checked tanpa audio", async () => {
    writeJson(path.join(contentRoot, "mock", "n5", "a.json"), [question("mock-a")]);
    writeJson(path.join(contentRoot, "mock", "n5", "b.json"), [{
      ...question("mock-dengar", "listening_quick_response"),
      status: "ai_checked",
    }]);
    expect(loadPracticeContent("n5", projectRoot).questions).toHaveLength(4);
    expect((await readMockContent("n5", projectRoot)).questions).toHaveLength(2);
    writeJson(path.join(contentRoot, "mock", "n5", "b.json"), [{
      ...question("mock-dengar", "listening_quick_response"),
      stimulusId: "naskah",
      status: "ai_checked",
    }]);
    const result = checkContentRoot(contentRoot, {
      publicDir: path.join(projectRoot, "public"),
      exams: ["n5"],
      requireQuota: true,
    });
    expect(result.issues.some((issue) => issue.code === "AUDIO_BELUM_ADA")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "NASKAH_AUDIO_BOCOR")).toBe(true);
    expect(result.statusCounts.practice.draft).toBe(4);
    expect(result.statusCounts.mock.ai_checked).toBe(1);
    const jftOnly = checkPracticeQuotas([{ exam: "n5", type: "grammar_form" }], ["jft"]);
    expect(jftOnly.every((issue) => !issue.message.includes("Kuota n5"))).toBe(true);
  });

  it("menulis semua segmen dengan nomor mulai 1 dan naskah tanpa furigana", () => {
    const rows = audioNaskahRows(contentRoot);
    expect(rows).toEqual([{
      questionId: "soal-dengar",
      segment: 1,
      speaker: "ren",
      script: "明日に行きます。",
      reading: "あしたにいきます。",
    }]);
    const output = path.join(temporaryRoot, "audio-naskah.json");
    writeAudioNaskah(contentRoot, output);
    expect(JSON.parse(readFileSync(output, "utf8"))).toEqual(rows);
    expect(readFileSync(output, "utf8")).not.toContain("{明日|あした}");
  });
});
