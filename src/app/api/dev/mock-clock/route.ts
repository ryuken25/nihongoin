import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";

import { advanceMockServerClock, mockServerNow } from "@/server/mock/runtime";
import { assertSameOrigin } from "@/server/http";

const clockSchema = z.strictObject({
  advanceMs: z.number().int().min(-86_400_000).max(86_400_000).optional(),
  reset: z.literal(true).optional(),
});

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") notFound();
  try {
    assertSameOrigin(request);
  } catch {
    return NextResponse.json({ code: "ORIGIN_INVALID" }, { status: 403 });
  }
  const parsed = clockSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "REQUEST_INVALID" }, { status: 400 });
  if (parsed.data.reset) advanceMockServerClock(0);
  else if (parsed.data.advanceMs !== undefined) {
    // Offset digabung lewat selisih waktu nyata agar beberapa langkah dapat ditumpuk.
    const currentOffset = mockServerNow() - Date.now();
    advanceMockServerClock(currentOffset + parsed.data.advanceMs);
  }
  return NextResponse.json(
    { serverNow: mockServerNow() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
