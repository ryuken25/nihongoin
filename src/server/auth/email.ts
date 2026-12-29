import "server-only";

import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { HttpError } from "@/server/http";
import { consumeIpRateLimit, consumeRateLimit } from "@/server/security/rate-limit";
import { loginEmail } from "@/server/auth/login-email";
import type { DbClient } from "@/server/db/types";
import {
  createAuthSession,
  upsertEmailUser,
  type UserRecord,
} from "@/server/auth/accounts";

export const EMAIL_CODE_DURATION_MS = 10 * 60 * 1000;
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
export const EMAIL_REQUEST_LIMIT = 5;
export const EMAIL_REQUEST_WINDOW_MS = 10 * 60 * 1000;
export const EMAIL_VERIFY_LIMIT = 15;
export const EMAIL_VERIFY_DAILY_LIMIT = 50;
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export class DevelopmentEmailSender implements EmailSender {
  constructor(private readonly logFile = process.env.AUTH_DEV_LOG_FILE) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Pengirim email development tidak boleh aktif di production");
    }
  }

  async send(message: EmailMessage): Promise<void> {
    const code = /Kode masuk: (\d{6})/.exec(message.text)?.[1] ?? "??????";
    const link = /https?:\S+/.exec(message.text)?.[0];
    const line = `[development-email] to=${message.to} code=${code}${link ? ` link=${link}` : ""}\n`;
    console.info(line.trim());
    if (this.logFile) {
      const filename = path.basename(this.logFile);
      if (filename !== this.logFile || filename === "." || filename === "..") {
        throw new Error("Log email harus berupa nama file");
      }
      const destination = path.join(process.cwd(), "test-results", filename);
      await mkdir(path.dirname(destination), { recursive: true });
      await appendFile(destination, line, "utf8");
    }
  }
}

export class WebhookEmailSender implements EmailSender {
  constructor(private readonly url: string, private readonly token: string) {}

  async send(message: EmailMessage): Promise<void> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.token}` },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Pengirim email menolak permintaan");
  }
}

export class ResendEmailSender implements EmailSender {
  constructor(private readonly apiKey: string, private readonly from: string) {}

  async send(message: EmailMessage): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.from, ...message }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Resend menolak permintaan (${response.status})`);
  }
}

export function configuredEmailSender(): EmailSender {
  if (process.env.EMAIL_MODE === "development") return new DevelopmentEmailSender();
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    return new ResendEmailSender(process.env.RESEND_API_KEY, process.env.EMAIL_FROM);
  }
  return new WebhookEmailSender(process.env.EMAIL_WEBHOOK_URL!, process.env.EMAIL_WEBHOOK_TOKEN!);
}

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(320));

/**
 * Akun contoh untuk peninjau Google Play. Mereka tidak bisa membuka kotak masuk kita,
 * jadi satu alamat ini memakai kode tetap. Batas percobaan kodenya sama dengan akun lain.
 */
export function reviewAccount(): { email: string; code: string } | null {
  const email = emailSchema.safeParse(process.env.REVIEW_EMAIL ?? "");
  const code = process.env.REVIEW_CODE ?? "";
  return email.success && /^\d{6}$/.test(code) ? { email: email.data, code } : null;
}

function codeHmac(secret: string, email: string, code: string): string {
  return createHmac("sha256", secret).update(`${email}:${code}`).digest("hex");
}

