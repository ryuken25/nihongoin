import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import { activityFileSchema, type ActivityFile } from "@/content/activity-schema";

export function activityFilePath(exam: ExamId, rootDir = process.cwd()): string {
  return path.join(rootDir, "content", "aktivitas", `${exam}.json`);
}

export function loadActivityFile(
  exam: ExamId,
  rootDir = process.cwd(),
): ActivityFile | null {
  const filePath = activityFilePath(exam, rootDir);
  if (!existsSync(filePath)) return null;
  const data: unknown = JSON.parse(readFileSync(filePath, "utf8"));
  const parsed = activityFileSchema.parse(data);
  if (parsed.exam !== exam) {
    throw new Error(`File aktivitas ${filePath} memakai exam ${parsed.exam}, seharusnya ${exam}`);
  }
  return parsed;
}
