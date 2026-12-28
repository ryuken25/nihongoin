import { z } from "zod";

import { apiError, apiJson } from "@/server/api";
import { emailAuthenticationConfigured, requireAuthSecret } from "@/server/auth/config";
import { emailSchema, loginLinkSchema, verifyEmailCode, verifyEmailLink } from "@/server/auth/email";
import { currentSessionToken, setAuthCookie } from "@/server/auth/session";
import { toPublicUser } from "@/server/auth/accounts";
import { getDatabase } from "@/server/db/client";
import { assertSameOrigin, requestIp, safeInternalPath } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const database = await getDatabase();
    if (!database || !emailAuthenticationConfigured(true)) {
      return apiJson({ code: "EMAIL_UNAVAILABLE", message: "Login email belum tersedia" }, 503);
    }
    const next = z.string().max(500).optional();
    const body = z.union([
      z.strictObject({ email: emailSchema, code: z.string().regex(/^\d{6}$/), next }),
      z.strictObject({ link: loginLinkSchema, next }),
    ]).parse(await request.json());
    const context = {
      database,
      ip: requestIp(request),
      secret: requireAuthSecret(),
      previousToken: await currentSessionToken(),
    };
    const result = "link" in body
      ? await verifyEmailLink({ ...context, link: body.link })
      : await verifyEmailCode({ ...context, email: body.email, code: body.code });
    const response = apiJson({ user: toPublicUser(result.user), next: safeInternalPath(body.next) });
    setAuthCookie(response, result.token);
    return response;
  } catch (error) {
    return apiError(error, "Kode belum bisa diperiksa");
  }
}
