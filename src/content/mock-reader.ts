import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";

export interface MockContentData {
  questions: Question[];
  stimuli: Stimulus[];
}

export async function readMockContent(exam: ExamId, rootDir = process.cwd()): Promise<MockContentData> {
  const dir = path.join(rootDir, "content", "mock", exam);
  let files: string[];
  try {
    files = (await readdir(dir))
      .filter((file) => file.endsWith(".json"))
      .sort();
  } catch {
    return { questions: [], stimuli: [] };
  }

  const questions: Question[] = [];
  const stimuli: Stimulus[] = [];
  for (const file of files) {
    const raw: unknown = JSON.parse(
      await readFile(path.join(dir, file), "utf8"),
    );
    const items = Array.isArray(raw) ? raw : [raw];
    for (const item of items) {
      if (
        typeof item === "object" &&
        item !== null &&
        "kind" in item &&
        (item as { kind?: unknown }).kind === "stimulus"
      ) {
        const stimulus = stimulusSchema.parse(item);
        if (process.env.NODE_ENV !== "production" || stimulus.status !== "draft") {
          stimuli.push(stimulus);
        }
        continue;
      }
      const question = questionSchema.parse(item);
      if (process.env.NODE_ENV !== "production" || question.status !== "draft") {
        questions.push(question);
      }
    }
  }
  const stimulusIds = new Set(stimuli.map((stimulus) => stimulus.id));
  return {
    questions: questions.filter((question) => !question.stimulusId || stimulusIds.has(question.stimulusId)),
    stimuli,
  };
}
