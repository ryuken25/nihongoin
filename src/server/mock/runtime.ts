import "server-only";

import { randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";

import { EXAM_IDS, type ExamId } from "@/config/exams";
import { readMockContent } from "@/content/mock-reader";
import { loadPracticeContent, type PracticeContent } from "@/content/practice-reader";
import { loadVoiceFile } from "@/content/voice-reader";
import type { VoiceFile } from "@/content/voice-schema";
import type { MockAction, MockMode } from "@/lib/mock/types";
import { hasCompleteMockContent, type MockContent } from "@/server/mock/service";
import { getMockSessionStore } from "@/server/mock/store";
import { hasTryoutContent } from "@/server/mock/tryout";

export const MOCK_OWNER_COOKIE = "nihongoin_mock_owner";
export const MOCK_SESSION_COOKIE = "nihongoin_mock_session";

const mockCookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function clearMockCookies(response: NextResponse): void {
  for (const name of [MOCK_OWNER_COOKIE, MOCK_SESSION_COOKIE]) {
    response.cookies.set(name, "", { ...mockCookieOptions, maxAge: 0 });
  }
}

let testClockOffset = 0;

export function mockServerNow(): number {
  return Date.now() + (process.env.NODE_ENV === "production" ? 0 : testClockOffset);
}

export function advanceMockServerClock(offsetMs: number): void {
  if (process.env.NODE_ENV === "production") return;
  testClockOffset = offsetMs;
}

export function createMockToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isMockExam(value: unknown): value is ExamId {
  return typeof value === "string" && EXAM_IDS.includes(value as ExamId);
}

export function isSupportedMockExam(value: unknown): value is ExamId {
  return isMockExam(value);
}

export function mockStoreOrThrow() {
  const store = getMockSessionStore();
  if (!store) return null;
  return store;
}

const tryoutStock = new Map<ExamId, PracticeContent & { voices: VoiceFile }>();

/** Stok latihan dibaca sekali per server. Di development selalu dibaca ulang supaya perubahan soal langsung terlihat. */
function readTryoutStock(exam: ExamId) {
  const saved = process.env.NODE_ENV === "production" ? tryoutStock.get(exam) : undefined;
  if (saved) return saved;
  const stock = { ...loadPracticeContent(exam), voices: loadVoiceFile(exam) };
  tryoutStock.set(exam, stock);
  return stock;
}

export async function loadMockContent(exam: ExamId, mode: MockMode = "mini"): Promise<MockContent> {
  const mini = await readMockContent(exam);
  if (mode === "mini") return mini;
  const stock = readTryoutStock(exam);
  return {
    questions: [...mini.questions, ...stock.questions],
    stimuli: [...mini.stimuli, ...stock.stimuli],
    voices: stock.voices,
  };
}

export async function mockExamAvailability(): Promise<Record<ExamId, boolean>> {
  const entries = await Promise.all(EXAM_IDS.map(async (exam) => {
    const content = await readMockContent(exam);
    return [exam, hasCompleteMockContent(content, exam)] as const;
  }));
  return Object.fromEntries(entries) as Record<ExamId, boolean>;
}

export async function tryoutAvailability(): Promise<Record<ExamId, boolean>> {
  const entries = await Promise.all(EXAM_IDS.map(async (exam) =>
    [exam, hasTryoutContent(await loadMockContent(exam, "full"), exam)] as const));
  return Object.fromEntries(entries) as Record<ExamId, boolean>;
}

export const mockActionFields: Record<MockAction["type"], readonly string[]> = {
  answer: ["type", "questionId", "choiceIndex"],
  navigate: ["type", "questionIndex"],
  navigateSection: ["type", "sectionId"],
  finishSection: ["type", "sectionId"],
  mark: ["type", "questionId", "marked"],
  playAudio: ["type", "questionId"],
  submit: ["type", "confirm"],
};
