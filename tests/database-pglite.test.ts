import { generateKeyPairSync, sign } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { DbClient } from "@/server/db/types";
import { createTestDatabase } from "./helpers/pglite";
import { PostgresMockSessionStore } from "@/server/mock/store";
import {
  applyMockAction,
  createMockSession,
  toPublicMockSession,
  MockRuleError,
} from "@/server/mock/service";
import {
  createAuthSession,
  deleteAccount,
  hashSessionToken,
  upsertEmailUser,
  userForSessionToken,
} from "@/server/auth/accounts";
import {
  requestEmailCode,
  verifyEmailLink,
  verifyEmailCode,
  type EmailMessage,
} from "@/server/auth/email";
import { HttpError } from "@/server/http";
import { consumeRateLimit } from "@/server/security/rate-limit";
import {
  accountExport,
  insertQuestionReport,
  mergeProgress,
  readProgress,
} from "@/server/progress";
import { deriveProgress, type ProgressSyncInput } from "@/lib/progress";
import { completeGoogleLogin } from "@/server/auth/google";
import { mockContent } from "./fixtures/mock-content";

const NOW = new Date("2031-01-01T00:00:00.000Z").getTime();
const SECRET = "test-only-secret-that-is-long-enough";
let database: DbClient;
let close: () => Promise<void>;

beforeAll(async () => {
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
});

afterAll(async () => {
  await close();
});

class CaptureSender {
  readonly messages: EmailMessage[] = [];
  async send(message: EmailMessage) {
    this.messages.push(message);
  }
  get code(): string {
    const message = this.messages.at(-1);
    const code = message ? /Kode masuk: (\d{6})/.exec(message.text)?.[1] : undefined;
    if (!code) throw new Error("Kode tidak ditangkap");
    return code;
  }
}

async function googleLogin(email: string, verified: boolean, sub: string) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const nonce = `nonce-${sub}`;
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: `key-${sub}` })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    sub,
    iss: "https://accounts.google.com",
    aud: "test-client",
    exp: Math.floor((NOW + 60_000) / 1000),
    nonce,
    email,
    email_verified: verified,
  })).toString("base64url");
  const idToken = `${header}.${payload}.${sign("RSA-SHA256", Buffer.from(`${header}.${payload}`), privateKey).toString("base64url")}`;
  const fetchImpl = async (input: string | URL | Request) => {
    if (String(input).includes("/token")) {
      return new Response(JSON.stringify({ id_token: idToken }), { status: 200 });
    }
    return new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: `key-${sub}`, kty: "RSA" }] }), { status: 200 });
  };
  return completeGoogleLogin({
    database,
    config: { clientId: "test-client", clientSecret: "test-only", redirectUri: "http://localhost/callback" },
    code: "authorization-code",
    state: "state",
    storedState: "state",
    verifier: "verifier",
    nonce,
    now: NOW,
    fetchImpl: fetchImpl as typeof fetch,
  });
}

async function expectHttpCode(promise: Promise<unknown>, code: string) {
  const error = await promise.catch((cause: unknown) => cause);
  expect(error).toBeInstanceOf(HttpError);
  expect((error as HttpError).code).toBe(code);
  return error as HttpError;
}

