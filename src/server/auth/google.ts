import "server-only";

import {
  createPublicKey,
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  verify as verifySignature,
} from "node:crypto";
import { z } from "zod";

import { HttpError } from "@/server/http";
import type { DbClient } from "@/server/db/types";
import { createAuthSession, type UserRecord } from "@/server/auth/accounts";

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export interface OAuthArtifacts {
  state: string;
  verifier: string;
  nonce: string;
}

export const OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 600,
};

export function createOAuthArtifacts(): OAuthArtifacts {
  return {
    state: randomBytes(32).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
    nonce: randomBytes(32).toString("base64url"),
  };
}

function oauthError(code: string, message = "Login Google tidak bisa diverifikasi"): HttpError {
  return new HttpError(400, code, message);
}

function equalSecret(left: string | undefined, right: string | undefined): boolean {
  if (!left || !right) return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function assertOAuthState(received: string | undefined, stored: string | undefined): void {
  if (!equalSecret(received, stored)) throw oauthError("OAUTH_STATE_INVALID");
}

export function googleAuthorizationUrl(config: GoogleConfig, artifacts: OAuthArtifacts): string {
  const challenge = createHash("sha256").update(artifacts.verifier).digest("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: artifacts.state,
    nonce: artifacts.nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

const jwtPayloadSchema = z.looseObject({
  sub: z.string().min(1),
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  nonce: z.string(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
});

type JwtPayload = z.infer<typeof jwtPayloadSchema>;

function decodePart(value: string): unknown {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as unknown;
}

export async function verifyGoogleIdToken(options: {
  idToken: string;
  config: GoogleConfig;
  expectedNonce: string;
  now?: number;
  fetchImpl?: typeof fetch;
}): Promise<JwtPayload> {
  const fetcher = options.fetchImpl ?? fetch;
  const parts = options.idToken.split(".");
  if (parts.length !== 3) throw oauthError("OAUTH_TOKEN_INVALID");
  const header = z.looseObject({ alg: z.string(), kid: z.string() }).parse(decodePart(parts[0]!));
  if (header.alg !== "RS256") throw oauthError("OAUTH_TOKEN_INVALID");
  const jwksResponse = await fetcher("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store" });
  if (!jwksResponse.ok) throw oauthError("OAUTH_TOKEN_INVALID");
  const jwks = z.object({ keys: z.array(z.looseObject({ kid: z.string(), kty: z.string(), n: z.string(), e: z.string() })) })
    .parse(await jwksResponse.json());
  const jwk = jwks.keys.find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) throw oauthError("OAUTH_TOKEN_INVALID");
  const key = createPublicKey({ key: jwk as unknown as JsonWebKey, format: "jwk" });
  const valid = verifySignature(
    "RSA-SHA256",
    Buffer.from(`${parts[0]}.${parts[1]}`),
    key,
    Buffer.from(parts[2]!, "base64url"),
  );
  if (!valid) throw oauthError("OAUTH_TOKEN_INVALID");
  const claims = jwtPayloadSchema.parse(decodePart(parts[1]!));
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (
    !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss) ||
    !audience.includes(options.config.clientId) ||
    claims.exp * 1000 <= (options.now ?? Date.now())
  ) {
    throw oauthError("OAUTH_TOKEN_INVALID");
  }
  if (!equalSecret(claims.nonce, options.expectedNonce)) throw oauthError("OAUTH_NONCE_INVALID");
  return claims;
}

export async function completeGoogleLogin(options: {
  database: DbClient;
  config: GoogleConfig;
  code: string;
  state?: string;
  storedState?: string;
  verifier?: string;
  nonce?: string;
  previousToken?: string;
  now?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ user: UserRecord; token: string; expiresAt: string }> {
  assertOAuthState(options.state, options.storedState);
  if (!options.verifier || !options.nonce) throw oauthError("OAUTH_STATE_INVALID");
  const fetcher = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();
  const tokenResponse = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: options.config.clientId,
      client_secret: options.config.clientSecret,
      code: options.code,
      code_verifier: options.verifier,
      grant_type: "authorization_code",
      redirect_uri: options.config.redirectUri,
    }),
  });
  if (!tokenResponse.ok) throw oauthError("OAUTH_TOKEN_INVALID");
  const tokenBody = z.looseObject({ id_token: z.string() }).parse(await tokenResponse.json());
  const claims = await verifyGoogleIdToken({
    idToken: tokenBody.id_token,
    config: options.config,
    expectedNonce: options.nonce,
    now,
    fetchImpl: fetcher,
  });
  const normalizedEmail = claims.email ? z.email().parse(claims.email.toLowerCase()) : null;
  return options.database.transaction(async (transaction) => {
    const timestamp = new Date(now).toISOString();
    const googleRows = await transaction.query<{ id: string }>(
      "SELECT id FROM users WHERE google_sub = $1 FOR UPDATE",
      [claims.sub],
    );
    let userId = googleRows[0]?.id;
    if (!userId && normalizedEmail && claims.email_verified === true) {
      const emailRows = await transaction.query<{ id: string; google_sub: string | null }>(
        "SELECT id, google_sub FROM users WHERE email = $1 FOR UPDATE",
        [normalizedEmail],
      );
      if (emailRows[0]) {
        if (emailRows[0].google_sub && emailRows[0].google_sub !== claims.sub) {
          throw oauthError("OAUTH_ACCOUNT_CONFLICT");
        }
        userId = emailRows[0].id;
        await transaction.query(
          "UPDATE users SET google_sub = $2, email_verified = true, updated_at = $3 WHERE id = $1",
          [userId, claims.sub, timestamp],
        );
      }
    }
    if (!userId) {
      const rows = await transaction.query<{ id: string }>(
        `INSERT INTO users (id, email, email_verified, google_sub, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $5) RETURNING id`,
        [randomUUID(), claims.email_verified === true ? normalizedEmail : null, claims.email_verified === true, claims.sub, timestamp],
      );
      userId = rows[0]?.id;
    }
    if (!userId) throw new Error("Akun Google gagal dibuat");
    const rows = await transaction.query<{
      id: string; email: string | null; email_verified: boolean; google_sub: string | null; created_at: string | Date;
    }>(
      "SELECT id, email, email_verified, google_sub, created_at FROM users WHERE id = $1",
      [userId],
    );
    const row = rows[0]!;
    const user: UserRecord = {
      id: row.id,
      email: row.email,
      emailVerified: row.email_verified,
      googleSub: row.google_sub,
      createdAt: new Date(row.created_at).toISOString(),
    };
    const session = await createAuthSession(transaction, userId, now, options.previousToken);
    return { user, ...session };
  });
}
