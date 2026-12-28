import { apiError, apiJson } from "@/server/api";
import { requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { HttpError, assertSameOrigin } from "@/server/http";
import { progressRequestSchema } from "@/lib/progress-schema";
import { mergeProgress } from "@/server/progress";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRequestUser();
    const { expectedUserId, ...input } = progressRequestSchema.parse(await request.json());
    if (expectedUserId && expectedUserId !== user.id) {
      throw new HttpError(409, "ACCOUNT_CHANGED", "Akun di perangkat ini sudah berganti. Muat ulang halaman.");
    }
    const result = await mergeProgress(await requireDatabase(), user.id, input, {
      includeSnapshot: input.includeSnapshot ?? true,
    });
    if ("attempts" in result) {
      const { acknowledged, ...progress } = result;
      return apiJson({ acknowledged, progress });
    }
    return apiJson(result);
  } catch (error) {
    return apiError(error, "Progres belum bisa disimpan ke akun. Coba lagi.");
  }
}
