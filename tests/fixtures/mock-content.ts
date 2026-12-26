import { readFileSync } from "node:fs";
import path from "node:path";

import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";

function readFixture(exam: "n5" | "jft", filename: string): unknown {
  return JSON.parse(readFileSync(path.join(process.cwd(), "tests", "fixtures", "mock", exam, filename), "utf8"));
}

export function mockContent(exam: "n5" | "jft"): { questions: Question[]; stimuli: Stimulus[] } {
  const rawQuestions = readFixture(exam, "questions.json") as unknown[];
  const rawStimuli = readFixture(exam, "stimuli.json") as unknown[];
  return {
    questions: rawQuestions.map((item) => questionSchema.parse(item)),
    stimuli: rawStimuli.map((item) => stimulusSchema.parse(item)),
  };
}
