import type { GuestState } from "@/lib/guest";

/**
 * Level dihitung ulang dari progres yang sudah ada, tidak disimpan sendiri.
 * Jadi angkanya sama di semua perangkat begitu progres akunnya masuk.
 */
export const POINTS = { answered: 1, correct: 1, lessonStamp: 20, writingStamp: 10 } as const;

type LevelSource = Pick<GuestState, "practiceAttempts" | "stamps">;

export function studyPoints(state: LevelSource): number {
  const answers = state.practiceAttempts.reduce((sum, attempt) => sum + POINTS.answered + (attempt.correct ? POINTS.correct : 0), 0);
  const stamps = Object.keys(state.stamps).reduce((sum, id) => sum + (id.startsWith("tulis/") ? POINTS.writingStamp : POINTS.lessonStamp), 0);
  return answers + stamps;
}

/** Poin total untuk sampai di sebuah level. Level 2 butuh 20, level 3 butuh 60, level 4 butuh 120. */
export function pointsForLevel(level: number): number {
  return 10 * level * (level - 1);
}

export function levelOfPoints(points: number): number {
  return Math.floor((1 + Math.sqrt(1 + (2 * Math.max(0, points)) / 5)) / 2);
}

export interface LevelProgress { level: number; points: number; earned: number; needed: number }

/** Level sekarang dan berapa poin lagi ke level berikutnya. */
export function levelProgress(state: LevelSource): LevelProgress {
  const points = studyPoints(state);
  const level = levelOfPoints(points);
  return { level, points, earned: points - pointsForLevel(level), needed: pointsForLevel(level + 1) - pointsForLevel(level) };
}

/** Level sebelum sebuah latihan, dipakai untuk tahu apakah latihan itu bikin naik level. */
export function levelWithout(state: LevelSource, sessionId: string | null, stampIds: readonly string[]): number {
  return levelOfPoints(studyPoints({
    practiceAttempts: state.practiceAttempts.filter((attempt) => attempt.sessionId !== sessionId),
    stamps: Object.fromEntries(Object.entries(state.stamps).filter(([id]) => !stampIds.includes(id))),
  }));
}
