import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { activityFileSchema } from "@/content/activity-schema";
import { loadActivityFile } from "@/content/activity-reader";
import { checkContentRoot } from "@/content/checker";

const projectRoot = process.cwd();
const publicDir = path.join(projectRoot, "public");
const validRoot = path.join(projectRoot, "content", "fixtures", "valid");
const fixturePath = path.join(projectRoot, "tests", "fixtures", "aktivitas", "n5.json");
const validActivity = JSON.parse(readFileSync(fixturePath, "utf8")) as {
  exam: string;
  words: Array<{ id: string; word: string; meaning: string }>;
  listenOrder: Array<{ questionId: string; chunks: string[] }>;
};

function makeTempRoot(withActivity = true): string {
  const root = mkdtempSync(path.join(tmpdir(), "nihongoin-aktivitas-"));
  cpSync(validRoot, root, { recursive: true });
  if (withActivity) {
    mkdirSync(path.join(root, "aktivitas"), { recursive: true });
    writeFileSync(
      path.join(root, "aktivitas", "n5.json"),
      `${JSON.stringify(validActivity, null, 2)}\n`,
    );
  }
  return root;
}

function writeActivity(root: string, value: unknown, file = "n5.json"): void {
  const directory = path.join(root, "aktivitas");
  mkdirSync(directory, { recursive: true });
  writeFileSync(path.join(directory, file), `${JSON.stringify(value, null, 2)}\n`);
}

function issuesFor(root: string) {
  return checkContentRoot(root, { publicDir, requireQuota: false }).issues;
}

describe("skema dan pemeriksaan aktivitas", () => {
  it("menerima fixture aktivitas yang cocok dengan soal mendengar", () => {
    const parsed = activityFileSchema.parse(validActivity);
    expect(parsed.words).toHaveLength(5);
    expect(parsed.listenOrder[0]?.chunks).toHaveLength(4);
    const root = makeTempRoot();
    try {
      expect(issuesFor(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("membaca file aktivitas dan mengembalikan null kalau belum ada", () => {
    const root = makeTempRoot(false);
    try {
      expect(loadActivityFile("n5", root)).toBeNull();
      mkdirSync(path.join(root, "content", "aktivitas"), { recursive: true });
      writeFileSync(path.join(root, "content", "aktivitas", "n5.json"), JSON.stringify(validActivity));
      expect(loadActivityFile("n5", root)?.exam).toBe("n5");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("menolak id ganda dan arti ganda dalam satu ujian", () => {
    const duplicateId = structuredClone(validActivity);
    duplicateId.words[1]!.id = duplicateId.words[0]!.id;
    expect(activityFileSchema.safeParse(duplicateId).success).toBe(false);
    const root = makeTempRoot(false);
    try {
      writeActivity(root, duplicateId);
      expect(issuesFor(root).map((issue) => issue.code)).toContain("AKTIVITAS_ID_GANDA");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }

    const duplicateMeaning = structuredClone(validActivity);
    duplicateMeaning.words[1]!.meaning = "Persiapan";
    expect(activityFileSchema.safeParse(duplicateMeaning).success).toBe(false);
    const root2 = makeTempRoot(false);
    try {
      writeActivity(root2, duplicateMeaning);
      expect(issuesFor(root2).map((issue) => issue.code)).toContain("AKTIVITAS_ARTI_GANDA");
    } finally {
      rmSync(root2, { recursive: true, force: true });
    }
  });

  it("mewajibkan 3 sampai 7 potongan dan gabungan yang sama persis", () => {
    const tooFew = structuredClone(validActivity);
    tooFew.listenOrder[0]!.chunks = ["{明日|あした}、", "{一緒|いっしょ}に"];
    expect(activityFileSchema.safeParse(tooFew).success).toBe(false);
    const tooMany = structuredClone(validActivity);
    tooMany.listenOrder[0]!.chunks = ["a", "b", "c", "d", "e", "f", "g", "h"];
    expect(activityFileSchema.safeParse(tooMany).success).toBe(false);

    const mismatch = structuredClone(validActivity);
    mismatch.listenOrder[0]!.chunks = ["{明日|あした}、", "{一緒|いっしょ}に", "{図書館|としょかん}へ", "行きます。"];
    const root = makeTempRoot(false);
    try {
      writeActivity(root, mismatch);
      expect(issuesFor(root).map((issue) => issue.code)).toContain("AKTIVITAS_POTONGAN_TIDAK_SAMA");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("memeriksa soal mendengar, jumlah segmen audio, dan ujian file", () => {
    const missingQuestion = structuredClone(validActivity);
    missingQuestion.listenOrder[0]!.questionId = "n5-tidak-ada";
    const rootMissing = makeTempRoot(false);
    try {
      writeActivity(rootMissing, missingQuestion);
      expect(issuesFor(rootMissing).map((issue) => issue.code)).toContain("AKTIVITAS_SOAL_TIDAK_ADA");
    } finally {
      rmSync(rootMissing, { recursive: true, force: true });
    }

    const nonListening = structuredClone(validActivity);
    nonListening.listenOrder[0]!.questionId = "n5-susun-001";
    nonListening.listenOrder[0]!.chunks = ["兄が", "作った", "料理を", "食べました"];
    const rootNonListening = makeTempRoot(false);
    try {
      writeActivity(rootNonListening, nonListening);
      expect(issuesFor(rootNonListening).map((issue) => issue.code)).toContain("AKTIVITAS_SOAL_BUKAN_MENDENGAR");
    } finally {
      rmSync(rootNonListening, { recursive: true, force: true });
    }

    const withoutQuestion = structuredClone(validActivity);
    delete (withoutQuestion as Partial<typeof validActivity>).listenOrder;
    const rootSchema = makeTempRoot(false);
    try {
      writeActivity(rootSchema, withoutQuestion);
      expect(issuesFor(rootSchema).map((issue) => issue.code)).toContain("SKEMA_SALAH");
    } finally {
      rmSync(rootSchema, { recursive: true, force: true });
    }

    const rootMulti = makeTempRoot();
    try {
      const audioPath = path.join(rootMulti, "practice", "n5", "audio.json");
      const audio = JSON.parse(readFileSync(audioPath, "utf8")) as {
        audioSegments: Array<Record<string, unknown>>;
      };
      audio.audioSegments.push({ ...audio.audioSegments[0] });
      writeFileSync(audioPath, `${JSON.stringify(audio, null, 2)}\n`);
      expect(issuesFor(rootMulti).map((issue) => issue.code)).toContain("AKTIVITAS_AUDIO_TIDAK_TUNGGAL");
    } finally {
      rmSync(rootMulti, { recursive: true, force: true });
    }

    const wrongExam = structuredClone(validActivity);
    wrongExam.exam = "n4";
    const rootExam = makeTempRoot(false);
    try {
      writeActivity(rootExam, wrongExam);
      expect(issuesFor(rootExam).map((issue) => issue.code)).toContain("EXAM_TIDAK_SESUAI");
    } finally {
      rmSync(rootExam, { recursive: true, force: true });
    }
  });
});
