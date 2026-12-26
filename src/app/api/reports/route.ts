import { z } from "zod";

import { apiError, apiJson } from "@/server/api";
import { readRequestUser } from "@/server/auth/session";
import { getDatabase } from "@/server/db/client";
import { assertSameOrigin, hashRequestIp, requestIp } from "@/server/http";
import { insertQuestionReport } from "@/server/progress";
import { consumeIpRateLimit } from "@/server/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = z.strictObject({
      questionId: z.string().min(1).max(200),
      createdAt: z.iso.datetime({ offset: true }).optional(),
    }).parse(await request.json());
    const database = await getDatabase();
    if (!database) return apiJson({ stored: false }, 202);
    const ip = requestIp(request);
    await consumeIpRateLimit(database, "question-report-ip", ip, 10, 60 * 60 * 1000, Date.now());
    const user = await readRequestUser();
    await insertQuestionReport({
      database,
      userId: user?.id ?? null,
      questionId: body.questionId,
      createdAt: body.createdAt ?? new Date().toISOString(),
      ipHash: ip === null ? null : hashRequestIp(ip),
    });
    return apiJson({ stored: true }, 201);
  } catch (error) {
    return apiError(error, "Laporan belum bisa disimpan");
  }
}
