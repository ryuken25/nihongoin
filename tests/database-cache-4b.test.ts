import { afterEach, describe, expect, it, vi } from "vitest";

import { getDatabase } from "@/server/db/client";

afterEach(() => {
  globalThis.__nihongoinDatabase = undefined;
  vi.unstubAllEnvs();
});

describe("cache koneksi database", () => {
  it("mengosongkan promise yang gagal agar percobaan berikutnya dapat pulih", async () => {
    globalThis.__nihongoinDatabase = undefined;
    vi.stubEnv("DB_CLIENT", "pglite");
    vi.stubEnv("NODE_ENV", "production");
    await expect(getDatabase()).rejects.toThrow("PGlite hanya boleh");
    vi.stubEnv("DB_CLIENT", "");
    vi.stubEnv("NODE_ENV", "test");
    await expect(getDatabase()).resolves.toBeNull();
  });
});
