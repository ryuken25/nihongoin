import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { EXAM_IDS } from "../src/config/exams";

interface Trace {
  files: string[];
}

const root = process.cwd();
const mockFiles = EXAM_IDS.flatMap((exam) => {
  const directory = path.join(root, "content", "mock", exam);
  return existsSync(directory)
    ? readdirSync(directory)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => path.posix.join("content/mock", exam, file))
    : [];
});
const tryoutFiles = EXAM_IDS.flatMap((exam) => [
  ...readdirSync(path.join(root, "content", "practice", exam))
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.posix.join("content/practice", exam, file)),
  path.posix.join("content/suara", `${exam}.json`),
]);
const presentMockFiles: string[] = [];
for (const file of mockFiles) {
  if (existsSync(path.join(root, file))) {
    presentMockFiles.push(file);
  } else {
    console.log(`SKIP: ${file} tidak ada; assertion trace untuk konten itu dilewati.`);
  }
}

const requirements: Array<{ route: string; files: string[] }> = [
  {
    route: ".next/server/app/api/mock/session/route.js.nft.json",
    files: [...presentMockFiles, ...tryoutFiles, "db/migrations/001_initial.sql", "db/migrations/002_security_and_progress.sql"],
  },
  {
    route: ".next/server/app/api/mock/audio/[questionId]/route.js.nft.json",
    files: ["private/media/mock/contoh-audio.wav", ...presentMockFiles, ...tryoutFiles, "db/migrations/002_security_and_progress.sql"],
  },
  {
    route: ".next/server/app/api/auth/email/request/route.js.nft.json",
    files: ["db/migrations/001_initial.sql", "db/migrations/002_security_and_progress.sql"],
  },
  {
    route: ".next/server/app/(app)/ujian/page.js.nft.json",
    files: [...presentMockFiles, ...tryoutFiles],
  },
  {
    route: ".next/server/app/(app)/ujian/simulasi/page.js.nft.json",
    files: [...presentMockFiles, ...tryoutFiles],
  },
];
const missing: string[] = [];
for (const requirement of requirements) {
  const tracePath = path.join(root, requirement.route);
  const trace = JSON.parse(readFileSync(tracePath, "utf8")) as Trace;
  const files = new Set(trace.files.map((file) => path.resolve(path.dirname(tracePath), file)));
  for (const file of requirement.files) {
    const expected = path.join(root, file);
    if (!files.has(expected)) missing.push(`${requirement.route}: ${file}`);
  }
}
if (missing.length > 0) {
  console.error(`File tracing belum lengkap:\n${missing.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Trace route memuat ${presentMockFiles.length} berkas konten simulasi privat yang tersedia, media, dan migrasi yang diperlukan.`);
}
