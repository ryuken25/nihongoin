import { describe, expect, it } from "vitest";

import {
  createDefaultGuestState,
  GUEST_SCHEMA_VERSION,
  normalizeGuestState,
  type GuestState,
} from "@/lib/guest";
import {
  completeLessonLevel,
  LESSON_PROGRESS_SYNC,
  moveLessonCard,
  setLessonCardPosition,
} from "@/lib/lesson-progress";
import { progressPayload } from "@/lib/progress";

const lessonId = "n5/baru-sampai/belanja-konbini";

describe("migrasi dan progres materi", () => {
  it("mempertahankan data versi lama dan menambahkan progres kosong", () => {
    const legacy = {
      ...createDefaultGuestState(),
      schemaVersion: 1,
      savedQuestions: ["soal-lama"],
      reviews: {
        "soal-lama": {
          stage: 0,
          dueDate: "2026-01-02",
          lastResult: "wrong",
          correctCount: 0,
          wrongCount: 1,
          lastReviewedAt: "2026-01-01T08:00:00.000Z",
        },
      },
    } as unknown as GuestState;
    const migrated = normalizeGuestState(legacy);
    expect(migrated.schemaVersion).toBe(GUEST_SCHEMA_VERSION);
    expect(migrated.savedQuestions).toEqual(["soal-lama"]);
    expect(migrated.reviews["soal-lama"]?.dueDate).toBe("2026-01-02");
    expect(migrated.lessonProgress).toEqual({});
    expect(migrated.stamps).toEqual({});
    expect(migrated.settings.story).toBe(true);
  });

  it("menyimpan posisi kartu dan membatasi navigasi di tepi", () => {
    const initial = createDefaultGuestState();
    const third = setLessonCardPosition(initial, lessonId, 2, 6, "2026-01-10T08:00:00.000Z");
    expect(third.lessonProgress[lessonId]?.cardIndex).toBe(2);
    expect(initial.lessonProgress).toEqual({});
    const next = moveLessonCard(third, lessonId, 1, 6, "2026-01-10T08:01:00.000Z");
    expect(next.lessonProgress[lessonId]?.cardIndex).toBe(3);
    const first = moveLessonCard(next, lessonId, -10, 6, "2026-01-10T08:02:00.000Z");
    expect(first.lessonProgress[lessonId]?.cardIndex).toBe(0);
    const last = setLessonCardPosition(first, lessonId, 99, 6, "2026-01-10T08:03:00.000Z");
    expect(last.lessonProgress[lessonId]?.cardIndex).toBe(5);
  });

  it("memberi stempel tanpa membaca materi dan tidak menggandakannya", () => {
    const initial = createDefaultGuestState();
    const completed = completeLessonLevel(initial, lessonId, "hanko-konbini", "2026-01-10T09:00:00.000Z");
    expect(completed.lessonProgress[lessonId]).toMatchObject({
      cardIndex: 0,
      completedAt: "2026-01-10T09:00:00.000Z",
    });
    expect(completed.stamps[lessonId]).toMatchObject({
      id: "hanko-konbini",
      earnedAt: "2026-01-10T09:00:00.000Z",
    });
    const repeated = completeLessonLevel(completed, lessonId, "hanko-konbini", "2026-02-01T09:00:00.000Z");
    expect(repeated.stamps[lessonId]?.earnedAt).toBe("2026-01-10T09:00:00.000Z");
    expect(repeated.lessonProgress[lessonId]?.completedAt).toBe("2026-01-10T09:00:00.000Z");
    expect("expiresAt" in repeated.stamps[lessonId]!).toBe(false);
  });

  it("mengirim stempel ke akun, tetapi posisi kartu tetap di perangkat", () => {
    const state = completeLessonLevel(
      createDefaultGuestState(),
      lessonId,
      "hanko-konbini",
      "2026-01-10T09:00:00.000Z",
    );
    expect(LESSON_PROGRESS_SYNC).toBe("device-only");
    expect(progressPayload(state)).not.toHaveProperty("lessonProgress");
    expect(progressPayload(state).stamps).toEqual([{ id: "hanko-konbini", lessonId, earnedAt: "2026-01-10T09:00:00.000Z" }]);
  });
});
