let warningWritten = false;

export function register(): void {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NODE_ENV === "production" &&
    process.env.TRUST_PROXY_HEADERS !== "true" &&
    !warningWritten
  ) {
    warningWritten = true;
    console.warn(
      "[KEAMANAN] TRUST_PROXY_HEADERS=true belum diaktifkan. IP pengunjung tidak diketahui; " +
      "pembatasan khusus per IP dilonggarkan, sedangkan batas per email tetap ketat. " +
      "Aktifkan hanya jika proxy tepercaya menimpa header IP klien.",
    );
  }
}
