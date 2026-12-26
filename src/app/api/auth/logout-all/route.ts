import { apiError, apiJson } from "@/server/api";
import { deleteAllSessions } from "@/server/auth/accounts";
import { clearAuthCookie, requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { assertSameOrigin } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRequestUser();
    await deleteAllSessions(await requireDatabase(), user.id);
    const response = apiJson({ ok: true });
    clearAuthCookie(response);
    return response;
  } catch (error) {
    return apiError(error, "Keluar dari semua perangkat belum berhasil");
  }
}
