import type {
  ActivityDay,
  CompletedSession,
  EarnedStamp,
  GuestState,
  PracticeAttempt,
  SavedQuestionChange,
  SyncAcknowledged,
} from "@/lib/guest";
import { createDefaultGuestState } from "@/lib/guest";
import { scheduleReview, type ReviewRecord } from "@/lib/review";

export interface ProgressSyncInput {
  attempts: PracticeAttempt[];
  completedSessions: CompletedSession[];
  savedQuestions: string[];
  savedQuestionChanges?: SavedQuestionChange[];
  stamps?: EarnedStamp[];
}

export interface ProgressSnapshot extends ProgressSyncInput {
  savedQuestionChanges: SavedQuestionChange[];
  stamps: EarnedStamp[];
}

export type ProgressAcknowledgement = SyncAcknowledged;

export interface SyncServerResult {
  acknowledged: ProgressAcknowledgement;
  progress?: ProgressSnapshot;
}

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
    const day = activity[attempt.localDate] ?? { answered: 0, correct: 0 };
    day.answered += 1;
    day.correct += attempt.correct ? 1 : 0;
    activity[attempt.localDate] = day;
  }
  for (const [questionId, entries] of byQuestion) {
    entries.sort((left, right) =>
      left.answeredAt.localeCompare(right.answeredAt) || left.id.localeCompare(right.id));
    let previous: ReviewRecord | undefined;
    for (const attempt of entries) {
      const next = scheduleReview(previous, attempt.correct, new Date(attempt.answeredAt), attempt.localDate);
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
    for (const value of collection) if (!values.has(value.id)) values.set(value.id, value);
  }
  return [...values.values()];
}

function newerChange(left: SavedQuestionChange, right: SavedQuestionChange): number {
  return left.updatedAt.localeCompare(right.updatedAt) || left.changeId.localeCompare(right.changeId);
}

function mergedSavedChanges(current: GuestState, incoming: ProgressSyncInput): Record<string, SavedQuestionChange> {
  const changes = { ...current.savedQuestionChanges };
  for (const questionId of incoming.savedQuestions) {
    changes[questionId] ??= {
      questionId,
      deleted: false,
      updatedAt: "1970-01-01T00:00:00.000Z",
      changeId: `legacy:${questionId}`,
    };
  }
  for (const change of incoming.savedQuestionChanges ?? []) {
    const previous = changes[change.questionId];
    if (!previous || newerChange(previous, change) <= 0) changes[change.questionId] = change;
  }
  return changes;
}

function savedQuestionIds(changes: Record<string, SavedQuestionChange>): string[] {
  return Object.values(changes).filter((change) => !change.deleted).map((change) => change.questionId).sort();
}

function mergedStamps(current: Record<string, EarnedStamp>, incoming: readonly EarnedStamp[]): Record<string, EarnedStamp> {
  const stamps = { ...current };
  for (const stamp of incoming) {
    const existing = stamps[stamp.lessonId];
    if (!existing || stamp.earnedAt < existing.earnedAt) stamps[stamp.lessonId] = stamp;
  }
  return stamps;
}

export function mergeServerProgress(current: GuestState, incoming: ProgressSyncInput): GuestState {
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
    } : value;
  }
  const lastAnsweredAt = { ...current.lastAnsweredAt };
  for (const [questionId, answeredAt] of Object.entries(derived.lastAnsweredAt)) {
    if (!lastAnsweredAt[questionId] || answeredAt > lastAnsweredAt[questionId]) {
      lastAnsweredAt[questionId] = answeredAt;
    }
  }
  const savedQuestionChanges = mergedSavedChanges(current, incoming);
  return {
    ...current,
    practiceAttempts,
    completedSessions,
    stamps: mergedStamps(current.stamps, incoming.stamps ?? []),
    savedQuestionChanges,
    savedQuestions: savedQuestionIds(savedQuestionChanges),
    reviews: { ...current.reviews, ...derived.reviews },
    lastAnsweredAt,
    activity,
  };
}

