import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DEFAULT_WORLD, isWorld, WORLDS, worldsOpenedBetween } from "@/config/worlds";
import { createDefaultGuestState, normalizeGuestState, type PracticeAttempt } from "@/lib/guest";
import { levelOfPoints, levelProgress, levelWithout, pointsForLevel, studyPoints } from "@/lib/level";

function luminance(hex: string): number {
  const channels = [1, 3, 5]
    .map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(first: string, second: string): number {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

const css = readFileSync(path.join(process.cwd(), "src", "app", "dunia.css"), "utf8");

function colorsOf(world: string, theme: string): Record<string, string> {
  const block = new RegExp(`\\[data-dunia="${world}"\\]\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((match) => [match[1]!, match[2]!]));
}

describe("warna tiap tema", () => {
  it.each(WORLDS.flatMap((world) => [[world.id, "light"], [world.id, "dark"]]))("%s %s tetap terbaca", (world, theme) => {
    const color = colorsOf(world!, theme!);
    for (const background of ["c-paper", "c-surface", "c-soft"]) {
      for (const text of ["c-ink", "c-action", "c-correct", "c-wrong"]) {
        expect(contrast(color[text]!, color[background]!), `${text} di ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(color["c-action-contrast"]!, color["c-action"]!)).toBeGreaterThanOrEqual(4.5);
    // Judul halaman ditulis langsung di atas langit.
    expect(contrast(color["c-ink"]!, color.sky!)).toBeGreaterThanOrEqual(4.5);
    // Nama tempat berikutnya ditulis di atas warna lampu.
    expect(contrast("#33231a", color.lampu!)).toBeGreaterThanOrEqual(4.5);
  });
});

function attempts(count: number, correct: boolean, sessionId = "lama"): PracticeAttempt[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${sessionId}:${index}`, sessionId, questionId: `n5-${index}`, choiceIndex: 0, correct,
    answeredAt: "2026-12-29T00:00:00.000Z", localDate: "2026-12-29",
  }));
}

describe("level", () => {
  it("mulai dari level 1 dan naik tepat di batasnya", () => {
    expect(levelOfPoints(0)).toBe(1);
    for (let level = 2; level <= 40; level += 1) {
      expect(levelOfPoints(pointsForLevel(level) - 1)).toBe(level - 1);
      expect(levelOfPoints(pointsForLevel(level))).toBe(level);
    }
  });

  it("menghitung jawaban dan stempel", () => {
    const stamp = (id: string) => ({ id, lessonId: id, earnedAt: "2026-12-29T00:00:00.000Z" });
    const state = {
      practiceAttempts: [...attempts(3, true), ...attempts(2, false, "lain")],
      stamps: { "n5/baru-sampai/kenalan": stamp("n5/baru-sampai/kenalan"), "tulis/hiragana-01": stamp("tulis/hiragana-01") },
    };
    expect(studyPoints(state)).toBe(38);
    expect(levelProgress(state)).toEqual({ level: 2, points: 38, earned: 18, needed: 40 });
  });

  it("tahu level sebelum latihan yang baru selesai", () => {
    const state = { practiceAttempts: [...attempts(8, true), ...attempts(10, true, "baru")], stamps: {} };
    expect(levelProgress(state).level).toBe(2);
    expect(levelWithout(state, "baru", [])).toBe(1);
    expect(levelWithout(state, "lain", [])).toBe(2);
  });
});

describe("pilihan tema", () => {
  it("membuka tema sesuai level", () => {
    expect(worldsOpenedBetween(1, 2)).toEqual([]);
    expect(worldsOpenedBetween(2, 3).map((world) => world.id)).toEqual(["matsuri"]);
    expect(worldsOpenedBetween(4, 7).map((world) => world.id)).toEqual(["momiji", "yuki"]);
  });

  it("menyimpan tema dan mengabaikan yang tidak dikenal", () => {
    const state = createDefaultGuestState();
    expect(normalizeGuestState({ ...state, settings: { ...state.settings, world: "yuki" } }).settings.world).toBe("yuki");
    expect(normalizeGuestState({ ...state, settings: { ...state.settings, world: "bulan" } } as never).settings.world).toBe("langit");
    expect(isWorld("bulan")).toBe(false);
  });
});

describe("baju Lulu", () => {
  it.each(WORLDS.filter((world) => world.id !== DEFAULT_WORLD).map((world) => world.id))("lengkap untuk tema %s", (world) => {
    for (const pose of ["welcome", "finish", "rest", "review", "study", "correct", "retry"]) {
      expect(existsSync(path.join(process.cwd(), "public", "lulu", `${pose}-${world}.webp`)), pose).toBe(true);
    }
  });
});
