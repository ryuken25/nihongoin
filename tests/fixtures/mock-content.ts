import { readFileSync } from "node:fs";
import path from "node:path";

import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import type { ExamId } from "@/config/exams";
import { isExtraMockExam, makeExtraMockContent } from "./mock-extra-content";

function readFixture(exam: "n5" | "jft", filename: string): unknown {
  return JSON.parse(readFileSync(path.join(process.cwd(), "tests", "fixtures", "mock", exam, filename), "utf8"));
}

export function mockContent(exam: ExamId): { questions: Question[]; stimuli: Stimulus[] } {
  if (isExtraMockExam(exam)) return makeExtraMockContent(exam);
  const rawQuestions = readFixture(exam, "questions.json") as unknown[];
  const rawStimuli = readFixture(exam, "stimuli.json") as unknown[];
  return {
    questions: rawQuestions.map((item) => questionSchema.parse(item)),
    stimuli: rawStimuli.map((item) => stimulusSchema.parse(item)),
  };
}