function sameHash(left: string, right: string): boolean {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function requestEmailCode(options: {
  database: DbClient;
  email: string;
  ip: string | null;
  secret: string;
  sender: EmailSender;
  appUrl?: string;
  next?: string;
  now?: number;
}): Promise<void> {
  const now = options.now ?? Date.now();
  const email = emailSchema.parse(options.email);
  await consumeIpRateLimit(options.database, "email-request-ip", options.ip, 20, EMAIL_REQUEST_WINDOW_MS, now);
  // Kode akun peninjau tetap, jadi tidak ada email yang perlu dikirim.
  if (reviewAccount()?.email === email) return;
  await consumeRateLimit(options.database, "email-request-address", email, EMAIL_REQUEST_LIMIT, EMAIL_REQUEST_WINDOW_MS, now);
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const id = randomUUID();
  const timestamp = new Date(now).toISOString();
  await options.database.transaction(async (transaction) => {
    await transaction.query(
      "UPDATE email_login_codes SET consumed_at = $2 WHERE email = $1 AND consumed_at IS NULL",
      [email, timestamp],
    );
    await transaction.query(
      `INSERT INTO email_login_codes (id, user_id, email, code_hmac, expires_at, created_at)
       VALUES ($1, (SELECT id FROM users WHERE email = $2), $2, $3, $4, $5)`,
      [id, email, codeHmac(options.secret, email, code), new Date(now + EMAIL_CODE_DURATION_MS).toISOString(), timestamp],
    );
  });
  try {
    await options.sender.send({
      to: email,
      ...loginEmail({ code, link: options.appUrl ? loginLink(options.appUrl, `${id}.${code}`, options.next) : null }),
    });
  } catch (error) {
    console.error("Email login tidak dapat dikirim", error instanceof Error ? error.message : "unknown");
    throw new HttpError(502, "EMAIL_SEND_FAILED", "Email belum bisa dikirim. Coba lagi sebentar lagi.");
  }
}

interface CodeRow {
  id: string;
  code_hmac: string;
  attempts: number;
  expires_at: string | Date;
  consumed_at: string | Date | null;
}

// Isi tautan ada di bagian # supaya tidak ikut terkirim ke server atau tercatat di log.
export function loginLink(appUrl: string, token: string, next?: string): string {
  const url = new URL("/masuk", appUrl);
  if (next) url.searchParams.set("next", next);
  url.hash = `tautan=${token}`;
  return url.toString();
}

export const loginLinkSchema = z.string().regex(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.\d{6}$/);

export async function verifyEmailLink(options: Omit<Parameters<typeof verifyEmailCode>[0], "email" | "code"> & {
  link: string;
}): ReturnType<typeof verifyEmailCode> {
  const { link, ...rest } = options;
  const [id, code] = loginLinkSchema.parse(link).split(".") as [string, string];
  const now = options.now ?? Date.now();
  await consumeIpRateLimit(options.database, "email-link-ip", options.ip, 30, EMAIL_REQUEST_WINDOW_MS, now);
  const rows = await options.database.query<{ email: string; latest: string }>(
    `SELECT c.email, (SELECT l.id FROM email_login_codes l WHERE l.email = c.email ORDER BY l.created_at DESC LIMIT 1) AS latest
     FROM email_login_codes c WHERE c.id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row || row.latest !== id) {
    throw new HttpError(400, "LINK_REPLACED", "Tautan ini sudah tidak berlaku. Pakai email yang paling baru atau minta tautan lagi.");
  }
  return verifyEmailCode({ ...rest, email: row.email, code, viaLink: true });
}

export async function verifyEmailCode(options: {
  database: DbClient;
  email: string;
  code: string;
  ip: string | null;
  secret: string;
  now?: number;
  previousToken?: string;
  /** Tautan membawa id acak yang tidak bisa ditebak, jadi kode asal dari orang lain tidak boleh menguncinya. */
  viaLink?: boolean;
}): Promise<{ user: UserRecord; token: string; expiresAt: string }> {
  const now = options.now ?? Date.now();
  const email = emailSchema.parse(options.email);
  const code = z.string().regex(/^\d{6}$/).parse(options.code);
  if (!options.viaLink) {
    await consumeIpRateLimit(options.database, "email-verify-ip", options.ip, 30, EMAIL_REQUEST_WINDOW_MS, now);
    await consumeRateLimit(options.database, "email-verify-address", email, EMAIL_VERIFY_LIMIT, EMAIL_REQUEST_WINDOW_MS, now);
    await consumeRateLimit(options.database, "email-verify-address-daily", email, EMAIL_VERIFY_DAILY_LIMIT, DAY_MS, now);
  }
  const review = reviewAccount();
  if (review && !options.viaLink && email === review.email) {
    if (!sameHash(codeHmac(options.secret, email, review.code), codeHmac(options.secret, email, code))) {
      throw new HttpError(400, "CODE_INVALID", "Kode tidak valid");
    }
    return options.database.transaction(async (transaction) => {
      const user = await upsertEmailUser(transaction, email, now);
      return { user, ...await createAuthSession(transaction, user.id, now, options.previousToken) };
    });
  }
  const outcome = await options.database.transaction(async (transaction) => {
    const rows = await transaction.query<CodeRow>(
      `SELECT id, code_hmac, attempts, expires_at, consumed_at
       FROM email_login_codes WHERE email = $1
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [email],
    );
    const record = rows[0];
    if (!record) return { error: new HttpError(400, "CODE_INVALID", "Kode tidak valid") };
    if (record.consumed_at) return { error: new HttpError(400, "CODE_USED", "Kode sudah dipakai") };
    if (new Date(record.expires_at).getTime() <= now) {
      return { error: new HttpError(400, "CODE_EXPIRED", "Kode sudah kedaluwarsa") };
    }
    if (!options.viaLink && record.attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      return { error: new HttpError(429, "CODE_ATTEMPTS_EXCEEDED", "Percobaan kode sudah habis. Minta kode baru.") };
    }
    if (!sameHash(record.code_hmac, codeHmac(options.secret, email, code))) {
      await transaction.query(
        "UPDATE email_login_codes SET attempts = attempts + 1 WHERE id = $1",
        [record.id],
      );
      return { error: new HttpError(400, "CODE_INVALID", "Kode tidak valid") };
    }
    const timestamp = new Date(now).toISOString();
    const user = await upsertEmailUser(transaction, email, now);
    await transaction.query(
      "UPDATE email_login_codes SET consumed_at = $2, user_id = $3 WHERE id = $1 AND consumed_at IS NULL",
      [record.id, timestamp, user.id],
    );
    const session = await createAuthSession(transaction, user.id, now, options.previousToken);
    return { user, ...session };
  });
  if ("error" in outcome) throw outcome.error;
  return outcome;
}
