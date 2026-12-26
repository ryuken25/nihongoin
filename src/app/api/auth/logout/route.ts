import { apiError, apiJson } from "@/server/api";
import { deleteSession } from "@/server/auth/accounts";
import { clearAuthCookie, currentSessionToken } from "@/server/auth/session";
import { getDatabase } from "@/server/db/client";
import { assertSameOrigin } from "@/server/http";
import { clearMockCookies } from "@/server/mock/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const database = await getDatabase();
    if (database) await deleteSession(database, await currentSessionToken());
    const response = apiJson({ ok: true });
    clearAuthCookie(response);
    clearMockCookies(response);
    return response;
  } catch (error) {
    return apiError(error, "Keluar belum berhasil");
  }
}
