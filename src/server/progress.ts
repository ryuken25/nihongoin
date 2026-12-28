import "server-only";

import { randomUUID } from "node:crypto";

import type { DbClient } from "@/server/db/types";
import type { UserRecord } from "@/server/auth/accounts";
import type { ExamId } from "@/config/exams";
import { accountMockExport } from "@/server/mock/history";
import type { SavedQuestionChange } from "@/lib/guest";
import {
  deriveProgress,
  type ProgressAcknowledgement,
  type ProgressSnapshot,
  type ProgressSyncInput,
} from "@/lib/progress";

interface AttemptRow {
  id: string;
  session_id: string;
  question_id: string;
  choice_index: number;
  correct: boolean;
  answered_at: string | Date;
  local_date: string | Date;
}

interface SessionRow {
  id: string;
  exam: ExamId;
  total: number;
  correct: number;
  completed_at: string | Date;
  first_practice: boolean;
}

interface StampRow {
  lesson_id: string;
  stamp_id: string;
  earned_at: string | Date;
}

interface SavedRow {
  question_id: string;
  deleted_at: string | Date | null;
  updated_at: string | Date;
  change_id: string;
}

export type ProgressWithAcknowledgement = ProgressSnapshot & {
  acknowledged: ProgressAcknowledgement;
};

export function mergeProgress(
  database: DbClient,
  userId: string,
  input: ProgressSyncInput,
): Promise<ProgressWithAcknowledgement>;
export function mergeProgress(
  database: DbClient,
  userId: string,
  input: ProgressSyncInput,
  options: { includeSnapshot: boolean },
): Promise<ProgressWithAcknowledgement | { acknowledged: ProgressAcknowledgement }>;
export async function mergeProgress(
  database: DbClient,
  userId: string,
  input: ProgressSyncInput,
  options: { includeSnapshot?: boolean } = {},
): Promise<ProgressWithAcknowledgement | { acknowledged: ProgressAcknowledgement }> {
  return database.transaction(async (transaction) => {
    const acknowledged: ProgressAcknowledgement = {
      attemptIds: input.attempts.map((attempt) => attempt.id),
      sessionIds: input.completedSessions.map((session) => session.id),
      savedQuestionChanges: {},
      stampIds: (input.stamps ?? []).map((stamp) => stamp.lessonId),
    };
    if (input.attempts.length > 0) {
      await transaction.query(
        `INSERT INTO practice_attempts
         (user_id, id, session_id, question_id, choice_index, correct, answered_at, local_date)
         SELECT $1, x.id, x."sessionId", x."questionId", x."choiceIndex", x.correct, x."answeredAt", x."localDate"
         FROM jsonb_to_recordset($2::jsonb) AS x(
           id text, "sessionId" text, "questionId" text, "choiceIndex" integer,
           correct boolean, "answeredAt" timestamptz, "localDate" date
         )
         ON CONFLICT (user_id, id) DO NOTHING`,
        [userId, transaction.jsonb(input.attempts)],
      );
    }
    if (input.completedSessions.length > 0) {
      await transaction.query(
        `INSERT INTO practice_sessions
         (user_id, id, exam, total, correct, completed_at, first_practice)
         SELECT $1, x.id, x.exam, x.total, x.correct, x."completedAt", x."firstPractice"
         FROM jsonb_to_recordset($2::jsonb) AS x(
           id text, exam text, total integer, correct integer,
           "completedAt" timestamptz, "firstPractice" boolean
         )
         ON CONFLICT (user_id, id) DO NOTHING`,
        [userId, transaction.jsonb(input.completedSessions)],
      );
    }

    const now = new Date().toISOString();
    const byQuestion = new Map<string, SavedQuestionChange>();
    for (const change of input.savedQuestionChanges ?? []) {
      const previous = byQuestion.get(change.questionId);
      if (!previous || previous.updatedAt < change.updatedAt || (previous.updatedAt === change.updatedAt && previous.changeId < change.changeId)) {
        byQuestion.set(change.questionId, change);
      }
    }
    for (const questionId of new Set(input.savedQuestions)) {
      if (byQuestion.has(questionId)) continue;
      byQuestion.set(questionId, {
        questionId,
        deleted: false,
        updatedAt: now,
        changeId: `legacy:${questionId}`,
      });
    }
    const savedChanges = [...byQuestion.values()];
    for (const change of savedChanges) {
      acknowledged.savedQuestionChanges[change.questionId] = change.changeId;
    }
    if (savedChanges.length > 0) {
      await transaction.query(
        `INSERT INTO saved_questions (user_id, question_id, deleted_at, updated_at, change_id)
         SELECT $1, x."questionId", CASE WHEN x.deleted THEN x."updatedAt" ELSE NULL END,
           x."updatedAt", x."changeId"
         FROM jsonb_to_recordset($2::jsonb) AS x(
           "questionId" text, deleted boolean, "updatedAt" timestamptz, "changeId" text
         )
         ON CONFLICT (user_id, question_id) DO UPDATE SET
           deleted_at = EXCLUDED.deleted_at,
           updated_at = EXCLUDED.updated_at,
           change_id = EXCLUDED.change_id
         WHERE (saved_questions.updated_at, saved_questions.change_id)
           < (EXCLUDED.updated_at, EXCLUDED.change_id)`,
        [userId, transaction.jsonb(savedChanges)],
      );
    }
    const stamps = [...new Map((input.stamps ?? []).map((stamp) => [stamp.lessonId, stamp])).values()];
    if (stamps.length > 0) {
      await transaction.query(
        `INSERT INTO lesson_stamps (user_id, lesson_id, stamp_id, earned_at)
         SELECT $1, x."lessonId", x.id, x."earnedAt"
         FROM jsonb_to_recordset($2::jsonb) AS x("lessonId" text, id text, "earnedAt" timestamptz)
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET earned_at = LEAST(lesson_stamps.earned_at, EXCLUDED.earned_at)`,
        [userId, transaction.jsonb(stamps)],
      );
    }
    if (options.includeSnapshot === false) return { acknowledged };
    return { ...(await readProgress(transaction, userId)), acknowledged };
  });
}

