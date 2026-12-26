import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

import type { DbClient } from "@/server/db/types";
import { requestEmailCode } from "@/server/auth/email";
import { clearMockCookies } from "@/server/mock/runtime";
import { consumeIpRateLimit } from "@/server/security/rate-limit";
import { createTestDatabase } from "./helpers/pglite";

let database: DbClient;
let close: () => Promise<void>;

beforeAll(async () => {
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
});

afterAll(async () => {
  await close();
  vi.unstubAllEnvs();
});

class Sender {
  async send(): Promise<void> {}
}

describe("perlindungan batas laju, konfigurasi, dan cookie", () => {
  it("IP tak dikenal tidak memakai ember bersama, tetapi batas email tetap ketat", async () => {
    for (let index = 0; index < 25; index += 1) {
      await consumeIpRateLimit(database, "unknown-ip-test", null, 1, 60_000, 1_000_000);
    }
    expect(await database.query("SELECT * FROM rate_limits WHERE bucket = 'unknown-ip-test'")).toHaveLength(0);

    const options = {
      database,
      email: "unknown-ip-email@example.test",
      ip: null,
      secret: "security-test-secret-that-is-long-enough",
      sender: new Sender(),
      now: 1_000_000,
    };
    for (let index = 0; index < 5; index += 1) {
      await requestEmailCode(options);
    }
    await expect(requestEmailCode(options)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("startup production menulis satu peringatan yang jelas", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("TRUST_PROXY_HEADERS", "");
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { register } = await import("@/instrumentation");
    register();
    register();
    expect(warning).toHaveBeenCalledTimes(1);
    expect(warning.mock.calls[0]?.[0]).toContain("TRUST_PROXY_HEADERS=true");
    warning.mockRestore();
  });

  it("kedua cookie simulasi dihapus dengan atribut yang sama amannya", () => {
    const response = NextResponse.json({ ok: true });
    clearMockCookies(response);
    for (const name of ["nihongoin_mock_owner", "nihongoin_mock_session"]) {
      expect(response.cookies.get(name)?.value).toBe("");
      expect(response.cookies.get(name)?.maxAge).toBe(0);
      expect(response.cookies.get(name)?.httpOnly).toBe(true);
      expect(response.cookies.get(name)?.sameSite).toBe("strict");
    }
  });
});
