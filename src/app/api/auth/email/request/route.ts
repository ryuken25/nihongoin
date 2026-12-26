import { z } from "zod";

import { apiError, apiJson } from "@/server/api";
import { emailAuthenticationConfigured } from "@/server/auth/config";
import {
  DevelopmentEmailSender,
  WebhookEmailSender,
  emailSchema,
  requestEmailCode,
} from "@/server/auth/email";
import { requireAuthSecret } from "@/server/auth/config";
import { getDatabase } from "@/server/db/client";
import { assertSameOrigin, requestIp } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const database = await getDatabase();
    if (!database || !emailAuthenticationConfigured(true)) {
      return apiJson({ code: "EMAIL_UNAVAILABLE", message: "Login email belum tersedia" }, 503);
    }
    const body = z.strictObject({ email: emailSchema }).parse(await request.json());
    const sender = process.env.EMAIL_MODE === "development"
      ? new DevelopmentEmailSender()
      : new WebhookEmailSender(process.env.EMAIL_WEBHOOK_URL!, process.env.EMAIL_WEBHOOK_TOKEN!);
    await requestEmailCode({
      database,
      email: body.email,
      ip: requestIp(request),
      secret: requireAuthSecret(),
      sender,
    });
    return apiJson({ message: "Kalau alamat itu bisa dipakai, kode sudah dikirim. Kode berlaku 10 menit." }, 202);
  } catch (error) {
    return apiError(error, "Kode belum bisa dibuat");
  }
}
