import "server-only";

import type { ExamId } from "@/config/exams";
import type { MockHistoryEntry } from "@/lib/guest";
import { mockHistoryId, type MockSessionRecord } from "@/lib/mock/types";
import type { DbClient } from "@/server/db/types";
import {
  loadOwnedSession,
  MockRuleError,
  toPublicMockSession,
  type MockContent,
} from "@/server/mock/service";
import { PostgresMockSessionStore } from "@/server/mock/store";
import { readMockContent } from "@/content/mock-reader";

interface AccountSession {
  session: MockSessionRecord;
  content: MockContent;
}

async function readAccountSessions(
  database: DbClient,
  userId: string,
  now: number,
): Promise<AccountSession[]> {
  const store = new PostgresMockSessionStore(database);
  const records = await store.listForUser(userId);
  const content = new Map<ExamId, MockContent>();
  const result: AccountSession[] = [];
  for (const record of records) {
    let examContent = content.get(record.exam);
    if (!examContent) {
      examContent = await readMockContent(record.exam);
      content.set(record.exam, examContent);
    }
    // Menyelesaikan sesi kedaluwarsa memakai aturan settle yang sama dengan GET.
    try {
      const session = await loadOwnedSession(
        store,
        examContent,
        record.ownerId,
        record.id,
        now,
        userId,
      );
      // Soal lama bisa sudah diganti. Sesi itu dilewati, riwayat lainnya tetap tampil.
      toPublicMockSession(session, examContent, now);
      result.push({ session, content: examContent });
    } catch (error) {
      if (!(error instanceof MockRuleError) || error.code !== "CONTENT_UNAVAILABLE") throw error;
    }
  }
  return result;
}

function historyEntry({ session, content }: AccountSession): MockHistoryEntry | null {
  if (session.status !== "submitted" || session.submittedAt === null) return null;
  const result = toPublicMockSession(session, content, session.submittedAt).result;
  if (!result) return null;
  return {
    id: mockHistoryId(session.exam, session.startedAt),
    exam: session.exam,
    total: result.total,
    correct: result.correct,
    completedAt: new Date(result.submittedAt).toISOString(),
    percentage: result.percentage,
    focusAreas: result.focusAreas,
    sectionPercentages: result.scoringSections.map(({ id, label, percentage }) => ({
      id,
      label,
      percentage,
    })),
  };
}

export async function accountMockHistory(
  database: DbClient,
  userId: string,
  now = Date.now(),
): Promise<MockHistoryEntry[]> {
  const sessions = await readAccountSessions(database, userId, now);
  return sessions
    .map(historyEntry)
    .filter((entry): entry is MockHistoryEntry => entry !== null)
    .sort((left, right) => left.completedAt.localeCompare(right.completedAt));
}

export async function accountMockExport(
  database: DbClient,
  userId: string,
  now = Date.now(),
) {
  const sessions = await readAccountSessions(database, userId, now);
  return sessions.map(({ session, content }) => {
    const publicResult = toPublicMockSession(session, content, now).result;
    return {
      exam: session.exam,
      status: session.status,
      startedAt: new Date(session.startedAt).toISOString(),
      submittedAt: session.submittedAt === null ? null : new Date(session.submittedAt).toISOString(),
      sections: session.sections.map((section) => ({
        id: section.id,
        startedAt: section.startedAt === null ? null : new Date(section.startedAt).toISOString(),
        deadlineAt: section.deadlineAt === null ? null : new Date(section.deadlineAt).toISOString(),
      })),
      answers: session.questionIds.map((questionId) => {
        const answer = session.answers[questionId];
        return {
          questionId,
          choiceIndex: answer?.choiceIndex ?? null,
          answeredAt: answer ? new Date(answer.answeredAt).toISOString() : null,
        };
      }),
      result: publicResult ? {
        correct: publicResult.correct,
        total: publicResult.total,
        percentage: publicResult.percentage,
        scoringSections: publicResult.scoringSections,
        timedSections: publicResult.timedSections,
        focusAreas: publicResult.focusAreas,
        submittedAt: new Date(publicResult.submittedAt).toISOString(),
        automatic: publicResult.automatic,
      } : null,
    };
  });
}
