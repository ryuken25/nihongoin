import { readFileSync } from "node:fs";
import path from "node:path";

interface Trace {
  files: string[];
}

const root = process.cwd();
const requirements: Array<{ route: string; files: string[] }> = [
  {
    route: ".next/server/app/api/mock/session/route.js.nft.json",
    files: ["content/mock/n5/questions.json", "content/mock/jft/questions.json", "db/migrations/001_initial.sql", "db/migrations/002_security_and_progress.sql"],
  },
  {
    route: ".next/server/app/api/mock/audio/[questionId]/route.js.nft.json",
    files: ["private/media/mock/contoh-audio.wav", "content/mock/n5/questions.json", "db/migrations/002_security_and_progress.sql"],
  },
  {
    route: ".next/server/app/api/auth/email/request/route.js.nft.json",
    files: ["db/migrations/001_initial.sql", "db/migrations/002_security_and_progress.sql"],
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
  console.log("File content/mock, private/media, dan db/migrations tercantum pada trace route yang memerlukannya.");
}
