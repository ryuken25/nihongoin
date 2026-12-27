import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { makeExtraMockContent, type ExtraMockExam } from "../fixtures/mock-extra-content";

export default function prepareAllMockFixtures(): void {
  const source = path.join(process.cwd(), "tests", "fixtures", "mock");
  const targetRoot = path.join(process.cwd(), "test-results", "mock-all");
  rmSync(targetRoot, { recursive: true, force: true });
  mkdirSync(targetRoot, { recursive: true });
  for (const exam of ["n5", "jft"] as const) {
    cpSync(path.join(source, exam), path.join(targetRoot, exam), { recursive: true });
  }
  for (const exam of ["n4", "n3", "n2", "n1"] as ExtraMockExam[]) {
    const directory = path.join(targetRoot, exam);
    mkdirSync(directory, { recursive: true });
    const content = makeExtraMockContent(exam);
    writeFileSync(path.join(directory, "questions.json"), `${JSON.stringify(content.questions, null, 2)}\n`);
    writeFileSync(path.join(directory, "stimuli.json"), "[]\n");
  }
}
