import { readdirSync, readFileSync } from "node:fs";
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
  runFixtureSuite,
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
  "penutur-tidak-dikenal": "PENUTUR_TIDAK_DIKENAL",
    "pemeran-tidak-diizinkan": "PEMERAN_TIDAK_DIIZINKAN",
    "susun-kalimat-tidak-valid": "SUSUN_KALIMAT_TIDAK_VALID",
};

describe("pemeriksa konten", () => {
  it("menerima fixture benar", () => {
    const result = checkContentRoot(validRoot, {
      publicDir,
      requireQuota: false,
    });
    expect(result.issues).toEqual([]);
    expect(result.counts).toEqual({
      practice: 9,
      mock: 3,
      stimuli: 1,
    });
  });

  it("menerima soal draft latihan dan simulasi pada konten asli", () => {
    const result = checkContentRoot(contentRoot, {
      publicDir,
      requireQuota: false,
    });
    expect(result.issues).toEqual([]);
    expect(result.counts.practice).toBe(20);
    expect(result.counts.mock).toBe(24);
    expect(result.counts.stimuli).toBe(8);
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