describe("Postgres lewat SQL asli di PGlite", () => {
  it("mengunci mutasi sehingga hanya 2 dari 10 permintaan audio serentak yang lolos", async () => {
    const store = new PostgresMockSessionStore(database);
    const content = mockContent("jft");
    const session = await createMockSession(store, content, "jft", "owner-concurrent", "session-concurrent", NOW);
    for (let index = 0; index < 2; index += 1) {
      await applyMockAction(store, content, "owner-concurrent", session.id, { type: "finishSection" }, NOW + 1000);
    }
    const questionId = content.questions[6]!.id;
    const results = await Promise.allSettled(Array.from({ length: 10 }, () =>
      applyMockAction(store, content, "owner-concurrent", session.id, { type: "playAudio", questionId }, NOW + 2000)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    const rejected = results.filter((result) => result.status === "rejected");
    expect(rejected).toHaveLength(8);
    for (const result of rejected) {
      expect((result as PromiseRejectedResult).reason).toBeInstanceOf(MockRuleError);
      expect(((result as PromiseRejectedResult).reason as MockRuleError).code).toBe("AUDIO_LIMIT");
    }
    expect((await store.get(session.id))?.audioPlays[questionId]).toBe(2);
  });

  it("tidak membocorkan ID sesi atau kunci sebelum dikumpulkan dengan store Postgres", async () => {
    const store = new PostgresMockSessionStore(database);
    const content = mockContent("n5");
    const created = await createMockSession(store, content, "n5", "owner-secret", "session-secret", NOW);
    const stored = await store.get(created.id);
    const view = toPublicMockSession(stored!, content, NOW);
    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain(created.id);
    expect(view).not.toHaveProperty("sessionId");
    for (const forbidden of ["answerIndex", "correctOrder", "explanation", "whyWrong", "evidence", "script", "TRANSKRIP_UNIK_"]) {
      expect(serialized).not.toContain(forbidden);
    }
  });
});

describe("penggabungan identitas Google", () => {
  it("hanya menggabung akun email jika Google menyatakan email terverifikasi", async () => {
    const existing = await upsertEmailUser(database, "verified-merge@example.test", NOW);
    const unverified = await googleLogin("verified-merge@example.test", false, "google-unverified");
    expect(unverified.user.id).not.toBe(existing.id);
    expect(unverified.user.email).toBeNull();
    expect((await database.query<{ google_sub: string | null }>("SELECT google_sub FROM users WHERE id = $1", [existing.id]))[0]?.google_sub).toBeNull();
    const verified = await googleLogin("verified-merge@example.test", true, "google-verified");
    expect(verified.user.id).toBe(existing.id);
    expect(verified.user.googleSub).toBe("google-verified");
  });

  it("menolak mengganti google_sub yang sudah berbeda pada akun email", async () => {
    const existing = await upsertEmailUser(database, "google-conflict@example.test", NOW);
    const first = await googleLogin("google-conflict@example.test", true, "google-first");
    expect(first.user.id).toBe(existing.id);
    await expect(googleLogin("google-conflict@example.test", true, "google-second")).rejects.toMatchObject({ code: "OAUTH_ACCOUNT_CONFLICT" });
    expect((await database.query<{ google_sub: string | null }>("SELECT google_sub FROM users WHERE id = $1", [existing.id]))[0]?.google_sub).toBe("google-first");
  });
});

describe("kode email dan batas laju", () => {
  it("mencatat batas verifikasi per email untuk jendela pendek dan harian", async () => {
    const sender = new CaptureSender();
    await requestEmailCode({ database, email: "verify-limits@example.test", ip: "verify-limits-ip", secret: SECRET, sender, now: NOW });
    await expectHttpCode(verifyEmailCode({ database, email: "verify-limits@example.test", code: "999999", ip: "verify-limits-ip", secret: SECRET, now: NOW + 1000 }), "CODE_INVALID");
    const buckets = (await database.query<{ bucket: string }>("SELECT DISTINCT bucket FROM rate_limits")).map((row) => row.bucket);
    expect(buckets).toContain("email-verify-address");
    expect(buckets).toContain("email-verify-address-daily");
  });

  it("menolak kode kedaluwarsa", async () => {
    const sender = new CaptureSender();
    await requestEmailCode({ database, email: "expired@example.test", ip: "ip-expired", secret: SECRET, sender, now: NOW });
    await expectHttpCode(verifyEmailCode({ database, email: "expired@example.test", code: sender.code, ip: "ip-expired", secret: SECRET, now: NOW + 10 * 60 * 1000 }), "CODE_EXPIRED");
  });

  it("menolak kode yang dipakai dua kali dan hanya menyimpan hash sesi", async () => {
    const sender = new CaptureSender();
    await requestEmailCode({ database, email: "once@example.test", ip: "ip-once", secret: SECRET, sender, now: NOW });
    const login = await verifyEmailCode({ database, email: "once@example.test", code: sender.code, ip: "ip-once", secret: SECRET, now: NOW + 1000 });
    expect(login.token).not.toBe(hashSessionToken(login.token));
    const sessions = await database.query<{ token_hash: string }>("SELECT token_hash FROM auth_sessions WHERE token_hash = $1", [hashSessionToken(login.token)]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.token_hash).not.toContain(login.token);
    await expectHttpCode(verifyEmailCode({ database, email: "once@example.test", code: sender.code, ip: "ip-once", secret: SECRET, now: NOW + 2000 }), "CODE_USED");
    const codes = await database.query<{ code_hmac: string }>("SELECT code_hmac FROM email_login_codes WHERE email = $1", ["once@example.test"]);
    expect(codes[0]!.code_hmac).not.toContain(sender.code);
  });

  it("masuk lewat tautan email sekali saja dan menolak tautan lama", async () => {
    const texts: string[] = [];
    const sender = { send: async (message: { text: string }) => { texts.push(message.text); } };
    const request = (now: number) => requestEmailCode({ database, email: "link@example.test", ip: "ip-link", secret: SECRET, sender, appUrl: "https://app.example", next: "/belajar", now });
    await request(NOW);
    await request(NOW + 1000);
    const links = texts.map((text) => new URL(/https:\S+/.exec(text)![0]));
    expect(links[1]!.pathname + links[1]!.search).toBe("/masuk?next=%2Fbelajar");
    const [old, latest] = links.map((url) => new URLSearchParams(url.hash.slice(1)).get("tautan")!) as [string, string];
    await expectHttpCode(verifyEmailLink({ database, link: old, ip: "ip-link", secret: SECRET, now: NOW + 2000 }), "LINK_REPLACED");
    const login = await verifyEmailLink({ database, link: latest, ip: "ip-link", secret: SECRET, now: NOW + 3000 });
    expect(login.user.email).toBe("link@example.test");
    await expectHttpCode(verifyEmailLink({ database, link: latest, ip: "ip-link", secret: SECRET, now: NOW + 4000 }), "CODE_USED");
  });

  it("tautan email tetap bisa dipakai walau orang lain menebak kodenya berkali-kali", async () => {
    const texts: string[] = [];
    const sender = { send: async (message: { text: string }) => { texts.push(message.text); } };
    await requestEmailCode({ database, email: "terkunci@example.test", ip: "ip-asli", secret: SECRET, sender, appUrl: "https://app.example", now: NOW });
    const code = /Kode masuk: (\d{6})/.exec(texts[0]!)![1]!;
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, "0");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expectHttpCode(verifyEmailCode({ database, email: "terkunci@example.test", code: wrong, ip: "ip-lain", secret: SECRET, now: NOW + 1000 + attempt }), "CODE_INVALID");
    }
    await expectHttpCode(verifyEmailCode({ database, email: "terkunci@example.test", code, ip: "ip-asli", secret: SECRET, now: NOW + 2000 }), "CODE_ATTEMPTS_EXCEEDED");
    const link = new URLSearchParams(new URL(/https:\S+/.exec(texts[0]!)![0]).hash.slice(1)).get("tautan")!;
    const login = await verifyEmailLink({ database, link, ip: "ip-asli", secret: SECRET, now: NOW + 3000 });
    expect(login.user.email).toBe("terkunci@example.test");
  });

  it("memberi tahu kalau email gagal dikirim", async () => {
    const sender = { send: async () => { throw new Error("gagal"); } };
    await expectHttpCode(requestEmailCode({ database, email: "gagal@example.test", ip: "ip-gagal", secret: SECRET, sender, now: NOW }), "EMAIL_SEND_FAILED");
  });

  it("menyimpan lima kegagalan dan menolak percobaan keenam", async () => {
    const sender = new CaptureSender();
    await requestEmailCode({ database, email: "attempts@example.test", ip: "ip-attempts", secret: SECRET, sender, now: NOW });
    const wrong = String((Number(sender.code) + 1) % 1_000_000).padStart(6, "0");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expectHttpCode(verifyEmailCode({ database, email: "attempts@example.test", code: wrong, ip: "ip-attempts", secret: SECRET, now: NOW + 1000 + attempt }), "CODE_INVALID");
    }
    expect((await database.query<{ attempts: number }>("SELECT attempts FROM email_login_codes WHERE email = $1", ["attempts@example.test"]))[0]?.attempts).toBe(5);
    const error = await expectHttpCode(verifyEmailCode({ database, email: "attempts@example.test", code: sender.code, ip: "ip-attempts", secret: SECRET, now: NOW + 2000 }), "CODE_ATTEMPTS_EXCEEDED");
    expect(error.status).toBe(429);
    expect((await database.query<{ attempts: number }>("SELECT attempts FROM email_login_codes WHERE email = $1", ["attempts@example.test"]))[0]?.attempts).toBe(5);
  });

  it("membatasi permintaan per email dan laporan per IP di database", async () => {
    const sender = new CaptureSender();
    for (let index = 0; index < 5; index += 1) {
      await requestEmailCode({ database, email: "limited@example.test", ip: `ip-${index}`, secret: SECRET, sender, now: NOW });
    }
    await expectHttpCode(requestEmailCode({ database, email: "limited@example.test", ip: "ip-other", secret: SECRET, sender, now: NOW }), "RATE_LIMITED");
    for (let index = 0; index < 10; index += 1) {
      await consumeRateLimit(database, "test-report", "same-ip", 10, 60 * 60 * 1000, NOW);
    }
    await expectHttpCode(consumeRateLimit(database, "test-report", "same-ip", 10, 60 * 60 * 1000, NOW), "RATE_LIMITED");
  });
});