export function progressPayload(state: GuestState): ProgressSyncInput {
  const attemptIds = new Set(state.syncAcknowledged.attemptIds);
  const sessionIds = new Set(state.syncAcknowledged.sessionIds);
  const attempts = state.practiceAttempts.filter((attempt) => !attemptIds.has(attempt.id)).slice(0, 500);
  const completedSessions = attempts.length >= 500 ? [] : state.completedSessions
    .filter((session) => !sessionIds.has(session.id)).slice(0, 500 - attempts.length)
    // Rincian soal ulangan hanya dipakai di layar hasil, jadi tidak ikut dikirim.
    .map(({ id, exam, total, correct, completedAt, firstPractice }) => ({ id, exam, total, correct, completedAt, firstPractice }));
  const savedQuestionChanges = Object.values(state.savedQuestionChanges)
    .filter((change) => state.syncAcknowledged.savedQuestionChanges[change.questionId] !== change.changeId)
    .slice(0, 500);
  const stampIds = new Set(state.syncAcknowledged.stampIds ?? []);
  const stamps = Object.values(state.stamps).filter((stamp) => !stampIds.has(stamp.lessonId)).slice(0, 500);
  return { attempts, completedSessions, savedQuestions: [], savedQuestionChanges, ...(stamps.length > 0 ? { stamps } : {}) };
}

export function hasPendingProgress(state: GuestState): boolean {
  const payload = progressPayload(state);
  return payload.attempts.length > 0 || payload.completedSessions.length > 0 || (payload.savedQuestionChanges?.length ?? 0) > 0 || (payload.stamps?.length ?? 0) > 0;
}

export function acknowledgeServerProgress(current: GuestState, result: SyncServerResult): GuestState {
  let next = result.progress ? mergeServerProgress(current, result.progress) : current;
  const acknowledged = { ...result.acknowledged };
  if (result.progress) {
    acknowledged.attemptIds = [...acknowledged.attemptIds, ...result.progress.attempts.map((attempt) => attempt.id)];
    acknowledged.sessionIds = [...acknowledged.sessionIds, ...result.progress.completedSessions.map((session) => session.id)];
    acknowledged.stampIds = [...(acknowledged.stampIds ?? []), ...result.progress.stamps.map((stamp) => stamp.lessonId)];
    for (const change of result.progress.savedQuestionChanges) {
      acknowledged.savedQuestionChanges[change.questionId] = change.changeId;
    }
  }
  next = {
    ...next,
    syncAcknowledged: {
      attemptIds: [...new Set([...next.syncAcknowledged.attemptIds, ...acknowledged.attemptIds])],
      sessionIds: [...new Set([...next.syncAcknowledged.sessionIds, ...acknowledged.sessionIds])],
      savedQuestionChanges: { ...next.syncAcknowledged.savedQuestionChanges, ...acknowledged.savedQuestionChanges },
      stampIds: [...new Set([...(next.syncAcknowledged.stampIds ?? []), ...(acknowledged.stampIds ?? [])])],
    },
  };
  return next;
}

export function clearAccountProgress(current: GuestState): GuestState {
  const defaults = createDefaultGuestState();
  return {
    ...defaults,
    onboarding: current.onboarding,
    settings: current.settings,
    accountPromptSeen: current.accountPromptSeen,
  };
}

export function replaceAccountProgress(
  current: GuestState,
  ownerId: string,
  snapshot: ProgressSnapshot,
): GuestState {
  const empty = { ...clearAccountProgress(current), accountOwnerId: ownerId };
  return acknowledgeServerProgress(empty, {
    progress: snapshot,
    acknowledged: { attemptIds: [], sessionIds: [], savedQuestionChanges: {} },
  });
}

export function changeSavedQuestion(
  current: GuestState,
  questionId: string,
  deleted: boolean,
  updatedAt: string,
  changeId: string,
): GuestState {
  const change = { questionId, deleted, updatedAt, changeId };
  const savedQuestionChanges = { ...current.savedQuestionChanges, [questionId]: change };
  return {
    ...current,
    savedQuestionChanges,
    savedQuestions: savedQuestionIds(savedQuestionChanges),
  };
}
