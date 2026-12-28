import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { DbClient } from "@/server/db/types";
import { rateLimitKey } from "@/server/security/rate-limit";

export const AUTH_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export interface UserRecord {
  id: string;
  email: string | null;
  emailVerified: boolean;
  googleSub: string | null;
  createdAt: string;
}

export interface PublicUserRecord {
  id: string;
  email: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export function toPublicUser(user: UserRecord): PublicUserRecord {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

interface UserRow {
  id: string;
  email: string | null;
  email_verified: boolean;
  google_sub: string | null;
  created_at: string | Date;
}

function userFromRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.email_verified,
    googleSub: row.google_sub,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function upsertEmailUser(database: DbClient, email: string, now: number): Promise<UserRecord> {
  const timestamp = new Date(now).toISOString();
  const rows = await database.query<UserRow>(
    `INSERT INTO users (id, email, email_verified, created_at, updated_at)
     VALUES ($1, $2, true, $3, $3)
     ON CONFLICT (email) DO UPDATE SET email_verified = true, updated_at = EXCLUDED.updated_at
     RETURNING id, email, email_verified, google_sub, created_at`,
    [randomUUID(), email, timestamp],
  );
  const row = rows[0];
  if (!row) throw new Error("Akun email gagal dibuat");
  return userFromRow(row);
}

export async function createAuthSession(
  database: DbClient,
  userId: string,
  now: number,
  previousToken?: string,
): Promise<{ token: string; expiresAt: string }> {
  if (previousToken) {
    await database.query("DELETE FROM auth_sessions WHERE token_hash = $1", [hashSessionToken(previousToken)]);
  }
  const token = createSessionToken();
  const expiresAt = new Date(now + AUTH_SESSION_DURATION_MS).toISOString();
  await database.query(
    `INSERT INTO auth_sessions (id, user_id, token_hash, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), userId, hashSessionToken(token), new Date(now).toISOString(), expiresAt],
  );
  return { token, expiresAt };
}

export async function userForSessionToken(
  database: DbClient,
  token: string | undefined,
  now = Date.now(),
): Promise<UserRecord | null> {
  if (!token) return null;
  const rows = await database.query<UserRow>(
    `SELECT u.id, u.email, u.email_verified, u.google_sub, u.created_at
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [hashSessionToken(token), new Date(now).toISOString()],
  );
  return rows[0] ? userFromRow(rows[0]) : null;
}

/** Sesi yang masih dipakai diperpanjang, jadi pengguna aktif tidak tiba-tiba keluar. */
export async function renewSession(database: DbClient, token: string, now = Date.now()): Promise<boolean> {
  const rows = await database.query<{ id: string }>(
    `UPDATE auth_sessions SET expires_at = $2
     WHERE token_hash = $1 AND expires_at > $3 AND expires_at < $4 RETURNING id`,
    [
      hashSessionToken(token),
      new Date(now + AUTH_SESSION_DURATION_MS).toISOString(),
      new Date(now).toISOString(),
      new Date(now + AUTH_SESSION_DURATION_MS / 2).toISOString(),
    ],
  );
  return rows.length > 0;
}

export async function deleteSession(database: DbClient, token: string | undefined): Promise<void> {
  if (token) await database.query("DELETE FROM auth_sessions WHERE token_hash = $1", [hashSessionToken(token)]);
}

export async function deleteAllSessions(database: DbClient, userId: string): Promise<void> {
  await database.query("DELETE FROM auth_sessions WHERE user_id = $1", [userId]);
}

export async function deleteAccount(database: DbClient, userId: string): Promise<void> {
  await database.transaction(async (transaction) => {
    const rows = await transaction.query<{ email: string | null }>(
      "SELECT email FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    const email = rows[0]?.email;
    if (!email && rows.length === 0) return;
    await transaction.query(
      "DELETE FROM email_login_codes WHERE user_id = $1 OR ($2 <> '' AND email = $2)",
      [userId, email ?? ""],
    );
    if (email) {
      await transaction.query(
        `DELETE FROM rate_limits
         WHERE bucket IN ('email-request-address', 'email-verify-address') AND key_hash = $1`,
        [rateLimitKey(email)],
      );
    }
    await transaction.query("DELETE FROM users WHERE id = $1", [userId]);
  });
}
