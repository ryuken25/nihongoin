import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  EXAM_IDS,
  practiceQuotas,
  type QuestionType,
} from "@/config/exams";
import {
  checkContentRoot,
  checkPracticeQuotas,
  countJapaneseLetters,
  isLikelyIndonesianJftPrompt,
  runFixtureSuite,
  stimulusLengthTolerance,
  type IssueCode,
} from "@/content/checker";

const projectRoot = process.cwd();
const contentRoot = path.join(projectRoot, "content");
const fixturesDir = path.join(contentRoot, "fixtures");
const validRoot = path.join(fixturesDir, "valid");
const invalidRoot = path.join(fixturesDir, "invalid");
const publicDir = path.join(projectRoot, "public");

interface CaseMeta {
  rule: IssueCode;
  quota?: boolean;
  validWithoutQuota?: boolean;
}

const expectedRules: Record<string, IssueCode> = {
  "skema-salah": "SKEMA_SALAH",
  "id-ganda": "ID_GANDA",
  "kunci-di-luar-rentang": "KUNCI_DI_LUAR_RENTANG",
  "pilihan-kembar": "PILIHAN_KEMBAR",
  "pembahasan-kosong": "PEMBAHASAN_KOSONG",
  "media-hilang": "MEDIA_HILANG",
  "whywrong-tidak-lengkap": "WHYWRONG_TIDAK_LENGKAP",
  "kunci-menumpuk": "KUNCI_MENUMPUK",
  "kuota-kurang": "KUOTA_KURANG",
  "mock-sama-dengan-latihan": "SIMULASI_SAMA_DENGAN_LATIHAN",
  "furigana-salah": "FURIGANA_TIDAK_VALID",
  "reading-tidak-sama": "READING_TIDAK_SAMA",
  "prompt-dengar-tanpa-furigana": "PROMPT_DENGAR_TANPA_FURIGANA",
  "penutur-tidak-dikenal": "PENUTUR_TIDAK_DIKENAL",
    "pemeran-tidak-diizinkan": "PEMERAN_TIDAK_DIIZINKAN",
    "susun-kalimat-tidak-valid": "SUSUN_KALIMAT_TIDAK_VALID",
    "materi-di-luar-cakupan": "MATERI_DI_LUAR_CAKUPAN",
    "materi-tidak-dikenal": "MATERI_TIDAK_DIKENAL",
};

