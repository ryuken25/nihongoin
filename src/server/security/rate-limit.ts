import "server-only";

import { HttpError, keyedIdentityHash } from "@/server/http";
import type { DbClient } from "@/server/db/types";

export function rateLimitKey(value: string): string {
  return keyedIdentityHash("nihongoin-rate", value);
}

export async function consumeRateLimit(
  database: DbClient,
  bucket: string,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<void> {
  const windowStartedAt = new Date(Math.floor(now / windowMs) * windowMs).toISOString();
  const rows = await database.query<{ count: number }>(
    `INSERT INTO rate_limits (bucket, key_hash, window_started_at, count)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (bucket, key_hash, window_started_at)
     DO UPDATE SET count = rate_limits.count + 1
     RETURNING count`,
    [bucket, rateLimitKey(key), windowStartedAt],
  );
  if ((rows[0]?.count ?? limit + 1) > limit) {
    throw new HttpError(429, "RATE_LIMITED", "Terlalu banyak percobaan. Coba lagi nanti.");
  }
}

export async function consumeIpRateLimit(
  database: DbClient,
  bucket: string,
  ip: string | null,
  limit: number,
  windowMs: number,
  now: number,
): Promise<void> {
  // Request standar tidak membawa IP socket. Jangan gabungkan semua pengunjung
  // yang IP-nya tidak diketahui ke dalam satu ember pembatasan global.
  if (ip === null) return;
  await consumeRateLimit(database, bucket, ip, limit, windowMs, now);
}
