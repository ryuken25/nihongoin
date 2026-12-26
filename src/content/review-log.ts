import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const reviewLogEntrySchema = z.strictObject({
  id: z.string().trim().min(1),
  version: z.number().int().min(1),
  writer: z.string().trim().min(1),
  checker: z.string().trim().min(1),
  checkedAt: z.iso.datetime(),
  kind: z.enum(["question", "stimulus"]),
  method: z.string().trim().min(1),
  note: z.string().trim().min(1).optional(),
});

export type ReviewLogEntry = z.infer<typeof reviewLogEntrySchema>;

const reviewLogSchema = z.array(reviewLogEntrySchema);

export function readReviewLog(file: string): ReviewLogEntry[] {
  if (!existsSync(file)) return [];
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  return reviewLogSchema.parse(parsed);
}

export function appendReviewLog(file: string, entries: ReviewLogEntry[]): ReviewLogEntry[] {
  const current = readReviewLog(file);
  const next = [...current, ...entries];
  mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  renameSync(temporary, file);
  return next;
}
