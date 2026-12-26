import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import {
  questionSchema,
  stimulusSchema,
  type Question,
  type Stimulus,
} from "@/content/schema";

export interface PracticeContent {
  questions: Question[];
  stimuli: Stimulus[];
}

export function loadPracticeContent(exam: ExamId, rootDir = process.cwd()): PracticeContent {
  const directory = path.join(rootDir, "content", "practice", exam);
  let files: string[] = [];
  try {
    files = readdirSync(directory)
      .filter((file) => file.endsWith(".json"))
      .sort();
  } catch {
    return { questions: [], stimuli: [] };
  }

  const questions: Question[] = [];
  const stimuli: Stimulus[] = [];
  for (const file of files) {
    const parsed: unknown = JSON.parse(
      readFileSync(path.join(directory, file), "utf8"),
    );
    for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
      if (
        typeof item === "object" &&
        item !== null &&
        "kind" in item &&
        item.kind === "stimulus"
      ) {
        const stimulus = stimulusSchema.parse(item);
        if (process.env.NODE_ENV !== "production" || stimulus.status !== "draft") {
          stimuli.push(stimulus);
        }
      } else {
        const question = questionSchema.parse(item);
        if (process.env.NODE_ENV !== "production" || question.status !== "draft") {
          questions.push(question);
        }
      }
    }
  }

  const stimulusIds = new Set(stimuli.map((stimulus) => stimulus.id));
  return {
    questions: questions.filter(
      (question) => !question.stimulusId || stimulusIds.has(question.stimulusId),
    ),
    stimuli,
  };
}
