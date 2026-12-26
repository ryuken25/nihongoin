import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import type { DbClient } from "@/server/db/types";

export async function migrateDatabase(
  database: DbClient,
  root = process.cwd(),
): Promise<string[]> {
  const directory = path.join(root, "db", "migrations");
  const files = (await readdir(directory))
    .filter((file) => /^\d+_[a-z0-9_-]+\.sql$/.test(file))
    .sort();
  await database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL
    )
  `);
  const applied: string[] = [];
  for (const file of files) {
    const existing = await database.query<{ name: string }>(
      "SELECT name FROM schema_migrations WHERE name = $1",
      [file],
    );
    if (existing.length > 0) continue;
    const sql = await readFile(path.join(directory, file), "utf8");
    await database.transaction(async (transaction) => {
      await transaction.exec(sql);
      await transaction.query(
        "INSERT INTO schema_migrations (name, applied_at) VALUES ($1, $2)",
        [file, new Date().toISOString()],
      );
    });
    applied.push(file);
  }
  return applied;
}
