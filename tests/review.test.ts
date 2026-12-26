import { describe, expect, it } from "vitest";

import {
  addDaysToDateKey,
  formatReviewDue,
  isReviewDue,
  scheduleReview,
  toLocalDateKey,
  type ReviewRecord,
} from "@/lib/review";

describe("jadwal ulangan", () => {
  it("soal salah masuk jadwal satu hari dan jawaban benar memakai interval berikutnya", () => {
    const first = scheduleReview(undefined, false, new Date(2026, 0, 1, 20, 0));
    expect(first).toMatchObject({ stage: 0, dueDate: "2026-01-02", lastResult: "wrong" });

    const second = scheduleReview(first ?? undefined, true, new Date(2026, 0, 2, 8, 0));
    expect(second).toMatchObject({ stage: 1, dueDate: "2026-01-05", correctCount: 1, wrongCount: 1 });

    const third = scheduleReview(second ?? undefined, true, new Date(2026, 0, 5, 8, 0));
    expect(third).toMatchObject({ stage: 2, dueDate: "2026-01-12" });

    const fourth = scheduleReview(third ?? undefined, true, new Date(2026, 0, 12, 8, 0));
    expect(fourth).toMatchObject({ stage: 3, dueDate: "2026-01-26" });

    const fifth = scheduleReview(fourth ?? undefined, true, new Date(2026, 0, 26, 8, 0));
    expect(fifth).toMatchObject({ stage: 4, dueDate: "2026-02-25" });

    const capped = scheduleReview(fifth ?? undefined, true, new Date(2026, 1, 25, 8, 0));
    expect(capped).toMatchObject({ stage: 4, dueDate: "2026-03-27" });
  });

  it("jawaban salah mengembalikan jadwal ke satu hari", () => {
    const previous: ReviewRecord = {
      stage: 3,
      dueDate: "2026-01-20",
      lastResult: "correct",
      correctCount: 3,
      wrongCount: 1,
      lastReviewedAt: "2026-01-06T00:00:00.000Z",
    };
    expect(scheduleReview(previous, false, new Date(2026, 0, 20, 12, 0))).toMatchObject({
      stage: 0,
      dueDate: "2026-01-21",
      wrongCount: 2,
      correctCount: 3,
    });
  });

  it("jawaban benar pertama tidak membuat ulangan soal salah", () => {
    expect(scheduleReview(undefined, true, new Date())).toBeNull();
  });

  it("memakai tanggal perangkat saat hari berganti dan bulan berubah", () => {
    const lateNight = new Date(2026, 0, 31, 23, 59, 59);
    const review = scheduleReview(undefined, false, lateNight);
    expect(toLocalDateKey(lateNight)).toBe("2026-01-31");
    expect(review?.dueDate).toBe("2026-02-01");
    expect(isReviewDue(review!, "2026-01-31")).toBe(false);

    const afterMidnight = new Date(2026, 1, 1, 0, 0, 1);
    const today = toLocalDateKey(afterMidnight);
    expect(today).toBe("2026-02-01");
    expect(isReviewDue(review!, today)).toBe(true);
    expect(scheduleReview(review!, false, afterMidnight)?.dueDate).toBe("2026-02-02");
  });

  it("menambah hari tanpa memakai tanggal UTC", () => {
    expect(addDaysToDateKey("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDaysToDateKey("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDaysToDateKey("2026-03-08", 1)).toBe("2026-03-09");
  });

  it("menulis tanggal ulangan dalam bahasa yang ringkas", () => {
    const now = new Date(2026, 0, 1, 23, 30);
    expect(formatReviewDue("2026-01-01", now)).toBe("Muncul lagi hari ini");
    expect(formatReviewDue("2026-01-02", now)).toBe("Muncul lagi besok");
    expect(formatReviewDue("2026-01-04", now)).toBe("Muncul lagi 3 hari lagi");
  });
});
