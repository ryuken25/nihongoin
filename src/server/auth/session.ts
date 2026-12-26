import "server-only";

import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { getDatabase } from "@/server/db/client";
import { HttpError } from "@/server/http";
import {
  AUTH_SESSION_DURATION_MS,
  userForSessionToken,
  type UserRecord,
} from "@/server/auth/accounts";

export const AUTH_COOKIE = "nihongoin_account";

export async function readRequestUser(): Promise<UserRecord | null> {
  const database = await getDatabase();
  if (!database) return null;
  const jar = await cookies();
  return userForSessionToken(database, jar.get(AUTH_COOKIE)?.value);
}

export async function requireRequestUser(): Promise<UserRecord> {
  const user = await readRequestUser();
  if (!user) throw new HttpError(401, "LOGIN_REQUIRED", "Masuk ke akun terlebih dahulu");
  return user;
}

export async function currentSessionToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(AUTH_COOKIE)?.value;
}

export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_SESSION_DURATION_MS / 1000,
  });
}

export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(AUTH_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
