export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;

export interface ReviewRecord {
  stage: number;
  dueDate: string;
  lastResult: "correct" | "wrong";
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: string;
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error("Tanggal harus memakai format YYYY-MM-DD");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

export function scheduleReview(
  previous: ReviewRecord | undefined,
  correct: boolean,
  now: Date,
  localDate = toLocalDateKey(now),
): ReviewRecord | null {
  if (correct && !previous) {
    return null;
  }

  const stage = correct
    ? Math.min((previous?.stage ?? 0) + 1, REVIEW_INTERVALS.length - 1)
    : 0;
  const interval = REVIEW_INTERVALS[stage] ?? REVIEW_INTERVALS[0];

  return {
    stage,
    dueDate: addDaysToDateKey(localDate, interval),
    lastResult: correct ? "correct" : "wrong",
    correctCount: (previous?.correctCount ?? 0) + (correct ? 1 : 0),
    wrongCount: (previous?.wrongCount ?? 0) + (correct ? 0 : 1),
    lastReviewedAt: now.toISOString(),
  };
}

export function isReviewDue(review: ReviewRecord, todayKey: string): boolean {
  return review.dueDate <= todayKey;
}

export function formatReviewDue(
  dueDate: string,
  now = new Date(),
): string {
  const toUtcDay = (dateKey: string) => {
    const [year, month, day] = dateKey.split("-").map(Number);
    return Date.UTC(year!, month! - 1, day!);
  };
  const days = Math.round((toUtcDay(dueDate) - toUtcDay(toLocalDateKey(now))) / 86400000);
  if (days <= 0) return "Muncul lagi hari ini";
  if (days === 1) return "Muncul lagi besok";
  return `Muncul lagi ${days} hari lagi`;
}
