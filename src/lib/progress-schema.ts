import { z } from "zod";

// Dipisah dari progress.ts supaya pustaka pemeriksa data tidak ikut diunduh browser.
const id = z.string().min(1).max(200);
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Tanggal lokal tidak valid");

export const practiceAttemptSchema = z.strictObject({
  id,
  sessionId: id,
  questionId: id,
  choiceIndex: z.number().int().min(0).max(20),
  correct: z.boolean(),
  answeredAt: z.iso.datetime({ offset: true }),
  localDate,
});

export const completedSessionSchema = z.strictObject({
  id,
  exam: z.enum(["n5", "n4", "n3", "n2", "n1", "jft"]),
  total: z.number().int().min(1).max(1000),
  correct: z.number().int().min(0).max(1000),
  completedAt: z.iso.datetime({ offset: true }),
  firstPractice: z.boolean(),
  // Versi app lama yang masih tersimpan di HP mengirim rincian ini. Diterima, tetapi tidak disimpan.
  retry: z.unknown().optional(),
}).refine((value) => value.correct <= value.total, "Jumlah benar melebihi jumlah soal")
  .transform(({ id, exam, total, correct, completedAt, firstPractice }) => ({ id, exam, total, correct, completedAt, firstPractice }));

export const savedQuestionChangeSchema = z.strictObject({
  questionId: id,
  deleted: z.boolean(),
  updatedAt: z.iso.datetime({ offset: true }),
  changeId: id,
});

export const progressSyncSchema = z.strictObject({
  attempts: z.array(practiceAttemptSchema).max(500),
  completedSessions: z.array(completedSessionSchema).max(500),
  savedQuestions: z.array(id).max(500),
  savedQuestionChanges: z.array(savedQuestionChangeSchema).max(500).optional(),
  stamps: z.array(z.strictObject({
    id,
    lessonId: id,
    earnedAt: z.iso.datetime({ offset: true }),
  })).max(500).optional(),
});

export const progressRequestSchema = progressSyncSchema.extend({
  includeSnapshot: z.boolean().optional(),
  /** Akun yang sedang dibuka di tab pengirim. */
  expectedUserId: z.string().max(200).optional(),
});
