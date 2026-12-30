import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { googleAuthenticationConfigured } from "@/server/auth/config";
import { completeGoogleLogin } from "@/server/auth/google";
import { googleRedirectUri } from "@/server/auth/origin";
import { currentSessionToken, setAuthCookie } from "@/server/auth/session";
import { getDatabase } from "@/server/db/client";
import { safeInternalPath } from "@/server/http";
import { OAUTH_COOKIE_OPTIONS } from "@/server/auth/google";

export const dynamic = "force-dynamic";

function clearOAuthCookies(response: NextResponse): void {
  for (const name of ["state", "verifier", "nonce", "next"]) {
    response.cookies.set(`nihongoin_oauth_${name}`, "", { ...OAUTH_COOKIE_OPTIONS, maxAge: 0 });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const jar = await cookies();
  const next = safeInternalPath(jar.get("nihongoin_oauth_next")?.value);
  let callbackOrigin: string | null = null;
  const cancelled = url.searchParams.get("error") === "access_denied";
  try {
    callbackOrigin = new URL(googleRedirectUri(request)).origin;
    const database = await getDatabase();
    if (!database || !googleAuthenticationConfigured(true)) throw new Error("Login Google belum tersedia");
    const result = await completeGoogleLogin({
      database,
      config: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri: googleRedirectUri(request),
      },
      code: url.searchParams.get("code") ?? "",
      state: url.searchParams.get("state") ?? undefined,
      storedState: jar.get("nihongoin_oauth_state")?.value,
      verifier: jar.get("nihongoin_oauth_verifier")?.value,
      nonce: jar.get("nihongoin_oauth_nonce")?.value,
      previousToken: await currentSessionToken(),
    });
    const response = NextResponse.redirect(new URL(next, callbackOrigin));
    setAuthCookie(response, result.token);
    clearOAuthCookies(response);
    return response;
  } catch (error) {
    if (!cancelled) console.error("Login Google gagal", error instanceof Error ? error.message : "unknown");
    const target = new URL("/masuk", callbackOrigin ?? url.origin);
    target.searchParams.set("error", cancelled ? "batal" : "google");
    target.searchParams.set("next", next);
    const response = NextResponse.redirect(target);
    clearOAuthCookies(response);
    return response;
  }
}
