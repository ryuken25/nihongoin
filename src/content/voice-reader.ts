import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import { voiceFileSchema, type VoiceFile } from "@/content/voice-schema";

export function loadVoiceFile(exam: ExamId, rootDir = process.cwd()): VoiceFile {
  const file = path.join(rootDir, "content", "suara", `${exam}.json`);
  if (!existsSync(file)) return {};
  return voiceFileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
}
