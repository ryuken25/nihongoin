import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { DbClient } from "@/server/db/types";
import { createTestDatabase } from "./helpers/pglite";
import {
  createAuthSession,
  deleteAccount,
  hashSessionToken,
  upsertEmailUser,
} from "@/server/auth/accounts";
import { createMockSession } from "@/server/mock/service";
import { requestEmailCode, verifyEmailCode, type EmailMessage } from "@/server/auth/email";
import { consumeRateLimit } from "@/server/security/rate-limit";
import { PostgresMockSessionStore } from "@/server/mock/store";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";

let database: DbClient;
let close: () => Promise<void>;
const NOW = Date.parse("2032-02-01T00:00:00.000Z");
const SECRET = "lifecycle-test-secret-that-is-long-enough";

beforeAll(async () => {
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
});
afterAll(async () => close());

class Sender {
  code = "";
  async send(message: EmailMessage) {
    this.code = /Kode masuk: (\d{6})/.exec(message.text)?.[1] ?? "";
  }
}

function mockContent() {
  const directory = path.join(process.cwd(), "content", "mock", "n5");
  const questions = (JSON.parse(readFileSync(path.join(directory, "questions.json"), "utf8")) as unknown[])
    .map((item) => questionSchema.parse(item)) as Question[];
  const stimuli = (JSON.parse(readFileSync(path.join(directory, "stimuli.json"), "utf8")) as unknown[])
    .map((item) => stimulusSchema.parse(item)) as Stimulus[];
  return { questions, stimuli };
}

describe("siklus data akun dan retensi", () => {
  it("menautkan simulasi yang dibuat saat login dan menghapusnya bersama akun", async () => {
    const user = await upsertEmailUser(database, "mock-owner@example.test", NOW);
    const store = new PostgresMockSessionStore(database);
    const session = await createMockSession(store, mockContent(), "n5", "mock-owner-cookie", "mock-owned-by-account", NOW, user.id);
    expect((await database.query<{ user_id: string | null }>("SELECT user_id FROM mock_sessions WHERE id = $1", [session.id]))[0]?.user_id).toBe(user.id);
    await deleteAccount(database, user.id);
    expect(await database.query("SELECT id FROM mock_sessions WHERE id = $1", [session.id])).toHaveLength(0);
  });

  it("membersihkan sesi login, kode, dan batas laju kedaluwarsa", async () => {
    const user = await upsertEmailUser(database, "retention@example.test", NOW);
    const expired = await createAuthSession(database, user.id, NOW - 31 * 24 * 60 * 60 * 1000);
    const valid = await createAuthSession(database, user.id, NOW);
    await database.query(
      `INSERT INTO email_login_codes (id, user_id, email, code_hmac, attempts, expires_at, consumed_at, created_at)
       VALUES ($1, $2, $3, $4, 1, $5, $5, $6)`,
      [randomUUID(), user.id, "old-code@example.test", "hmac", new Date(NOW - 25 * 60 * 60 * 1000).toISOString(), new Date(NOW - 26 * 60 * 60 * 1000).toISOString()],
    );
    await consumeRateLimit(database, "old-rate", "old-key", 10, 60 * 60 * 1000, NOW - 3 * 24 * 60 * 60 * 1000);
    const retention = await import("@/server/security/retention").catch(() => null);
    expect(retention?.cleanupExpiredData).toBeTypeOf("function");
    if (!retention) return;
    await retention.cleanupExpiredData(database, NOW);
    expect(await database.query("SELECT id FROM auth_sessions WHERE token_hash = $1", [hashSessionToken(expired.token)])).toHaveLength(0);
    expect((await database.query("SELECT id FROM auth_sessions WHERE token_hash = $1", [hashSessionToken(valid.token)])).length).toBeGreaterThan(0);
    expect(await database.query("SELECT id FROM email_login_codes WHERE email = $1", ["old-code@example.test"])).toHaveLength(0);
    expect(await database.query("SELECT * FROM rate_limits WHERE bucket = $1", ["old-rate"])).toHaveLength(0);
  });

  it("menghapus batas email jangka pendek tetapi mempertahankan hash harian 48 jam", async () => {
    const user = await upsertEmailUser(database, "delete-rate@example.test", NOW);
    const sender = new Sender();
    await requestEmailCode({ database, email: "delete-rate@example.test", ip: "delete-rate-ip", secret: SECRET, sender, now: NOW });
    const wrong = sender.code === "000000" ? "000001" : "000000";
    await verifyEmailCode({ database, email: "delete-rate@example.test", code: wrong, ip: "delete-rate-ip", secret: SECRET, now: NOW + 1000 }).catch(() => undefined);
    await deleteAccount(database, user.id);
    expect(await database.query("SELECT * FROM rate_limits WHERE bucket = $1", ["email-verify-address"])).toHaveLength(0);
    expect((await database.query("SELECT * FROM rate_limits WHERE bucket = $1", ["email-verify-address-daily"])).length).toBe(1);
  });
});