function inputFor(device: string, attempts: ProgressSyncInput["attempts"]): ProgressSyncInput {
  return {
    attempts,
    completedSessions: [{
      id: `session-${device}`,
      exam: "n5",
      total: attempts.length,
      correct: attempts.filter((attempt) => attempt.correct).length,
      completedAt: "2031-01-03T00:00:00.000Z",
      firstPractice: false,
    }],
    savedQuestions: [`question-${device}`],
  };
}

describe("akun peninjau toko aplikasi", () => {
  const email = "peninjau@example.test";
  const verify = (code: string, target = email) => verifyEmailCode({ database, email: target, code, ip: null, secret: SECRET, now: NOW });

  afterEach(() => vi.unstubAllEnvs());

  it("memakai kode tetap berkali-kali tanpa mengirim email", async () => {
    vi.stubEnv("REVIEW_EMAIL", email);
    vi.stubEnv("REVIEW_CODE", "482915");
    const send = vi.fn();
    for (let index = 0; index < 8; index += 1) {
      await requestEmailCode({ database, email, ip: null, secret: SECRET, sender: { send }, now: NOW });
    }
    expect(send).not.toHaveBeenCalled();
    const first = await verify("482915");
    const second = await verify("482915");
    expect(second.user.id).toBe(first.user.id);
    expect(second.token).not.toBe(first.token);
    await expectHttpCode(verify("000000"), "CODE_INVALID");
    await expectHttpCode(verify("482915", "orang-lain@example.test"), "CODE_INVALID");
  });

  it("mati kalau pengaturannya kosong", async () => {
    vi.stubEnv("REVIEW_EMAIL", "");
    vi.stubEnv("REVIEW_CODE", "");
    await expectHttpCode(verify("482915"), "CODE_INVALID");
  });
});

