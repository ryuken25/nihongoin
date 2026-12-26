import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { DbClient } from "@/server/db/types";
import { createTestDatabase } from "./helpers/pglite";
import { upsertEmailUser } from "@/server/auth/accounts";
import { mergeProgress, readProgress } from "@/server/progress";
import { changeSavedQuestion, progressPayload, progressSyncSchema } from "@/lib/progress";
import { createDefaultGuestState, type GuestState, type PracticeAttempt } from "@/lib/guest";

let database: DbClient;
let close: () => Promise<void>;
const NOW = Date.parse("2032-01-01T00:00:00.000Z");

beforeAll(async () => {
  const test = await createTestDatabase();
  database = test.database;
  close = test.close;
});
afterAll(async () => close());

function counted(database: DbClient, onAttemptInsert: () => void): DbClient {
  return {
    query<T>(text: string, params?: readonly unknown[]) {
      if (text.includes("INSERT INTO practice_attempts")) onAttemptInsert();
      return database.query<T>(text, params);
    },
    exec: (text) => database.exec(text),
    jsonb: (value) => database.jsonb(value),
    transaction: (work) => database.transaction((transaction) => work(counted(transaction, onAttemptInsert))),
  };
}

describe("penghapusan simpanan antarperangkat", () => {
  it("membuat tombstone dari aksi hapus pada state klien", () => {
    const saved = changeSavedQuestion(createDefaultGuestState(), "question-ui", false, "2032-01-01T00:00:00.000Z", "ui-add");
    const removed = changeSavedQuestion(saved, "question-ui", true, "2032-01-02T00:00:00.000Z", "ui-delete");
    expect(removed.savedQuestions).toEqual([]);
    expect(progressPayload(removed).savedQuestionChanges).toEqual([{
      questionId: "question-ui",
      deleted: true,
      updatedAt: "2032-01-02T00:00:00.000Z",
      changeId: "ui-delete",
    }]);
  });

  it("menerapkan tombstone terbaru, aman diulang, dan tidak hidup lagi oleh perangkat lama", async () => {
    const user = await upsertEmailUser(database, "saved-delete@example.test", NOW);
    const addition = {
      attempts: [], completedSessions: [], savedQuestions: ["question-saved"],
    };
    await mergeProgress(database, user.id, addition);
    const deletion = {
      attempts: [],
      completedSessions: [],
      savedQuestions: [],
      savedQuestionChanges: [{
        questionId: "question-saved",
        deleted: true,
        updatedAt: "2032-01-02T00:00:00.000Z",
        changeId: "device-b-delete",
      }],
    } as unknown as typeof addition;
    await mergeProgress(database, user.id, deletion);
    await mergeProgress(database, user.id, deletion);
    await mergeProgress(database, user.id, addition);
    expect((await readProgress(database, user.id)).savedQuestions).toEqual([]);
  });
});

describe("sinkron 6000 percobaan", () => {
  it("mengirim potongan maksimal 500 dan memakai satu insert banyak baris per potongan", async () => {
    const user = await upsertEmailUser(database, "bulk-6000@example.test", NOW);
    const attempts: PracticeAttempt[] = Array.from({ length: 6000 }, (_, index) => ({
      id: `bulk-attempt-${index}`,
      sessionId: `bulk-session-${Math.floor(index / 20)}`,
      questionId: `question-${index % 60}`,
      choiceIndex: index % 4,
      correct: index % 2 === 0,
      answeredAt: new Date(NOW + index * 1000).toISOString(),
      localDate: "2032-01-01",
    }));
    let state = {
      ...createDefaultGuestState(),
      practiceAttempts: attempts,
      syncAcknowledged: { attemptIds: [], sessionIds: [], savedQuestionChanges: {} },
    } as unknown as GuestState;
    let insertCount = 0;
    const counting = counted(database, () => { insertCount += 1; });
    let rounds = 0;
    for (; rounds < 20; rounds += 1) {
      const payload = progressPayload(state);
      if (payload.attempts.length === 0 && payload.completedSessions.length === 0 && payload.savedQuestions.length === 0) break;
      expect(payload.attempts.length).toBeLessThanOrEqual(500);
      const parsed = progressSyncSchema.parse(payload);
      const merge = mergeProgress as unknown as (
        db: DbClient,
        userId: string,
        input: typeof parsed,
        options: { includeSnapshot: boolean },
      ) => Promise<{ acknowledged: { attemptIds: string[]; sessionIds: string[]; savedQuestionChanges: Record<string, string> } }>;
      const result = await merge(counting, user.id, parsed, { includeSnapshot: false });
      const previous = (state as unknown as { syncAcknowledged: { attemptIds: string[]; sessionIds: string[]; savedQuestionChanges: Record<string, string> } }).syncAcknowledged;
      state = {
        ...state,
        syncAcknowledged: {
          attemptIds: [...previous.attemptIds, ...result.acknowledged.attemptIds],
          sessionIds: [...previous.sessionIds, ...result.acknowledged.sessionIds],
          savedQuestionChanges: { ...previous.savedQuestionChanges, ...result.acknowledged.savedQuestionChanges },
        },
      } as unknown as GuestState;
    }
    expect(rounds).toBe(12);
    expect(insertCount).toBe(12);
    expect((await readProgress(database, user.id)).attempts).toHaveLength(6000);
    expect(progressPayload(state).attempts).toHaveLength(0);
  });
});
