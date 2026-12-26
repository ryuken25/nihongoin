import { apiError, apiJson } from "@/server/api";
import { requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { assertSameOrigin } from "@/server/http";
import { progressSyncSchema } from "@/lib/progress";
import { mergeProgress } from "@/server/progress";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRequestUser();
    const input = progressSyncSchema.parse(await request.json());
    const progress = await mergeProgress(await requireDatabase(), user.id, input);
    return apiJson({ progress });
  } catch (error) {
    return apiError(error, "Progres belum bisa disinkronkan");
  }
}
