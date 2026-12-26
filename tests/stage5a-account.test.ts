import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { upsertEmailUser, type UserRecord } from "@/server/auth/accounts";
import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import type { MockHistoryEntry } from "@/lib/guest";
import { localOnlyMockHistory } from "@/lib/mock/history";
import { accountMockExport, accountMockHistory } from "@/server/mock/history";
import {
  applyMockAction,
  createMockSession,
  loadOwnedSession,
  type MockContent,
} from "@/server/mock/service";
import { PostgresMockSessionStore } from "@/server/mock/store";
import type { DbClient } from "@/server/db/types";
import { createTestDatabase } from "./helpers/pglite";

const NOW = Date.parse("2032-03-01T00:00:00.000Z");
let database: DbClient;
let close: () => Promise<void>;
let userA: UserRecord;
let userB: UserRecord;
let userC: UserRecord;

function content(): MockContent {
  const directory = path.join(process.cwd(), "content", "mock", "n5");
  const questions = (JSON.parse(readFileSync(path.join(directory, "questions.json"), "utf8")) as unknown[])
    .map((item) => questionSchema.parse(item)) as Question[];
  const stimuli = (JSON.parse(readFileSync(path.join(directory, "stimuli.json"), "utf8")) as unknown[])
    .map((item) => stimulusSchema.parse(item)) as Stimulus[];
  return { questions, stimuli };
}

beforeAll(async () => {
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
  userA = await upsertEmailUser(database, "stage5a-a@example.test", NOW);
  userB = await upsertEmailUser(database, "stage5a-b@example.test", NOW);
  userC = await upsertEmailUser(database, "stage5a-c@example.test", NOW);
});

afterAll(async () => close());

describe("kepemilikan, riwayat, dan ekspor simulasi akun", () => {
  it("cookie pemilik lama tidak mengalahkan user_id pada GET maupun PATCH", async () => {
    const store = new PostgresMockSessionStore(database);
    const session = await createMockSession(store, content(), "n5", "owner-a", "stage5a-owned-a", NOW, userA.id);
    await expect(loadOwnedSession(store, content(), "owner-a", session.id, NOW, userB.id))
      .rejects.toMatchObject({ code: "SESSION_NOT_FOUND", status: 404 });
    await expect(applyMockAction(store, content(), "owner-a", session.id, {
      type: "answer",
      questionId: session.questionIds[0]!,
      choiceIndex: 0,
    }, NOW, userB.id)).rejects.toMatchObject({ code: "SESSION_NOT_FOUND", status: 404 });
    await expect(loadOwnedSession(store, content(), "owner-a", session.id, NOW, userA.id))
      .resolves.toMatchObject({ id: session.id });

    const guest = await createMockSession(store, content(), "n5", "owner-guest", "stage5a-guest", NOW);
    await expect(loadOwnedSession(store, content(), "owner-guest", guest.id, NOW))
      .resolves.toMatchObject({ id: guest.id, userId: null });
  });

  it("riwayat hanya berisi yang dikumpulkan, menyelesaikan yang kedaluwarsa, dan ekspor bersih", async () => {
    const store = new PostgresMockSessionStore(database);
    const submitted = await createMockSession(store, content(), "n5", "owner-history-1", "stage5a-history-submitted", NOW, userC.id);
    submitted.answers[submitted.questionIds[0]!] = { choiceIndex: 0, answeredAt: NOW + 1000 };
    submitted.status = "submitted";
    submitted.submittedAt = NOW + 2000;
    await store.put(submitted, userC.id);
    await createMockSession(store, content(), "n5", "owner-history-2", "stage5a-history-active", NOW, userC.id);
    await createMockSession(store, content(), "n5", "owner-history-3", "stage5a-history-expired", NOW, userC.id);
    await createMockSession(store, content(), "n5", "owner-history-b", "stage5a-history-other-user", NOW, userB.id);

    const early = await accountMockHistory(database, userC.id, NOW + 3000);
    expect(early.map((entry) => entry.id)).toEqual([`mock-n5-${NOW}`]);
    expect(early[0]).toMatchObject({ correct: 1, total: 12, completedAt: new Date(NOW + 2000).toISOString() });
    expect(JSON.stringify(early)).not.toContain("stage5a-history-submitted");
    expect(JSON.stringify(early)).not.toContain("answerIndex");

    const settled = await accountMockHistory(database, userC.id, NOW + 10_000_000);
    expect(settled).toHaveLength(3);
    expect(settled.every((entry) => entry.completedAt !== "")).toBe(true);
    const exported = await accountMockExport(database, userC.id, NOW + 10_000_000);
    expect(exported).toHaveLength(3);
    expect(exported.every((entry) => entry.answers.length === 12)).toBe(true);
    expect(exported.filter((entry) => entry.result !== null)).toHaveLength(3);
    const raw = JSON.stringify(exported);
    for (const forbidden of [
      "ownerId", "owner_id", "userId", "user_id", "sessionId", "session_id",
      "stage5a-owned-a", "stage5a-history-submitted", "stage5a-history-active",
      "stage5a-history-expired", "answerIndex", "correctOrder", "hash",
    ]) {
      expect(raw).not.toContain(forbidden);
    }
  });

  it("membedakan riwayat lokal yang belum ada di server untuk konfirmasi keluar", () => {
    const entry = (id: string): MockHistoryEntry => ({
      id,
      exam: "n5",
      total: 12,
      correct: 10,
      completedAt: "2032-03-01T00:00:00.000Z",
      percentage: 83,
      focusAreas: [],
      sectionPercentages: [],
    });
    expect(localOnlyMockHistory([entry("local"), entry("server")], [entry("server")]))
      .toEqual([entry("local")]);
  });
});
