import "server-only";

import { randomUUID } from "node:crypto";

import type { DbClient } from "@/server/db/types";
import type { UserRecord } from "@/server/auth/accounts";
import { deriveProgress, type ProgressSyncInput } from "@/lib/progress";
import type { ExamId } from "@/config/exams";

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

export async function readProgress(database: DbClient, userId: string): Promise<ProgressSyncInput> {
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
  const saved = await database.query<{ question_id: string }>(
    "SELECT question_id FROM saved_questions WHERE user_id = $1 ORDER BY question_id",
    [userId],
  );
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
    savedQuestions: saved.map((row) => row.question_id),
  };
}

export async function mergeProgress(
  database: DbClient,
  userId: string,
  input: ProgressSyncInput,
): Promise<ProgressSyncInput> {
  return database.transaction(async (transaction) => {
    for (const attempt of input.attempts) {
      await transaction.query(
        `INSERT INTO practice_attempts
         (user_id, id, session_id, question_id, choice_index, correct, answered_at, local_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id, id) DO NOTHING`,
        [userId, attempt.id, attempt.sessionId, attempt.questionId, attempt.choiceIndex, attempt.correct, attempt.answeredAt, attempt.localDate],
      );
    }
    for (const session of input.completedSessions) {
      await transaction.query(
        `INSERT INTO practice_sessions
         (user_id, id, exam, total, correct, completed_at, first_practice)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id, id) DO NOTHING`,
        [userId, session.id, session.exam, session.total, session.correct, session.completedAt, session.firstPractice],
      );
    }
    for (const questionId of new Set(input.savedQuestions)) {
      await transaction.query(
        `INSERT INTO saved_questions (user_id, question_id) VALUES ($1, $2)
         ON CONFLICT (user_id, question_id) DO NOTHING`,
        [userId, questionId],
      );
    }
    return readProgress(transaction, userId);
  });
}

export async function accountExport(database: DbClient, user: UserRecord) {
  const progress = await readProgress(database, user.id);
  const reports = await database.query<{ id: string; question_id: string; created_at: string | Date }>(
    "SELECT id, question_id, created_at FROM question_reports WHERE user_id = $1 ORDER BY created_at",
    [user.id],
  );
  return {
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    account: user,
    progress: { ...progress, derived: deriveProgress(progress.attempts) },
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
  ipHash: string;
}): Promise<void> {
  await options.database.query(
    `INSERT INTO question_reports (id, user_id, question_id, created_at, ip_hash)
     VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), options.userId, options.questionId, options.createdAt, options.ipHash],
  );
}
