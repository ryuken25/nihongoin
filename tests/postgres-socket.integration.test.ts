import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { postgresAdapter } from "@/server/db/client";
import { migrateDatabase } from "@/server/db/migrate";
import type { DbClient } from "@/server/db/types";
import { PostgresMockSessionStore } from "@/server/mock/store";
import {
  applyMockAction,
  createMockSession,
  toPublicMockSession,
  type MockContent,
} from "@/server/mock/service";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import {
  requestEmailCode,
  verifyEmailCode,
  type EmailMessage,
} from "@/server/auth/email";
import { mergeProgress, accountExport } from "@/server/progress";
import { deleteAccount } from "@/server/auth/accounts";

const NOW = new Date("2032-01-01T00:00:00.000Z").getTime();
const SECRET = "socket-test-secret-that-is-long-enough";
let pglite: PGlite;
let server: PGLiteSocketServer;
let sql: ReturnType<typeof postgres>;
let database: DbClient;

beforeAll(async () => {
  pglite = new PGlite();
  server = new PGLiteSocketServer({ db: pglite, host: "127.0.0.1", port: 0, maxConnections: 1 });
  await server.start();
  const port = Number(server.getServerConn().split(":").at(-1));
  sql = postgres({
    host: "127.0.0.1",
    port,
    database: "postgres",
    username: "postgres",
    password: "postgres",
    max: 1,
    idle_timeout: 5,
    connect_timeout: 5,
  });
  database = postgresAdapter(sql);
  await migrateDatabase(database);
}, 30_000);

afterAll(async () => {
  await sql?.end();
  await server?.stop();
  await pglite?.close();
});

function content(exam: "n5" | "jft"): MockContent {
  const directory = path.join(process.cwd(), "content", "mock", exam);
  const questions = (JSON.parse(readFileSync(path.join(directory, "questions.json"), "utf8")) as unknown[])
    .map((item) => questionSchema.parse(item)) as Question[];
  const stimuli = (JSON.parse(readFileSync(path.join(directory, "stimuli.json"), "utf8")) as unknown[])
    .map((item) => stimulusSchema.parse(item)) as Stimulus[];
  return { questions, stimuli };
}

class Sender {
  code = "";
  async send(message: EmailMessage) {
    this.code = /Kode masuk: (\d{6})/.exec(message.text)?.[1] ?? "";
  }
}

describe("driver postgres asli melalui PGlite Socket", () => {
  it("menjalankan migrasi dan simulasi penuh dengan JSONB object", async () => {
    expect((await database.query("SELECT name FROM schema_migrations")).length).toBeGreaterThan(0);
    const store = new PostgresMockSessionStore(database);
    const data = content("n5");
    const session = await createMockSession(store, data, "n5", "socket-owner-n5", "socket-session-n5", NOW);
    const types = await database.query<{ type: string }>("SELECT jsonb_typeof(data) AS type FROM mock_sessions WHERE id = $1", [session.id]);
    expect(types[0]?.type).toBe("object");
    expect((await store.get(session.id))?.id).toBe(session.id);
    await applyMockAction(store, data, session.ownerId, session.id, { type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0 }, NOW + 1000);
    await applyMockAction(store, data, session.ownerId, session.id, { type: "finishSection" }, NOW + 2000);
    await applyMockAction(store, data, session.ownerId, session.id, { type: "finishSection" }, NOW + 3000);
    const submitted = await applyMockAction(store, data, session.ownerId, session.id, { type: "submit", confirm: true }, NOW + 4000);
    expect(toPublicMockSession(submitted, data, NOW + 4000).result?.total).toBe(12);
  });

  it("hanya meloloskan 2 dari 10 audio serentak dengan koneksi max 1", async () => {
    const store = new PostgresMockSessionStore(database);
    const data = content("jft");
    const session = await createMockSession(store, data, "jft", "socket-owner-jft", "socket-session-jft", NOW);
    await applyMockAction(store, data, session.ownerId, session.id, { type: "finishSection" }, NOW + 1000);
    await applyMockAction(store, data, session.ownerId, session.id, { type: "finishSection" }, NOW + 2000);
    const questionId = data.questions[6]!.id;
    const results = await Promise.allSettled(Array.from({ length: 10 }, () =>
      applyMockAction(store, data, session.ownerId, session.id, { type: "playAudio", questionId }, NOW + 3000)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect((await store.get(session.id))?.audioPlays[questionId]).toBe(2);
  });

  it("menjalankan login kode email melalui driver produksi", async () => {
    const sender = new Sender();
    await requestEmailCode({ database, email: "socket@example.test", ip: "socket-ip", secret: SECRET, sender, now: NOW });
    const login = await verifyEmailCode({ database, email: "socket@example.test", code: sender.code, ip: "socket-ip", secret: SECRET, now: NOW + 1000 });
    expect(login.user.email).toBe("socket@example.test");
    expect(login.token.length).toBeGreaterThan(30);
  });

  it("menjalankan sinkron, ekspor, dan hapus akun", async () => {
    const sender = new Sender();
    await requestEmailCode({ database, email: "socket-progress@example.test", ip: "socket-progress-ip", secret: SECRET, sender, now: NOW });
    const login = await verifyEmailCode({ database, email: "socket-progress@example.test", code: sender.code, ip: "socket-progress-ip", secret: SECRET, now: NOW + 1000 });
    await mergeProgress(database, login.user.id, {
      attempts: [{ id: "socket-attempt", sessionId: "socket-practice", questionId: "socket-question", choiceIndex: 0, correct: true, answeredAt: "2032-01-01T00:00:00.000Z", localDate: "2032-01-01" }],
      completedSessions: [{ id: "socket-practice", exam: "n5", total: 1, correct: 1, completedAt: "2032-01-01T00:01:00.000Z", firstPractice: false }],
      savedQuestions: ["socket-question"],
    });
    const exported = await accountExport(database, login.user);
    expect(exported.progress.attempts).toHaveLength(1);
    expect(exported.progress.savedQuestions).toEqual(["socket-question"]);
    await deleteAccount(database, login.user.id);
    expect(await database.query("SELECT id FROM users WHERE id = $1", [login.user.id])).toHaveLength(0);
    expect(await database.query("SELECT id FROM practice_attempts WHERE user_id = $1", [login.user.id])).toHaveLength(0);
  });
});
