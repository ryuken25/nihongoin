import { NextResponse } from "next/server";

import { apiJson } from "@/server/api";
import { googleAuthenticationConfigured } from "@/server/auth/config";
import { createOAuthArtifacts, googleAuthorizationUrl, OAUTH_COOKIE_OPTIONS } from "@/server/auth/google";
import { googleRedirectUri, loginAppUrl } from "@/server/auth/origin";
import { getDatabase } from "@/server/db/client";
import { safeInternalPath } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const database = await getDatabase();
    if (!database || !googleAuthenticationConfigured(true)) {
      return apiJson({ code: "GOOGLE_UNAVAILABLE", message: "Login Google belum tersedia" }, 503);
    }
    const artifacts = createOAuthArtifacts();
    const target = googleAuthorizationUrl({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      redirectUri: googleRedirectUri(request),
    }, artifacts);
    const response = NextResponse.redirect(target);
    response.cookies.set("nihongoin_oauth_state", artifacts.state, OAUTH_COOKIE_OPTIONS);
    response.cookies.set("nihongoin_oauth_verifier", artifacts.verifier, OAUTH_COOKIE_OPTIONS);
    response.cookies.set("nihongoin_oauth_nonce", artifacts.nonce, OAUTH_COOKIE_OPTIONS);
    response.cookies.set("nihongoin_oauth_next", safeInternalPath(new URL(request.url).searchParams.get("next")), OAUTH_COOKIE_OPTIONS);
    return response;
  } catch (error) {
    // Alamat ini dibuka langsung di browser, jadi jangan tampilkan JSON mentah.
    console.error("Login Google belum bisa dimulai", error instanceof Error ? error.message : "unknown");
    const url = new URL(request.url);
    const target = new URL("/masuk", loginAppUrl(request) || url.origin);
    target.searchParams.set("error", "google");
    target.searchParams.set("next", safeInternalPath(url.searchParams.get("next")));
    return NextResponse.redirect(target);
  }
}
