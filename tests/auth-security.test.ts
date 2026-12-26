import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { assertOAuthState, verifyGoogleIdToken } from "@/server/auth/google";
import { DevelopmentEmailSender } from "@/server/auth/email";
import { authCapabilities } from "@/server/auth/config";
import { assertSameOrigin, HttpError, safeInternalPath } from "@/server/http";
import { POST as reportPost } from "@/app/api/reports/route";

const config = {
  clientId: "test-client",
  clientSecret: "test-only-client-secret",
  redirectUri: "http://localhost:3100/api/auth/google/callback",
};

function signedGoogleToken(nonce: string): { token: string; jwk: Record<string, unknown> } {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub: "google-user",
    iss: "https://accounts.google.com",
    aud: config.clientId,
    exp: Math.floor(Date.now() / 1000) + 3600,
    nonce,
    email: "google@example.test",
    email_verified: true,
  })).toString("base64url");
  const signature = sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString("base64url");
  return {
    token: `${header}.${payload}.${signature}`,
    jwk: { ...publicKey.export({ format: "jwk" }), kid: "test-key", kty: "RSA" },
  };
}

describe("perlindungan autentikasi dan permintaan", () => {
  it("menolak state OAuth yang salah", () => {
    expect(() => assertOAuthState("state-salah", "state-benar")).toThrowError(expect.objectContaining({ code: "OAUTH_STATE_INVALID" }));
  });

  it("menolak nonce OAuth yang salah setelah verifikasi tanda tangan", async () => {
    const { token, jwk } = signedGoogleToken("nonce-asli");
    const fetchImpl = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
    const promise = verifyGoogleIdToken({ idToken: token, config, expectedNonce: "nonce-salah", fetchImpl: fetchImpl as typeof fetch });
    await expect(promise).rejects.toMatchObject({ code: "OAUTH_NONCE_INVALID" });
  });

  it("menerima nonce dan tanda tangan yang benar", async () => {
    const { token, jwk } = signedGoogleToken("nonce-benar");
    const fetchImpl = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
    await expect(verifyGoogleIdToken({ idToken: token, config, expectedNonce: "nonce-benar", fetchImpl: fetchImpl as typeof fetch })).resolves.toMatchObject({ sub: "google-user", nonce: "nonce-benar" });
  });

  it("menolak tujuan login ke luar dan hanya mempertahankan path internal", () => {
    for (const target of ["https://evil.example", "//evil.example", "/\\evil.example", "\\evil.example"]) {
      expect(safeInternalPath(target)).toBe("/aku");
    }
    expect(safeInternalPath("/belajar?dari=login")).toBe("/belajar?dari=login");
  });

  it("menolak Origin salah sebelum route laporan membaca database", async () => {
    expect(() => assertSameOrigin(new Request("http://localhost/api", { headers: { Origin: "https://evil.example" } }))).toThrowError(HttpError);
    const response = await reportPost(new Request("http://localhost/api/reports", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: "question" }),
    }));
    expect(response.status).toBe(403);
  });

  it("menyembunyikan semua metode jika konfigurasi atau database tidak lengkap", () => {
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("EMAIL_MODE", "development");
    expect(authCapabilities(false)).toEqual({ email: false, google: false });
    vi.stubEnv("NODE_ENV", "production");
    expect(authCapabilities(true)).toEqual({ email: false, google: false });
    expect(() => new DevelopmentEmailSender()).toThrow("tidak boleh aktif");
    vi.unstubAllEnvs();
  });
});
