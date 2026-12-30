import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { safeInternalPath, hashRequestIp, requestIp } from "@/server/http";
import { rateLimitKey } from "@/server/security/rate-limit";

const mocks = vi.hoisted(() => ({
  user: {
    id: "user-id",
    email: "google-response@example.test",
    emailVerified: true,
    googleSub: "jangan-kirim-google-sub",
    createdAt: "2032-01-01T00:00:00.000Z",
  },
  createOAuthArtifacts: vi.fn(),
  completeGoogleLogin: vi.fn(),
  verifyEmailCode: vi.fn(),
}));
const user = mocks.user;
const artifacts = { state: "state", verifier: "verifier", nonce: "nonce" };
const createOAuthArtifacts = mocks.createOAuthArtifacts;

vi.mock("@/server/db/client", () => ({ getDatabase: async () => ({}) }));
vi.mock("@/server/auth/session", () => ({
  readRequestUser: async () => mocks.user,
  currentSessionToken: async () => undefined,
  setAuthCookie: () => undefined,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => name === "nihongoin_oauth_next"
      ? { value: "/aku" }
      : name === "nihongoin_oauth_state"
        ? { value: "state" }
        : name === "nihongoin_oauth_verifier"
          ? { value: "verifier" }
          : name === "nihongoin_oauth_nonce" ? { value: "nonce" } : undefined,
  }),
}));
vi.mock("@/server/auth/google", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/auth/google")>();
  return { ...actual, createOAuthArtifacts: mocks.createOAuthArtifacts, completeGoogleLogin: mocks.completeGoogleLogin };
});
vi.mock("@/server/auth/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/auth/email")>();
  return { ...actual, verifyEmailCode: mocks.verifyEmailCode };
});

import { GET as sessionGet } from "@/app/api/auth/session/route";
import { POST as emailVerifyPost } from "@/app/api/auth/email/verify/route";
import { GET as googleStartGet } from "@/app/api/auth/google/start/route";
import { loginAppUrl } from "@/server/auth/origin";
import { GET as googleCallbackGet } from "@/app/api/auth/google/callback/route";

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "https://app.example/api/auth/google/callback");
  vi.stubEnv("AUTH_SECRET", "response-test-secret-that-is-long-enough");
  vi.stubEnv("EMAIL_MODE", "development");
  createOAuthArtifacts.mockReturnValue(artifacts);
  mocks.completeGoogleLogin.mockResolvedValue({ user, token: "token", expiresAt: "2032-01-02T00:00:00.000Z" });
  mocks.verifyEmailCode.mockResolvedValue({ user, token: "token", expiresAt: "2032-01-02T00:00:00.000Z" });
});

describe("redirect dan respons login", () => {
  const attacks = [
    "/.//evil.com",
    "/x/..//evil.com",
    "/%2e//evil.com",
    "/%2E%2E//evil.com",
    "/\tevil.com",
    "/\nevil.com",
    "/\revil.com",
    "/%09/evil.com",
    "/%0a/evil.com",
    "/%5c%5cevil.com",
    "/\\evil.com",
  ];

  it.each(attacks)("menolak path berbahaya setelah normalisasi: %s", (value) => {
    expect(safeInternalPath(value)).toBe("/aku");
  });

  it("menyimpan tujuan internal yang wajar", () => {
    expect(safeInternalPath("/latihan/sesi?dari=aku#hasil")).toBe("/latihan/sesi?dari=aku#hasil");
  });

  it("memakai path aman pada alur Google start dan email verify", async () => {
    const start = await googleStartGet(new Request("https://app.example/api/auth/google/start?next=/.//evil.com"));
    expect(start.cookies.get("nihongoin_oauth_next")?.value).toBe("/aku");
    const verify = await emailVerifyPost(new Request("https://app.example/api/auth/email/verify", {
      method: "POST",
      headers: { Origin: "https://app.example", "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, code: "123456", next: "/x/..//evil.com" }),
    }));
    expect((await verify.json()).next).toBe("/aku");
  });

  it("tidak mengirim googleSub pada respons sesi maupun login", async () => {
    const session = await sessionGet();
    const login = await emailVerifyPost(new Request("https://app.example/api/auth/email/verify", {
      method: "POST",
      headers: { Origin: "https://app.example", "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, code: "123456", next: "/aku" }),
    }));
    expect((await session.json()).user).not.toHaveProperty("googleSub");
    expect((await login.json()).user).not.toHaveProperty("googleSub");
  });

  it("memakai origin GOOGLE_REDIRECT_URI untuk redirect callback", async () => {
    const response = await googleCallbackGet(new Request("https://internal.example/api/auth/google/callback?code=code&state=state"));
    expect(response.headers.get("location")).toBe("https://app.example/aku");
  });

  it.each(["nihongoin.com", "nihongoin.vercel.app"])("menyelesaikan login Google di alamat awal: %s", async (host) => {
    const headers = { host };
    const start = await googleStartGet(new Request(`https://${host}/api/auth/google/start?next=/aku`, { headers }));
    expect(new URL(start.headers.get("location")!).searchParams.get("redirect_uri")).toBe(`https://${host}/api/auth/google/callback`);
    const done = await googleCallbackGet(new Request(`https://${host}/api/auth/google/callback?code=code&state=state`, { headers }));
    expect(done.headers.get("location")).toBe(`https://${host}/aku`);
    expect(mocks.completeGoogleLogin.mock.lastCall?.[0].config.redirectUri).toBe(`https://${host}/api/auth/google/callback`);
  });

  it("mengabaikan host yang tidak dikenal", async () => {
    const headers = { host: "evil.example", "x-forwarded-host": "nihongoin.com.evil.example" };
    const done = await googleCallbackGet(new Request("https://evil.example/api/auth/google/callback?code=code&state=state", { headers }));
    expect(done.headers.get("location")).toBe("https://app.example/aku");
    expect(loginAppUrl(new Request("https://evil.example/", { headers }))).toBe(process.env.APP_URL);
  });

  it("menangkap kegagalan pada route Google start", async () => {
    createOAuthArtifacts.mockImplementationOnce(() => { throw new Error("random gagal"); });
    const response = await googleStartGet(new Request("https://app.example/api/auth/google/start?next=/ujian"));
    expect(response.status).toBe(307);
    const target = new URL(response.headers.get("location")!);
    expect(target.pathname + target.search).toBe("/masuk?error=google&next=%2Fujian");
  });
});

describe("hash identitas dan proxy", () => {
  it("memakai HMAC AUTH_SECRET untuk email/IP pada batas laju dan laporan", () => {
    const secret = process.env.AUTH_SECRET!;
    expect(rateLimitKey("person@example.test")).toBe(createHmac("sha256", secret).update("nihongoin-rate:person@example.test").digest("hex"));
    expect(hashRequestIp("192.0.2.1")).toBe(createHmac("sha256", secret).update("nihongoin-ip:192.0.2.1").digest("hex"));
  });

  it("mengabaikan forwarded IP kecuali proxy dipercaya", () => {
    const request = new Request("https://app.example", { headers: { "x-forwarded-for": "192.0.2.1, 198.51.100.2", "x-real-ip": "192.0.2.1" } });
    expect(requestIp(request)).toBeNull();
    vi.stubEnv("TRUST_PROXY_HEADERS", "true");
    expect(requestIp(request)).toBe("192.0.2.1");
    expect(requestIp(new Request("https://app.example"))).toBeNull();
  });
});
