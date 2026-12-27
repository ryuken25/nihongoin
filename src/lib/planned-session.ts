import type { ExamId } from "@/config/exams";
import type { Question } from "@/content/schema";
import type { ActiveSession, GuestState } from "@/lib/guest";
import {
  buildLevelSession,
  buildRandomSession,
  makeStoryActiveSession,
  type SessionHistoryEntry,
} from "@/lib/lesson-session";
import { createSessionSeed } from "@/lib/practice";
import { toLocalDateKey } from "@/lib/review";

export function recentSessionHistory(state: GuestState): SessionHistoryEntry[] {
  return state.completedSessions.slice(-3).map((session) => ({
    questionIds: state.practiceAttempts
      .filter((attempt) => attempt.sessionId === session.id)
      .map((attempt) => attempt.questionId),
  }));
}

export function makePlannedSession(
  state: GuestState,
  questions: readonly Question[],
  mode: "random" | "level",
  lessonId?: string,
  examOverride?: ExamId,
): ActiveSession | null {
  const exam = examOverride ?? state.onboarding.exam;
  const seed = createSessionSeed();
  const options = {
    exam,
    questions,
    seed,
    todayKey: toLocalDateKey(new Date()),
    reviews: state.reviews,
    lastAnsweredAt: state.lastAnsweredAt,
    recentSessions: recentSessionHistory(state),
  };
  const plan = mode === "level" && lessonId
    ? buildLevelSession({ ...options, lessonId })
    : buildRandomSession(options);
  return plan ? makeStoryActiveSession(plan, exam) : null;
}
