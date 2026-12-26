import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import { questionSchema, type Question } from "@/content/schema";

export async function readMockQuestions(exam: ExamId): Promise<Question[]> {
  const dir = path.join(process.cwd(), "content", "mock", exam);
  let files: string[];
  try {
    files = (await readdir(dir))
      .filter((file) => file.endsWith(".json"))
      .sort();
  } catch {
    return [];
  }

  const questions: Question[] = [];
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
        continue;
      }
      questions.push(questionSchema.parse(item));
    }
  }
  return questions;
}
