import "server-only";

import { createHash } from "node:crypto";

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
    throw new HttpError(403, "ORIGIN_INVALID", "Asal permintaan tidak cocok");
  }
}

export function requestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

export function hashRequestIp(ip: string): string {
  return createHash("sha256").update(`nihongoin-ip:${ip}`).digest("hex");
}

export function safeInternalPath(value: unknown, fallback = "/aku"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(value, "https://internal.invalid");
    if (parsed.origin !== "https://internal.invalid") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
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
