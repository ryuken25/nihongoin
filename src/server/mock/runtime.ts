import "server-only";

import { randomBytes } from "node:crypto";
import type { NextResponse } from "next/server";

import { EXAM_IDS, type ExamId } from "@/config/exams";
import { readMockContent } from "@/content/mock-reader";
import type { MockAction } from "@/lib/mock/types";
import { hasCompleteMockContent } from "@/server/mock/service";
import { getMockSessionStore } from "@/server/mock/store";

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
  return value === "n5" || value === "jft" || (typeof value === "string" && EXAM_IDS.includes(value as ExamId));
}

export function isSupportedMockExam(value: unknown): value is "n5" | "jft" {
  return value === "n5" || value === "jft";
}

export function mockStoreOrThrow() {
  const store = getMockSessionStore();
  if (!store) return null;
  return store;
}

export async function loadMockContent(exam: ExamId) {
  return readMockContent(exam);
}

export async function mockExamAvailability(): Promise<Record<ExamId, boolean>> {
  const entries = await Promise.all(EXAM_IDS.map(async (exam) => {
    if (!isSupportedMockExam(exam)) return [exam, false] as const;
    const content = await readMockContent(exam);
    return [exam, hasCompleteMockContent(content, exam)] as const;
  }));
  return Object.fromEntries(entries) as Record<ExamId, boolean>;
}

export const mockActionFields: Record<MockAction["type"], readonly string[]> = {
  answer: ["type", "questionId", "choiceIndex"],
  navigate: ["type", "questionIndex"],
  navigateSection: ["type", "sectionId"],
  finishSection: ["type"],
  mark: ["type", "questionId", "marked"],
  playAudio: ["type", "questionId"],
  submit: ["type", "confirm"],
};
