import { z } from "zod";

import { apiError, apiJson } from "@/server/api";
import { deleteAccount } from "@/server/auth/accounts";
import { clearAuthCookie, requireRequestUser } from "@/server/auth/session";
import { requireDatabase } from "@/server/db/client";
import { assertSameOrigin } from "@/server/http";
import { clearMockCookies } from "@/server/mock/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRequestUser();
    z.strictObject({ confirmation: z.literal("HAPUS AKUN") }).parse(await request.json());
    await deleteAccount(await requireDatabase(), user.id);
    const response = apiJson({ ok: true });
    clearAuthCookie(response);
    clearMockCookies(response);
    return response;
  } catch (error) {
    return apiError(error, "Akun belum bisa dihapus");
  }
}
