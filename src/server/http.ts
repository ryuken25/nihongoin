import "server-only";

import { createHash, createHmac } from "node:crypto";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const allowed = new Set([url.origin]);
  const protocol = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  for (const host of [request.headers.get("host"), request.headers.get("x-forwarded-host")]) {
    if (host) allowed.add(`${protocol}://${host}`);
  }
  if (!origin || !allowed.has(origin)) {
    throw new HttpError(403, "ORIGIN_INVALID", "Permintaan tidak bisa diverifikasi. Muat ulang halaman, lalu coba lagi.");
  }
}

export function requestIp(request: Request): string | null {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return null;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || null;
}

export function keyedIdentityHash(namespace: string, value: string): string {
  const input = `${namespace}:${value}`;
  if (process.env.AUTH_SECRET) return createHmac("sha256", process.env.AUTH_SECRET).update(input).digest("hex");
  return createHash("sha256").update(input).digest("hex");
}

export function hashRequestIp(ip: string): string {
  return keyedIdentityHash("nihongoin-ip", ip);
}

export function safeInternalPath(value: unknown, fallback = "/aku"): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\u0000-\u0020\u007f\\]/.test(value) ||
    /%(?:0[0-9a-f]|1[0-9a-f]|20|7f|5c)/i.test(value)
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(value, "https://internal.invalid");
    if (parsed.origin !== "https://internal.invalid" || parsed.pathname.startsWith("//")) return fallback;
    const result = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    const normalized = new URL(result, "https://internal.invalid");
    if (
      !result.startsWith("/") ||
      result.startsWith("//") ||
      normalized.origin !== "https://internal.invalid" ||
      normalized.pathname.startsWith("//")
    ) return fallback;
    return result;
  } catch {
    return fallback;
  }
}

export function noStoreHeaders(): Record<string, string> {
  return {
    "Cache-Control": "private, no-store, max-age=0",
    Pragma: "no-cache",
    Vary: "Cookie",
  };
}