describe("pemeriksa konten", () => {
  it("menerima fixture benar", () => {
    const result = checkContentRoot(validRoot, {
      publicDir,
      requireQuota: false,
    });
    expect(result.issues).toEqual([]);
    expect(result.counts).toEqual({
      practice: 10,
      mock: 3,
      stimuli: 1,
    });
  });

  it("menerima latihan dan simulasi pada konten asli", () => {
    const result = checkContentRoot(contentRoot, {
      publicDir,
      requireQuota: false,
    });
    expect(result.issues).toEqual([]);
    expect(result.counts.practice).toBeGreaterThanOrEqual(27);
    if (!existsSync(path.join(contentRoot, "mock"))) {
      console.info("SKIP: content/mock tidak ada; jumlah dan peringatan khusus simulasi privat tidak diperiksa.");
      expect(result.counts.mock).toBe(0);
      return;
    }
    console.info(`Konten simulasi privat terdeteksi: ${result.counts.mock} soal diperiksa.`);
  });

  it("menolak questionIds reaksi yang tidak termasuk dalam level cerita", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-reaksi-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const storyPath = path.join(fixtureRoot, "stories", "n5", "cerita-kecil.json");
      const story = JSON.parse(readFileSync(storyPath, "utf8")) as {
        reactions: Array<{ questionIds: string[] }>;
      };
      story.reactions[0]!.questionIds = ["n5-konbini-001"];
      writeFileSync(storyPath, `${JSON.stringify(story, null, 2)}\n`);

      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      expect(result.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({
          code: "REAKSI_SOAL_TIDAK_DIKENAL",
          file: "stories/n5/cerita-kecil.json",
        }),
      ]));
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("menghitung huruf Jepang tanpa furigana, tanda baca, dan spasi", () => {
    expect(countJapaneseLetters("{漢字|かんじ}、 スーパー〜 アイウ")).toBe(9);
    expect(countJapaneseLetters("{東京|とうきょう}。１２３")).toBe(2);
    expect(countJapaneseLetters("この[[{漢字|かんじ}]]です")).toBe(6);
  });

  it("mencocokkan reading dengan toleransi kana dan bagian tanpa furigana", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-reading-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const questionPath = path.join(fixtureRoot, "practice", "n5", "audio.json");
      const question = JSON.parse(readFileSync(questionPath, "utf8")) as {
        audioSegments: Array<{ reading: string; script: string }>;
      };
      const segment = question.audioSegments[0]!;
      segment.script = "{明日|あした}、図書館で３時に{会|あ}います。";
      segment.reading = "アシタ トショカンデ サンジニアイマス";
      writeFileSync(questionPath, `${JSON.stringify(question, null, 2)}\n`);
      expect(checkContentRoot(fixtureRoot, { publicDir, requireQuota: false }).issues).toEqual([]);

      segment.reading = "アシタ トショカンデ サンジデアイマス";
      writeFileSync(questionPath, `${JSON.stringify(question, null, 2)}\n`);
      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      expect(result.issues).toEqual([
        expect.objectContaining({ code: "READING_TIDAK_SAMA", file: "practice/n5/audio.json" }),
      ]);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("memeriksa reading pada latihan, simulasi, dan kartu materi", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-reading-cakupan-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const files = [
        ["practice", "n5", "audio.json"],
        ["mock", "n5", "003.json"],
        ["lessons", "n5", "baru-sampai", "belanja-konbini.json"],
      ];
      for (const parts of files) {
        const filePath = path.join(fixtureRoot, ...parts);
        const document = JSON.parse(readFileSync(filePath, "utf8")) as {
          audioSegments?: Array<{ reading: string }>;
          cards?: Array<{
            audioSegments: Array<{ reading: string }>;
            terms?: Array<{ audioSegments: Array<{ reading: string }> }>;
          }>;
        };
        if (document.audioSegments) document.audioSegments[0]!.reading = "ちがいます。";
        if (document.cards) {
          const card = document.cards[0]!;
          card.audioSegments[0]!.reading = "ちがいます。";
          const terms = card.terms;
          if (terms) terms[0]!.audioSegments[0]!.reading = "ちがいます。";
        }
        writeFileSync(filePath, `${JSON.stringify(document, null, 2)}\n`);
      }

      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      const mismatches = result.issues.filter((issue) => issue.code === "READING_TIDAK_SAMA");
      expect(mismatches.map((issue) => issue.file)).toEqual([
        "lessons/n5/baru-sampai/belanja-konbini.json",
        "lessons/n5/baru-sampai/belanja-konbini.json",
        "practice/n5/audio.json",
        "mock/n5/003.json",
      ]);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("menolak kanji tanpa furigana hanya pada prompt soal mendengar", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-prompt-dengar-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const questionPath = path.join(fixtureRoot, "practice", "n5", "audio.json");
      const question = JSON.parse(readFileSync(questionPath, "utf8")) as { prompt: string };
      question.prompt = "{音声|おんせい}を{聞|き}いて、正しい{返事|へんじ}を{選|えら}んでください。";
      writeFileSync(questionPath, `${JSON.stringify(question, null, 2)}\n`);

      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      expect(result.issues).toEqual([
        expect.objectContaining({
          code: "PROMPT_DENGAR_TANPA_FURIGANA",
          file: "practice/n5/audio.json",
        }),
      ]);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("menolak penanda kata yang tidak punya pasangan", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-penanda-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const questionPath = path.join(fixtureRoot, "practice", "n5", "text.json");
      const question = JSON.parse(readFileSync(questionPath, "utf8")) as { prompt: string };
      question.prompt = "この[[{漢字|かんじ}を読みます。";
      writeFileSync(questionPath, `${JSON.stringify(question, null, 2)}\n`);

      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      expect(result.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ code: "FURIGANA_TIDAK_VALID" }),
      ]));
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("memakai toleransi 15 persen dari batas tabel panduan", () => {
    expect(stimulusLengthTolerance("n5", "reading_short")).toEqual({ min: 68, max: 92 });
    expect(stimulusLengthTolerance("n4", "reading_short")).toEqual({ min: 85, max: 230 });
    expect(stimulusLengthTolerance("n2", "reading_long")).toBeNull();
    expect(stimulusLengthTolerance("jft", "jft_text_comprehension")).toBeNull();
  });

  it("memperingatkan panjang stimulus fixture di luar toleransi", () => {
    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-panjang-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const stimulusPath = path.join(fixtureRoot, "practice", "n5", "stimulus-bacaan-1.json");
      const stimulus = JSON.parse(readFileSync(stimulusPath, "utf8")) as { text: string };
      stimulus.text = "短い。";
      writeFileSync(stimulusPath, `${JSON.stringify(stimulus, null, 2)}\n`);

      const result = checkContentRoot(fixtureRoot, { publicDir, requireQuota: false });
      expect(result.issues).toEqual([]);
      const warnings = result.warnings.filter((warning) => warning.code === "PANJANG_STIMULUS_DI_LUAR_TOLERANSI");
      expect(warnings.map((warning) => warning.file).sort()).toEqual([
        "practice/n5/bacaan-1.json",
        "practice/n5/bacaan-2.json",
      ]);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("hanya memperingatkan prompt JFT non-Indonesia untuk tipe tanpa perintah di config", () => {
    expect(isLikelyIndonesianJftPrompt("Pilih arti 「{早|はや}い」.")).toBe(true);
    expect(isLikelyIndonesianJftPrompt("Ａ「こんにちは」 Apa respons yang tepat?")).toBe(true);
    expect(isLikelyIndonesianJftPrompt("「{早|はや}い」の{反対|はんたい}の{意味|いみ}はどれですか。")).toBe(false);

    const result = checkContentRoot(validRoot, { publicDir, requireQuota: false });
    expect(result.issues).toEqual([]);
    const warnings = result.warnings.filter(
      (warning) => warning.code === "PROMPT_JFT_BUKAN_INDONESIA",
    );
    expect(warnings.map((warning) => warning.file)).toEqual([
      "practice/jft/audio.json",
    ]);

    const fixtureRoot = mkdtempSync(path.join(tmpdir(), "nihongoin-prompt-jft-"));
    try {
      cpSync(validRoot, fixtureRoot, { recursive: true });
      const questionPath = path.join(fixtureRoot, "practice", "jft", "audio.json");
      const question = JSON.parse(readFileSync(questionPath, "utf8")) as { prompt: string };
      question.prompt = "Apa yang disampaikan dalam pengumuman?";
      writeFileSync(questionPath, `${JSON.stringify(question, null, 2)}\n`);

      const indonesianResult = checkContentRoot(fixtureRoot, {
        publicDir,
        requireQuota: false,
      });
      expect(indonesianResult.issues).toEqual([]);
      expect(
        indonesianResult.warnings.some(
          (warning) => warning.code === "PROMPT_JFT_BUKAN_INDONESIA",
        ),
      ).toBe(false);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("punya fixture rusak untuk tiap aturan", () => {
    const dirs = readdirSync(invalidRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(dirs).toEqual(Object.keys(expectedRules).sort());

    for (const dir of dirs) {
      const caseDir = path.join(invalidRoot, dir);
      const meta = JSON.parse(
        readFileSync(path.join(caseDir, "case.json"), "utf8"),
      ) as CaseMeta;
      expect(meta.rule).toBe(expectedRules[dir]);

      if (meta.validWithoutQuota) {
        const withoutQuota = checkContentRoot(caseDir, {
          publicDir,
          requireQuota: false,
        });
        expect(withoutQuota.issues, dir).toEqual([]);
        const withQuota = checkContentRoot(caseDir, {
          publicDir,
          requireQuota: true,
        });
        expect(
          withQuota.issues.map((issue) => issue.code),
          dir,
        ).toContain(meta.rule);
      } else {
        const result = checkContentRoot(caseDir, {
          publicDir,
          requireQuota: false,
        });
        expect(result.issues.length, dir).toBeGreaterThan(0);
        expect(
          result.issues.map((issue) => issue.code),
          dir,
        ).toContain(meta.rule);
      }
    }
  });

  it("menjalankan suite fixture tanpa masalah", () => {
    const result = runFixtureSuite(fixturesDir, publicDir);
    expect(result.issues).toEqual([]);
    expect(result.validCases).toBe(1);
    expect(result.invalidCases).toBe(Object.keys(expectedRules).length);
  });

  it("hanya memeriksa kuota kalau diminta", () => {
    const withoutQuota = checkContentRoot(validRoot, {
      publicDir,
      requireQuota: false,
    });
    expect(withoutQuota.issues).toEqual([]);

    const withQuota = checkContentRoot(validRoot, {
      publicDir,
      requireQuota: true,
    });
    expect(withQuota.issues.some((issue) => issue.code === "KUOTA_KURANG")).toBe(
      true,
    );
  });

  it("kuota lengkap lolos dan kuota kurang gagal", () => {
    const full: Array<{ exam: (typeof EXAM_IDS)[number]; type: QuestionType }> =
      [];
    for (const exam of EXAM_IDS) {
      for (const [type, count] of Object.entries(practiceQuotas[exam]) as Array<
        [QuestionType, number]
      >) {
        for (let index = 0; index < count; index += 1) {
          full.push({ exam, type });
        }
      }
    }
    expect(checkPracticeQuotas(full)).toEqual([]);

    const missingOne = full.slice(0, -1);
    const issues = checkPracticeQuotas(missingOne);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((issue) => issue.code === "KUOTA_KURANG")).toBe(true);
  });
});