describe("progres akun, isolasi, dan penghapusan", () => {
  it("menggabungkan dua kali dan dari dua perangkat lalu menghitung ulang jadwal", async () => {
    const user = await upsertEmailUser(database, "merge@example.test", NOW);
    const first = inputFor("one", [
      { id: "attempt-one", sessionId: "session-one", questionId: "question-shared", choiceIndex: 0, correct: false, answeredAt: "2031-01-01T01:00:00.000Z", localDate: "2031-01-01" },
      { id: "attempt-two", sessionId: "session-one", questionId: "question-shared", choiceIndex: 1, correct: true, answeredAt: "2031-01-02T01:00:00.000Z", localDate: "2031-01-02" },
    ]);
    const second = inputFor("two", [
      { id: "attempt-three", sessionId: "session-two", questionId: "question-shared", choiceIndex: 1, correct: true, answeredAt: "2031-01-03T01:00:00.000Z", localDate: "2031-01-03" },
    ]);
    await mergeProgress(database, user.id, first);
    await mergeProgress(database, user.id, first);
    const merged = await mergeProgress(database, user.id, second);
    expect(merged.attempts).toHaveLength(3);
    expect(merged.completedSessions).toHaveLength(2);
    expect(merged.savedQuestions).toEqual(["question-one", "question-two"]);
    expect(deriveProgress(merged.attempts).reviews["question-shared"]).toMatchObject({ stage: 2, dueDate: "2031-01-10", correctCount: 2, wrongCount: 1 });
  });

  it("membuat token baru saat login dan tidak membiarkan pengguna A membaca data B", async () => {
    const a = await upsertEmailUser(database, "user-a@example.test", NOW);
    const b = await upsertEmailUser(database, "user-b@example.test", NOW);
    const first = await createAuthSession(database, a.id, NOW);
    const second = await createAuthSession(database, a.id, NOW + 1000, first.token);
    expect(await userForSessionToken(database, first.token, NOW + 2000)).toBeNull();
    expect((await userForSessionToken(database, second.token, NOW + 2000))?.id).toBe(a.id);
    await mergeProgress(database, a.id, inputFor("a", [{ id: "same-attempt", sessionId: "session-a", questionId: "question-a", choiceIndex: 0, correct: true, answeredAt: "2031-01-01T00:00:00.000Z", localDate: "2031-01-01" }]));
    await mergeProgress(database, b.id, inputFor("b", [{ id: "same-attempt", sessionId: "session-b", questionId: "question-b", choiceIndex: 1, correct: false, answeredAt: "2031-01-01T00:00:00.000Z", localDate: "2031-01-01" }]));
    await insertQuestionReport({ database, userId: b.id, questionId: "question-b", createdAt: new Date(NOW).toISOString(), ipHash: "hash-b" });
    const exportedA = await accountExport(database, a);
    expect(JSON.stringify(exportedA)).toContain("question-a");
    expect(JSON.stringify(exportedA)).not.toContain("question-b");
    expect((await readProgress(database, b.id)).attempts[0]?.questionId).toBe("question-b");
  });

  it("menghapus semua baris milik pengguna dan membiarkan pengguna lain", async () => {
    const user = await upsertEmailUser(database, "delete@example.test", NOW);
    const other = await upsertEmailUser(database, "keep@example.test", NOW);
    await mergeProgress(database, user.id, inputFor("delete", [{ id: "delete-attempt", sessionId: "session-delete", questionId: "question-delete", choiceIndex: 0, correct: false, answeredAt: "2031-01-01T00:00:00.000Z", localDate: "2031-01-01" }]));
    await mergeProgress(database, other.id, inputFor("keep", [{ id: "keep-attempt", sessionId: "session-keep", questionId: "question-keep", choiceIndex: 0, correct: true, answeredAt: "2031-01-01T00:00:00.000Z", localDate: "2031-01-01" }]));
    const login = await createAuthSession(database, user.id, NOW);
    expect(login.token).toBeTruthy();
    await insertQuestionReport({ database, userId: user.id, questionId: "question-delete", createdAt: new Date(NOW).toISOString(), ipHash: "hash-delete" });
    await insertQuestionReport({ database, userId: other.id, questionId: "question-keep", createdAt: new Date(NOW).toISOString(), ipHash: "hash-keep" });
    const sender = new CaptureSender();
    await requestEmailCode({ database, email: "delete@example.test", ip: "ip-delete", secret: SECRET, sender, now: NOW });
    // Kode dapat dibuat sebelum akun email dan Google digabung, sehingga user_id masih kosong.
    await database.query("UPDATE email_login_codes SET user_id = NULL WHERE email = $1", ["delete@example.test"]);
    await deleteAccount(database, user.id);
    for (const table of ["auth_sessions", "email_login_codes", "question_reports", "practice_attempts", "practice_sessions", "saved_questions"]) {
      const rows = await database.query<{ count: number | string }>(`SELECT count(*)::int AS count FROM ${table} WHERE user_id = $1`, [user.id]);
      expect(Number(rows[0]?.count)).toBe(0);
    }
    expect(await database.query("SELECT id FROM users WHERE id = $1", [user.id])).toHaveLength(0);
    expect(await database.query("SELECT id FROM email_login_codes WHERE email = $1", ["delete@example.test"])).toHaveLength(0);
    expect((await readProgress(database, other.id)).attempts).toHaveLength(1);
    expect(await database.query("SELECT id FROM question_reports WHERE user_id = $1", [other.id])).toHaveLength(1);
  });
});
