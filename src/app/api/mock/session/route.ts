import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";

import { assertSameOrigin, HttpError, requestIp } from "@/server/http";
import { getDatabase } from "@/server/db/client";
import { consumeIpRateLimit } from "@/server/security/rate-limit";
import { readRequestUser } from "@/server/auth/session";
import {
  MOCK_OWNER_COOKIE,
  MOCK_SESSION_COOKIE,
  createMockToken,
  isSupportedMockExam,
  loadMockContent,
  mockServerNow,
  mockStoreOrThrow,
} from "@/server/mock/runtime";
import {
  MockRuleError,
  applyMockAction,
  createMockSession,
  loadOwnedSession,
  mockModeOf,
  toPublicMockSession,
} from "@/server/mock/service";
import { pickTryoutQuestions } from "@/server/mock/tryout";
import type { MockMode } from "@/lib/mock/types";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Vary: "Cookie",
};

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStoreHeaders });
}

function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return json({ code: error.code, message: error.message }, error.status);
  }
  if (error instanceof MockRuleError) {
    return json({ code: error.code, message: error.message }, error.status);
  }
  return json({ code: "INTERNAL_ERROR", message: "Simulasi tidak bisa diproses" }, 500);
}

const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("answer"), questionId: z.string().min(1), choiceIndex: z.number().int().min(0).max(3) }),
  z.strictObject({ type: z.literal("navigate"), questionIndex: z.number().int().min(0).max(199) }),
  z.strictObject({ type: z.literal("navigateSection"), sectionId: z.string().min(1) }),
  z.strictObject({ type: z.literal("finishSection"), sectionId: z.string().min(1).max(100).optional() }),
  z.strictObject({ type: z.literal("mark"), questionId: z.string().min(1), marked: z.boolean() }),
  z.strictObject({ type: z.literal("playAudio"), questionId: z.string().min(1) }),
  z.strictObject({ type: z.literal("submit"), confirm: z.boolean() }),
]);

async function identity() {
  const jar = await cookies();
  return {
    ownerId: jar.get(MOCK_OWNER_COOKIE)?.value,
    sessionId: jar.get(MOCK_SESSION_COOKIE)?.value,
  };
}

export async function GET() {
  try {
    const store = mockStoreOrThrow();
    if (!store) return json({ code: "UNAVAILABLE", message: "Simulasi belum tersedia" }, 503);
    const { ownerId, sessionId } = await identity();
    if (!ownerId || !sessionId) return new NextResponse(null, { status: 204, headers: noStoreHeaders });
    const now = mockServerNow();
    const existing = await store.get(sessionId);
    if (!existing) return json({ code: "SESSION_NOT_FOUND", message: "Simulasi tidak ditemukan. Mulai simulasi baru." }, 404);
    const content = await loadMockContent(existing.exam, mockModeOf(existing));
    const user = await readRequestUser();
    const session = await loadOwnedSession(store, content, ownerId, sessionId, now, user?.id);
    return json(toPublicMockSession(session, content, now));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const store = mockStoreOrThrow();
    if (!store) return json({ code: "UNAVAILABLE", message: "Simulasi belum tersedia" }, 503);
    const body: unknown = await request.json();
    const exam = typeof body === "object" && body !== null && "exam" in body ? body.exam : null;
    if (!isSupportedMockExam(exam)) {
      return json({ code: "EXAM_UNAVAILABLE", message: "Simulasi untuk ujian ini masih disiapkan" }, 400);
    }
    const requestedMode = typeof body === "object" && body !== null && "mode" in body ? body.mode : "mini";
    if (requestedMode !== "mini" && requestedMode !== "full") {
      return json({ code: "REQUEST_INVALID", message: "Permintaan tidak valid" }, 400);
    }
    const mode: MockMode = requestedMode;
    const database = await getDatabase();
    if (database) {
      await consumeIpRateLimit(database, "mock-create-ip", requestIp(request), 20, 60 * 60 * 1000, Date.now());
    }
    const previous = await identity();
    const ownerId = previous.ownerId ?? createMockToken();
    const now = mockServerNow();
    const content = await loadMockContent(exam, mode);
    const user = database ? await readRequestUser() : null;
    let tryout: ReturnType<typeof pickTryoutQuestions> | undefined;
    if (mode === "full") {
      // Soal dari try out sebelumnya ditaruh di belakang, jadi sesi baru terasa baru.
      const earlier = user ? await store.listForUser(user.id) : [];
      const last = previous.sessionId ? await store.get(previous.sessionId) : undefined;
      if (last && last.ownerId === ownerId) earlier.push(last);
      tryout = pickTryoutQuestions(content, exam, new Set(earlier
        .filter((item) => item.exam === exam && mockModeOf(item) === "full")
        .sort((a, b) => b.startedAt - a.startedAt)
        .slice(0, 2)
        .flatMap((item) => item.questionIds)));
    }
    const session = await createMockSession(store, content, exam, ownerId, createMockToken(), now, user?.id, tryout);
    const response = json(toPublicMockSession(session, content, now));
    const cookieOptions = {
      httpOnly: true,
      sameSite: "strict" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    };
    response.cookies.set(MOCK_OWNER_COOKIE, ownerId, cookieOptions);
    response.cookies.set(MOCK_SESSION_COOKIE, session.id, cookieOptions);
    return response;
  } catch (error) {
    if (error instanceof SyntaxError) return json({ code: "REQUEST_INVALID", message: "Permintaan tidak valid" }, 400);
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const store = mockStoreOrThrow();
    if (!store) return json({ code: "UNAVAILABLE", message: "Simulasi belum tersedia" }, 503);
    const { ownerId, sessionId } = await identity();
    if (!ownerId || !sessionId) return json({ code: "NO_SESSION", message: "Simulasi tidak ditemukan. Mulai simulasi baru." }, 404);
    const parsed = actionSchema.safeParse(await request.json());
    if (!parsed.success) return json({ code: "REQUEST_INVALID", message: "Permintaan tidak valid" }, 400);
    const now = mockServerNow();
    const existing = await store.get(sessionId);
    if (!existing) return json({ code: "SESSION_NOT_FOUND", message: "Simulasi tidak ditemukan. Mulai simulasi baru." }, 404);
    const content = await loadMockContent(existing.exam, mockModeOf(existing));
    const user = await readRequestUser();
    const session = await applyMockAction(store, content, ownerId, sessionId, parsed.data, now, user?.id);
    return json(toPublicMockSession(session, content, now));
  } catch (error) {
    if (error instanceof SyntaxError) return json({ code: "REQUEST_INVALID", message: "Permintaan tidak valid" }, 400);
    return errorResponse(error);
  }
}
