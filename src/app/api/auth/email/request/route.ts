import { z } from "zod";

import { apiError, apiJson } from "@/server/api";
import { emailAuthenticationConfigured } from "@/server/auth/config";
import {
  configuredEmailSender,
  emailSchema,
  requestEmailCode,
} from "@/server/auth/email";
import { requireAuthSecret } from "@/server/auth/config";
import { loginAppUrl } from "@/server/auth/origin";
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
    const body = z.strictObject({ email: emailSchema, next: z.string().max(500).optional() }).parse(await request.json());
    await requestEmailCode({
      database,
      email: body.email,
      ip: requestIp(request),
      secret: requireAuthSecret(),
      sender: configuredEmailSender(),
      appUrl: loginAppUrl(request),
      next: safeInternalPath(body.next),
    });
    return apiJson({ message: "Email sudah dikirim dan berlaku 10 menit. Belum kelihatan? Cek folder spam." }, 202);
  } catch (error) {
    return apiError(error, "Email belum bisa dikirim");
  }
}
