import "server-only";

import { siteHosts } from "@/config/brand";

// Situs dibuka dari beberapa alamat. Login harus selesai di alamat yang sama dengan
// tempat mulainya, karena cookie tidak ikut pindah alamat. Host di luar daftar diabaikan.
export function siteOrigin(request: Request): string | null {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  const known = siteHosts.find((item) => item === host.toLowerCase());
  return known ? `https://${known}` : null;
}

export function googleRedirectUri(request: Request): string {
  const origin = siteOrigin(request);
  return origin ? `${origin}/api/auth/google/callback` : process.env.GOOGLE_REDIRECT_URI!;
}

export function loginAppUrl(request: Request): string | undefined {
  return siteOrigin(request) ?? process.env.APP_URL;
}
