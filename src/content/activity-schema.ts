import { z } from "zod";

import { EXAM_IDS } from "@/config/exams";
import { japaneseTextSchema } from "@/content/schema";

const activityIdSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, {
    message: "Id hanya boleh huruf kecil, angka, minus, dan garis bawah",
  });

export const activityWordSchema = z.strictObject({
  id: activityIdSchema,
  word: japaneseTextSchema,
  meaning: z.string().trim().min(1),
});

export const listenOrderEntrySchema = z.strictObject({
  questionId: activityIdSchema,
  chunks: z.array(japaneseTextSchema).min(3).max(7),
});

export const activityFileSchema = z
  .strictObject({
    exam: z.enum(EXAM_IDS),
    words: z.array(activityWordSchema),
    listenOrder: z.array(listenOrderEntrySchema),
  })
  .superRefine((file, ctx) => {
    const ids = new Set<string>();
    const meanings = new Set<string>();
    file.words.forEach((word, index) => {
      if (ids.has(word.id)) {
        ctx.addIssue({
          code: "custom",
          message: "Id kata tidak boleh ganda",
          path: ["words", index, "id"],
        });
      }
      ids.add(word.id);
      const normalizedMeaning = word.meaning.trim().toLocaleLowerCase("id-ID");
      if (meanings.has(normalizedMeaning)) {
        ctx.addIssue({
          code: "custom",
          message: "Arti kata tidak boleh ganda dalam satu ujian",
          path: ["words", index, "meaning"],
        });
      }
      meanings.add(normalizedMeaning);
    });
  });

export type ActivityWord = z.infer<typeof activityWordSchema>;
export type ListenOrderEntry = z.infer<typeof listenOrderEntrySchema>;
export type ActivityFile = z.infer<typeof activityFileSchema>;
