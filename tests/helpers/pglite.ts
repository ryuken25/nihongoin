import { PGlite } from "@electric-sql/pglite";

import { migrateDatabase } from "@/server/db/migrate";
import type { DbClient } from "@/server/db/types";

export async function createTestDatabase(): Promise<{ database: DbClient; close: () => Promise<void> }> {
  const pglite = new PGlite();
  const queryAdapter = (client: Pick<PGlite, "query" | "exec">): DbClient => ({
    async query<T>(text: string, params: readonly unknown[] = []) {
      const result = await client.query<T>(text, [...params]);
      return result.rows;
    },
    async exec(text: string) {
      await client.exec(text);
    },
    jsonb(value: unknown) {
      return JSON.stringify(value);
    },
    async transaction<T>(): Promise<T> {
      throw new Error("Transaksi PGlite bersarang tidak didukung");
    },
  });
  const database: DbClient = {
    ...queryAdapter(pglite),
    transaction<T>(work: (client: DbClient) => Promise<T>) {
      return pglite.transaction((transaction) => work(queryAdapter(transaction)));
    },
  };
  await migrateDatabase(database);
  return { database, close: () => pglite.close() };
}
