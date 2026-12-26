import postgres from "postgres";

import { migrateDatabase } from "@/server/db/migrate";
import type { DbClient } from "@/server/db/types";

type PostgresClient = ReturnType<typeof postgres>;

function postgresQueryAdapter(sql: Pick<PostgresClient, "unsafe">): DbClient {
  return {
    async query<T>(text: string, params: readonly unknown[] = []) {
      const rows = await sql.unsafe(text, [...params] as never[]);
      return Array.from(rows) as T[];
    },
    async exec(text: string) {
      await sql.unsafe(text, [], { simple: true });
    },
    jsonb(value: unknown) {
      // postgres.js sudah memiliki serializer JSON untuk parameter ::jsonb.
      return value;
    },
    async transaction<T>(): Promise<T> {
      throw new Error("Transaksi Postgres bersarang tidak didukung");
    },
  };
}

export function postgresAdapter(sql: PostgresClient): DbClient {
  return {
    ...postgresQueryAdapter(sql),
    transaction<T>(work: (client: DbClient) => Promise<T>) {
      return sql.begin((transaction) => work(postgresQueryAdapter(transaction)));
    },
  };
}

declare global {
  var __nihongoinDatabase: Promise<DbClient | null> | undefined;
}

async function createDatabase(): Promise<DbClient | null> {
  if (process.env.DB_CLIENT === "pglite") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("PGlite hanya boleh dipakai untuk development dan test");
    }
    const { PGlite } = await import("@electric-sql/pglite");
    const pglite = new PGlite(process.env.PGLITE_PATH || undefined);
    const queryAdapter = (client: Pick<InstanceType<typeof PGlite>, "query" | "exec">): DbClient => ({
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
    const adapter: DbClient = {
      ...queryAdapter(pglite),
      transaction<T>(work: (client: DbClient) => Promise<T>) {
        return pglite.transaction((transaction) => work(queryAdapter(transaction)));
      },
    };
    await migrateDatabase(adapter);
    return adapter;
  }
  if (!process.env.DATABASE_URL) return null;
  return postgresAdapter(postgres(process.env.DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  }));
}

export async function getDatabase(): Promise<DbClient | null> {
  const pending = globalThis.__nihongoinDatabase ?? createDatabase();
  globalThis.__nihongoinDatabase = pending;
  try {
    return await pending;
  } catch (error) {
    if (globalThis.__nihongoinDatabase === pending) globalThis.__nihongoinDatabase = undefined;
    throw error;
  }
}

export async function requireDatabase(): Promise<DbClient> {
  const database = await getDatabase();
  if (!database) throw new Error("Database belum dihubungkan");
  return database;
}
