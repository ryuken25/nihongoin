import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { questionSchema, type Question } from "../src/content/schema";
import { mockContent } from "../tests/fixtures/mock-content";
import { mockSecretMarkers, scanMockSecretMarkers } from "./mock-secret-scan";

function filesBelow(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const file = path.join(directory, entry);
    return statSync(file).isDirectory() ? filesBelow(file) : [file];
  });
}

function readPrivateQuestions(): Question[] {
  const questions: Question[] = [];
  for (const exam of ["n5", "jft"] as const) {
    const file = path.join(process.cwd(), "content", "mock", exam, "questions.json");
    if (!existsSync(file)) {
      console.log(`SKIP: ${path.relative(process.cwd(), file)} tidak ada; penanda privat ${exam} tidak diperiksa.`);
      continue;
    }
    const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
    for (const item of raw as unknown[]) questions.push(questionSchema.parse(item));
  }
  return questions;
}

const fixtureQuestions = (["n5", "jft"] as const).flatMap((exam) => mockContent(exam).questions);
const privateQuestions = readPrivateQuestions();
const questions = [...fixtureQuestions, ...privateQuestions];

const staticDir = path.join(process.cwd(), ".next", "static");
let clientFiles: string[] = [];
try {
  clientFiles = filesBelow(staticDir).filter((file) => /\.(?:js|css|json|html)$/i.test(file));
} catch {
  console.error("Build .next/static tidak ditemukan. Jalankan npm run build lebih dahulu.");
  process.exit(1);
}
if (clientFiles.length === 0) {
  console.error("Tidak ada bundle client yang bisa diperiksa.");
  process.exit(1);
}

const leaks: string[] = [];
for (const file of clientFiles) {
  const found = scanMockSecretMarkers(readFileSync(file, "utf8"), questions);
  if (found.length) leaks.push(`${path.relative(process.cwd(), file)}: ${[...new Set(found)].join(", ")}`);
}

// Mutasi sengaja membuktikan setiap jenis penanda membuat pemindai gagal.
const allMarkers = mockSecretMarkers(fixtureQuestions);
const markerGroups: Array<[string, string]> = [
  ["kunci", allMarkers.keys[0]!],
  ["pembahasan", allMarkers.explanations[0]!],
  ["transkrip", allMarkers.transcripts[0]!],
  ["urutan benar", allMarkers.orders[0]!],
];
for (const [kind, marker] of markerGroups) {
  if (scanMockSecretMarkers(`kebocoran sengaja ${marker}`, fixtureQuestions).length === 0) {
    leaks.push(`Mutasi ${kind} tidak terdeteksi`);
  }
}

if (leaks.length) {
  console.error(leaks.join("\n"));
  process.exit(1);
}
console.log(`Bundle client bersih dari penanda fixture${privateQuestions.length > 0 ? " dan konten simulasi privat" : ""} (${clientFiles.length} file); 4 mutasi bocor terdeteksi.`);
