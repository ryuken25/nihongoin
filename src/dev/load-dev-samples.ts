import { readFileSync } from "node:fs";
import path from "node:path";

import {
  questionSchema,
  stimulusSchema,
  type Question,
  type Stimulus,
} from "@/content/schema";

export interface DevSamples {
  text: Question;
  sharedStimulus: Stimulus;
  sharedQuestions: Question[];
  sentenceOrdering: Question;
  image: Question;
  audio: Question;
}

export function loadDevSamples(): DevSamples {
  const baseDir = path.join(
    process.cwd(),
    "content",
    "fixtures",
    "valid",
    "practice",
    "n5",
  );

  const readJson = (name: string): unknown =>
    JSON.parse(readFileSync(path.join(baseDir, name), "utf8"));

  const readQuestion = (name: string): Question =>
    questionSchema.parse(readJson(name));

  return {
    text: readQuestion("text.json"),
    sharedStimulus: stimulusSchema.parse(readJson("stimulus-bacaan-1.json")),
    sharedQuestions: [
      readQuestion("bacaan-1.json"),
      readQuestion("bacaan-2.json"),
    ],
    sentenceOrdering: readQuestion("susun-kalimat.json"),
    image: readQuestion("gambar.json"),
    audio: readQuestion("audio.json"),
  };
}
