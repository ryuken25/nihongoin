import { readFile } from "node:fs/promises";
import path from "node:path";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { noStoreHeaders } from "@/server/http";
import {
  MOCK_OWNER_COOKIE,
  MOCK_SESSION_COOKIE,
  loadMockContent,
  mockServerNow,
  mockStoreOrThrow,
} from "@/server/mock/runtime";
import { loadOwnedSession, mockModeOf, MockRuleError, mockSectionRules } from "@/server/mock/service";
import { timedSections } from "@/config/exams";
import { audioContentType, parseByteRange } from "@/lib/audio-response";
import { readRequestUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

function error(message: string, status: number) {
  return NextResponse.json(
    { code: "AUDIO_FORBIDDEN", message },
    { status, headers: noStoreHeaders() },
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ questionId: string }> },
) {
  try {
    const store = mockStoreOrThrow();
    if (!store) return error("Audio simulasi belum tersedia", 503);
    const jar = await cookies();
    const ownerId = jar.get(MOCK_OWNER_COOKIE)?.value;
    const sessionId = jar.get(MOCK_SESSION_COOKIE)?.value;
    if (!ownerId || !sessionId) return error("Simulasi tidak ditemukan", 404);
    const { questionId } = await context.params;
    const existing = await store.get(sessionId);
    if (!existing) return error("Simulasi tidak ditemukan", 404);
    const content = await loadMockContent(existing.exam, mockModeOf(existing));
    const user = await readRequestUser();
    const session = await loadOwnedSession(store, content, ownerId, sessionId, mockServerNow(), user?.id);
    if (session.status !== "active") return error("Simulasi sudah dikumpulkan", 409);
    const section = timedSections[session.exam][session.activeSectionIndex];
    const question = content.questions.find((item) => item.id === questionId);
    const questionIndex = session.questionIds.indexOf(questionId);
    const rules = section ? mockSectionRules(session, section) : null;
    const linear = rules?.canGoBackward === false && rules.canSkip === false;
    if (!section || !question || question.timedSection !== section.id || (linear && questionIndex !== session.currentQuestionIndex)) {
      return error("Audio ini bukan bagian dari soal yang sedang dikerjakan", 403);
    }
    const plays = session.audioPlays[questionId] ?? 0;
    const limit = rules?.maxAudioPlays ?? 2;
    if (plays < 1 || plays > limit) return error("Izin putar audio tidak tersedia", 403);
    const audioSrc = question.audioSegments.find((segment) => segment.audioSrc)?.audioSrc;
    if (!audioSrc?.startsWith("/media/mock/")) return error("Audio tidak ditemukan", 404);
    const root = path.resolve(process.cwd(), "private");
    const filename = path.resolve(root, audioSrc.slice(1));
    if (!filename.startsWith(`${root}${path.sep}`)) return error("Audio tidak ditemukan", 404);
    const bytes = await readFile(filename);
    const headers = {
      ...noStoreHeaders(),
      "Accept-Ranges": "bytes",
      "Content-Type": audioContentType(filename),
      "X-Content-Type-Options": "nosniff",
    };
    const range = parseByteRange(request.headers.get("range"), bytes.byteLength);
    if (range === "invalid") {
      return new NextResponse(null, {
        status: 416,
        headers: { ...headers, "Content-Range": `bytes */${bytes.byteLength}` },
      });
    }
    const body = range ? bytes.subarray(range.start, range.end + 1) : bytes;
    return new NextResponse(new Uint8Array(body), {
      status: range ? 206 : 200,
      headers: {
        ...headers,
        "Content-Length": String(body.byteLength),
        ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${bytes.byteLength}` } : {}),
      },
    });
  } catch (cause) {
    if (cause instanceof MockRuleError) return error(cause.message, cause.status);
    return error("Audio tidak bisa dibuka", 404);
  }
}
