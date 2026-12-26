import type { DbClient } from "@/server/db/types";

export async function cleanupExpiredData(database: DbClient, now = Date.now()): Promise<void> {
  const timestamp = new Date(now).toISOString();
  const codeCutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const rateCutoff = new Date(now - 48 * 60 * 60 * 1000).toISOString();
  await database.query("DELETE FROM auth_sessions WHERE expires_at <= $1", [timestamp]);
  await database.query("DELETE FROM email_login_codes WHERE expires_at <= $1", [codeCutoff]);
  await database.query("DELETE FROM rate_limits WHERE window_started_at <= $1", [rateCutoff]);
}
