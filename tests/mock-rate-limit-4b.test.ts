import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { DbClient } from "@/server/db/types";
import { createTestDatabase } from "./helpers/pglite";

const getDatabase = vi.fn();
vi.mock("@/server/db/client", () => ({ getDatabase: () => getDatabase() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { POST as createMockPost } from "@/app/api/mock/session/route";

let database: DbClient;
let close: () => Promise<void>;

beforeAll(async () => {
  vi.stubEnv("TRUST_PROXY_HEADERS", "true");
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
  getDatabase.mockResolvedValue(database);
});

afterAll(async () => {
  await close();
  vi.unstubAllEnvs();
});

describe("batas laju pembuatan simulasi", () => {
  it("membatasi 20 sesi baru per IP per jam ketika database tersedia", async () => {
    for (let index = 0; index < 20; index += 1) {
      const response = await createMockPost(new Request("http://localhost/api/mock/session", {
        method: "POST",
        headers: { Origin: "http://localhost", "Content-Type": "application/json", "x-forwarded-for": "192.0.2.40" },
        body: JSON.stringify({ exam: "n5" }),
      }));
      expect(response.status).toBe(200);
    }
    const limited = await createMockPost(new Request("http://localhost/api/mock/session", {
      method: "POST",
      headers: { Origin: "http://localhost", "Content-Type": "application/json", "x-forwarded-for": "192.0.2.40" },
      body: JSON.stringify({ exam: "n5" }),
    }));
    expect(limited.status).toBe(429);
  });
});