export async function readProgress(database: DbClient, userId: string): Promise<ProgressSnapshot> {
  const attempts = await database.query<AttemptRow>(
    `SELECT id, session_id, question_id, choice_index, correct, answered_at, local_date
     FROM practice_attempts WHERE user_id = $1 ORDER BY answered_at, id`,
    [userId],
  );
  const sessions = await database.query<SessionRow>(
    `SELECT id, exam, total, correct, completed_at, first_practice
     FROM practice_sessions WHERE user_id = $1 ORDER BY completed_at, id`,
    [userId],
  );
  const saved = await database.query<SavedRow>(
    `SELECT question_id, deleted_at, updated_at, change_id
     FROM saved_questions WHERE user_id = $1 ORDER BY question_id`,
    [userId],
  );
  const stamps = await database.query<StampRow>(
    "SELECT lesson_id, stamp_id, earned_at FROM lesson_stamps WHERE user_id = $1 ORDER BY earned_at, lesson_id",
    [userId],
  );
  const savedQuestionChanges = saved.map((row) => ({
    questionId: row.question_id,
    deleted: row.deleted_at !== null,
    updatedAt: new Date(row.updated_at).toISOString(),
    changeId: row.change_id,
  }));
  return {
    attempts: attempts.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      questionId: row.question_id,
      choiceIndex: row.choice_index,
      correct: row.correct,
      answeredAt: new Date(row.answered_at).toISOString(),
      localDate: new Date(row.local_date).toISOString().slice(0, 10),
    })),
    completedSessions: sessions.map((row) => ({
      id: row.id,
      exam: row.exam,
      total: row.total,
      correct: row.correct,
      completedAt: new Date(row.completed_at).toISOString(),
      firstPractice: row.first_practice,
    })),
    savedQuestions: savedQuestionChanges.filter((change) => !change.deleted).map((change) => change.questionId),
    savedQuestionChanges,
    stamps: stamps.map((row) => ({
      id: row.stamp_id,
      lessonId: row.lesson_id,
      earnedAt: new Date(row.earned_at).toISOString(),
    })),
  };
}

export async function accountExport(database: DbClient, user: UserRecord) {
  const progress = await readProgress(database, user.id);
  const simulations = await accountMockExport(database, user.id);
  const reports = await database.query<{ id: string; question_id: string; created_at: string | Date }>(
    "SELECT id, question_id, created_at FROM question_reports WHERE user_id = $1 ORDER BY created_at",
    [user.id],
  );
  return {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    account: user,
    progress: { ...progress, derived: deriveProgress(progress.attempts) },
    simulations,
    reports: reports.map((report) => ({
      id: report.id,
      questionId: report.question_id,
      createdAt: new Date(report.created_at).toISOString(),
    })),
  };
}

export async function insertQuestionReport(options: {
  database: DbClient;
  userId: string | null;
  questionId: string;
  createdAt: string;
  ipHash: string | null;
}): Promise<void> {
  await options.database.query(
    `INSERT INTO question_reports (id, user_id, question_id, created_at, ip_hash)
     VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), options.userId, options.questionId, options.createdAt, options.ipHash],
  );
}
