import "server-only";

import type { MockSessionRecord } from "@/lib/mock/types";
import { getDatabase } from "@/server/db/client";
import type { DbClient } from "@/server/db/types";

export type SaveMockSession = (session: MockSessionRecord) => Promise<void>;

export interface MockSessionStore {
  get(id: string): Promise<MockSessionRecord | undefined>;
  put(session: MockSessionRecord, userId?: string): Promise<void>;
  transaction<T>(
    id: string,
    ownerId: string,
    work: (session: MockSessionRecord | undefined, save: SaveMockSession) => Promise<T>,
  ): Promise<T>;
}

function clone(session: MockSessionRecord): MockSessionRecord {
  return structuredClone(session);
}

function decodeSession(value: MockSessionRecord | string): MockSessionRecord {
  // Pulihkan baris yang sempat tersandi dua kali oleh versi 4.0.
  return typeof value === "string" ? JSON.parse(value) as MockSessionRecord : value;
}

export class MemoryMockSessionStore implements MockSessionStore {
  private readonly sessions = new Map<string, MockSessionRecord>();
  private queue: Promise<void> = Promise.resolve();

  async get(id: string): Promise<MockSessionRecord | undefined> {
    const session = this.sessions.get(id);
    return session ? clone(session) : undefined;
  }

  async put(session: MockSessionRecord): Promise<void> {
    this.sessions.set(session.id, clone(session));
  }

  transaction<T>(
    id: string,
    ownerId: string,
    work: (session: MockSessionRecord | undefined, save: SaveMockSession) => Promise<T>,
  ): Promise<T> {
    const run = async () => {
      const current = this.sessions.get(id);
      return work(
        current && current.ownerId === ownerId ? clone(current) : undefined,
        async (session) => { this.sessions.set(session.id, clone(session)); },
      );
    };
    const result = this.queue.then(run, run);
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }
}

export class PostgresMockSessionStore implements MockSessionStore {
  constructor(private readonly source: DbClient | (() => Promise<DbClient | null>)) {}

  private async database(): Promise<DbClient> {
    const database = typeof this.source === "function" ? await this.source() : this.source;
    if (!database) throw new Error("Database simulasi tidak tersedia");
    return database;
  }

  async get(id: string): Promise<MockSessionRecord | undefined> {
    const rows = await (await this.database()).query<{ data: MockSessionRecord | string }>(
      "SELECT data FROM mock_sessions WHERE id = $1",
      [id],
    );
    return rows[0] ? clone(decodeSession(rows[0].data)) : undefined;
  }

  async put(session: MockSessionRecord, userId?: string): Promise<void> {
    const now = new Date().toISOString();
    const database = await this.database();
    await database.query(
      `INSERT INTO mock_sessions (id, owner_id, exam, data, created_at, updated_at, user_id)
       VALUES ($1, $2, $3, $4::jsonb, $5, $5, $6)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at,
         user_id = COALESCE(mock_sessions.user_id, EXCLUDED.user_id)
       WHERE mock_sessions.owner_id = EXCLUDED.owner_id`,
      [session.id, session.ownerId, session.exam, database.jsonb(session), now, userId ?? null],
    );
  }

  async transaction<T>(
    id: string,
    ownerId: string,
    work: (session: MockSessionRecord | undefined, save: SaveMockSession) => Promise<T>,
  ): Promise<T> {
    const database = await this.database();
    return database.transaction(async (transaction) => {
      const rows = await transaction.query<{ data: MockSessionRecord | string }>(
        "SELECT data FROM mock_sessions WHERE id = $1 AND owner_id = $2 FOR UPDATE",
        [id, ownerId],
      );
      const current = rows[0] ? decodeSession(rows[0].data) : undefined;
      return work(current ? clone(current) : undefined, async (session) => {
        const saved = await transaction.query<{ id: string }>(
          `UPDATE mock_sessions SET data = $3::jsonb, updated_at = $4
           WHERE id = $1 AND owner_id = $2 RETURNING id`,
          [session.id, ownerId, database.jsonb(session), new Date().toISOString()],
        );
        if (saved.length !== 1) throw new Error("Sesi simulasi berubah atau tidak ditemukan");
      });
    });
  }
}

declare global {
  var __nihongoinMockStore: MemoryMockSessionStore | undefined;
  var __nihongoinPostgresMockStore: PostgresMockSessionStore | undefined;
}

export function getMockSessionStore(): MockSessionStore | null {
  if (process.env.DATABASE_URL || process.env.DB_CLIENT === "pglite") {
    globalThis.__nihongoinPostgresMockStore ??= new PostgresMockSessionStore(getDatabase);
    return globalThis.__nihongoinPostgresMockStore;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  globalThis.__nihongoinMockStore ??= new MemoryMockSessionStore();
  return globalThis.__nihongoinMockStore;
}
