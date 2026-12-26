import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { QUESTION_TYPE_META } from "@/config/exams";
import { questionSchema, type Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";

export interface AudioNaskahRow {
  questionId: string;
  segment: number;
  speaker: string;
  script: string;
  reading: string;
}

export function audioNaskahRows(contentRoot: string): AudioNaskahRow[] {
  const questions: Question[] = [];
  for (const collection of ["practice", "mock"]) {
    for (const exam of ["n5", "jft"] as const) {
      const directory = path.join(contentRoot, collection, exam);
      if (!existsSync(directory)) continue;
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
        const raw: unknown = JSON.parse(readFileSync(path.join(directory, entry.name), "utf8"));
        for (const item of Array.isArray(raw) ? raw : [raw]) {
          if (typeof item === "object" && item !== null && "kind" in item && item.kind === "stimulus") continue;
          const question = questionSchema.parse(item);
          if (QUESTION_TYPE_META[question.type].listening) questions.push(question);
        }
      }
    }
  }
  return questions
    .sort((left, right) => left.id.localeCompare(right.id))
    .flatMap((question) => question.audioSegments.map((segment, index) => ({
      questionId: question.id,
      segment: index + 1,
      speaker: segment.speaker,
      script: stripFurigana(segment.script),
      reading: segment.reading,
    })));
}

export function writeAudioNaskah(contentRoot: string, outputFile: string): AudioNaskahRow[] {
  const rows = audioNaskahRows(contentRoot);
  mkdirSync(path.dirname(outputFile), { recursive: true });
  writeFileSync(outputFile, `${JSON.stringify(rows, null, 2)}\n`, "utf8");
  return rows;
}
