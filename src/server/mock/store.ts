import "server-only";

import type { MockSessionRecord } from "@/lib/mock/types";

export interface MockSessionStore {
  get(id: string): Promise<MockSessionRecord | undefined>;
  put(session: MockSessionRecord): Promise<void>;
}

function clone(session: MockSessionRecord): MockSessionRecord {
  return structuredClone(session);
}

export class MemoryMockSessionStore implements MockSessionStore {
  private readonly sessions = new Map<string, MockSessionRecord>();

  async get(id: string): Promise<MockSessionRecord | undefined> {
    const session = this.sessions.get(id);
    return session ? clone(session) : undefined;
  }

  async put(session: MockSessionRecord): Promise<void> {
    this.sessions.set(session.id, clone(session));
  }
}

declare global {
  var __nihongoinMockStore: MemoryMockSessionStore | undefined;
}

export function getMockSessionStore(): MockSessionStore | null {
  if (process.env.NODE_ENV === "production") {
    // Jangan jatuh ke memori di production.
    return null;
  }
  globalThis.__nihongoinMockStore ??= new MemoryMockSessionStore();
  return globalThis.__nihongoinMockStore;
}
