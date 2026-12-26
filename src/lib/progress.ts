import { z } from "zod";

import type {
  ActivityDay,
  GuestState,
  PracticeAttempt,
} from "@/lib/guest";
import { scheduleReview, type ReviewRecord } from "@/lib/review";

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
}).refine((value) => value.correct <= value.total, "Jumlah benar melebihi jumlah soal");

export const progressSyncSchema = z.strictObject({
  attempts: z.array(practiceAttemptSchema).max(5000),
  completedSessions: z.array(completedSessionSchema).max(5000),
  savedQuestions: z.array(id).max(2000),
});

export type ProgressSyncInput = z.infer<typeof progressSyncSchema>;

export interface DerivedProgress {
  reviews: Record<string, ReviewRecord>;
  lastAnsweredAt: Record<string, string>;
  activity: Record<string, ActivityDay>;
}

export function deriveProgress(attempts: PracticeAttempt[]): DerivedProgress {
  const reviews: Record<string, ReviewRecord> = {};
  const lastAnsweredAt: Record<string, string> = {};
  const activity: Record<string, ActivityDay> = {};
  const byQuestion = new Map<string, PracticeAttempt[]>();
  for (const attempt of attempts) {
    const entries = byQuestion.get(attempt.questionId) ?? [];
    entries.push(attempt);
    byQuestion.set(attempt.questionId, entries);
    const previousDate = lastAnsweredAt[attempt.questionId];
    if (!previousDate || attempt.answeredAt > previousDate) {
      lastAnsweredAt[attempt.questionId] = attempt.answeredAt;
    }
    const day = activity[attempt.localDate] ?? { answered: 0, correct: 0, minutes: 0 };
    day.answered += 1;
    day.correct += attempt.correct ? 1 : 0;
    day.minutes += 1;
    activity[attempt.localDate] = day;
  }
  for (const [questionId, entries] of byQuestion) {
    entries.sort((left, right) =>
      left.answeredAt.localeCompare(right.answeredAt) || left.id.localeCompare(right.id));
    let previous: ReviewRecord | undefined;
    for (const attempt of entries) {
      const next = scheduleReview(
        previous,
        attempt.correct,
        new Date(attempt.answeredAt),
        attempt.localDate,
      );
      if (next) {
        reviews[questionId] = next;
        previous = next;
      }
    }
  }
  return { reviews, lastAnsweredAt, activity };
}

function uniqueById<T extends { id: string }>(...collections: T[][]): T[] {
  const values = new Map<string, T>();
  for (const collection of collections) {
    for (const value of collection) {
      if (!values.has(value.id)) values.set(value.id, value);
    }
  }
  return [...values.values()];
}

export function mergeServerProgress(
  current: GuestState,
  incoming: ProgressSyncInput,
): GuestState {
  const practiceAttempts = uniqueById(current.practiceAttempts, incoming.attempts);
  const completedSessions = uniqueById(current.completedSessions, incoming.completedSessions)
    .sort((left, right) => left.completedAt.localeCompare(right.completedAt));
  const derived = deriveProgress(practiceAttempts);
  const activity = { ...current.activity };
  for (const [date, value] of Object.entries(derived.activity)) {
    const existing = activity[date];
    activity[date] = existing ? {
      answered: Math.max(existing.answered, value.answered),
      correct: Math.max(existing.correct, value.correct),
      minutes: Math.max(existing.minutes, value.minutes),
    } : value;
  }
  const lastAnsweredAt = { ...current.lastAnsweredAt };
  for (const [questionId, answeredAt] of Object.entries(derived.lastAnsweredAt)) {
    if (!lastAnsweredAt[questionId] || answeredAt > lastAnsweredAt[questionId]) {
      lastAnsweredAt[questionId] = answeredAt;
    }
  }
  return {
    ...current,
    practiceAttempts,
    completedSessions,
    savedQuestions: [...new Set([...current.savedQuestions, ...incoming.savedQuestions])],
    reviews: { ...current.reviews, ...derived.reviews },
    lastAnsweredAt,
    activity,
  };
}

export function progressPayload(state: GuestState): ProgressSyncInput {
  return {
    attempts: state.practiceAttempts,
    completedSessions: state.completedSessions,
    savedQuestions: state.savedQuestions,
  };
}
