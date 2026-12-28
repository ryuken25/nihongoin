import "server-only";

export interface AuthCapabilities {
  email: boolean;
  google: boolean;
}

export function hasAuthSecret(): boolean {
  return (process.env.AUTH_SECRET?.length ?? 0) >= 32;
}

export function emailAuthenticationConfigured(databaseAvailable: boolean): boolean {
  if (!databaseAvailable || !hasAuthSecret()) return false;
  if (process.env.EMAIL_MODE === "development") return process.env.NODE_ENV !== "production";
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return true;
  if (!process.env.EMAIL_WEBHOOK_URL || !process.env.EMAIL_WEBHOOK_TOKEN) return false;
  try {
    const url = new URL(process.env.EMAIL_WEBHOOK_URL);
    return process.env.NODE_ENV === "production" ? url.protocol === "https:" : ["https:", "http:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export function googleAuthenticationConfigured(databaseAvailable: boolean): boolean {
  return Boolean(
    databaseAvailable &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI,
  );
}

export function authCapabilities(databaseAvailable: boolean): AuthCapabilities {
  return {
    email: emailAuthenticationConfigured(databaseAvailable),
    google: googleAuthenticationConfigured(databaseAvailable),
  };
}

export function requireAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET belum lengkap");
  return secret;
}
