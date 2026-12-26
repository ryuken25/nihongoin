import type { GuestState } from "@/lib/guest";

export const LESSON_PROGRESS_SYNC = "device-only" as const;

function requireCardCount(cardCount: number): void {
  if (!Number.isInteger(cardCount) || cardCount < 1) {
    throw new RangeError("Jumlah kartu harus bilangan bulat positif");
  }
}

export function setLessonCardPosition(
  state: GuestState,
  lessonId: string,
  cardIndex: number,
  cardCount: number,
  updatedAt: string,
): GuestState {
  requireCardCount(cardCount);
  const safeIndex = Math.max(0, Math.min(Math.floor(cardIndex), cardCount - 1));
  const previous = state.lessonProgress[lessonId];
  return {
    ...state,
    lessonProgress: {
      ...state.lessonProgress,
      [lessonId]: {
        cardIndex: safeIndex,
        updatedAt,
        completedAt: previous?.completedAt ?? null,
      },
    },
  };
}

export function moveLessonCard(
  state: GuestState,
  lessonId: string,
  offset: number,
  cardCount: number,
  updatedAt: string,
): GuestState {
  const current = state.lessonProgress[lessonId]?.cardIndex ?? 0;
  return setLessonCardPosition(state, lessonId, current + offset, cardCount, updatedAt);
}

export function completeLessonLevel(
  state: GuestState,
  lessonId: string,
  stampId: string,
  completedAt: string,
): GuestState {
  const previousProgress = state.lessonProgress[lessonId];
  const previousStamp = state.stamps[lessonId];
  return {
    ...state,
    lessonProgress: {
      ...state.lessonProgress,
      [lessonId]: {
        cardIndex: previousProgress?.cardIndex ?? 0,
        updatedAt: completedAt,
        completedAt: previousProgress?.completedAt ?? completedAt,
      },
    },
    stamps: {
      ...state.stamps,
      [lessonId]: previousStamp ?? { id: stampId, lessonId, earnedAt: completedAt },
    },
  };
}
