export function audioContentType(filename: string): string {
  return filename.toLowerCase().endsWith(".wav") ? "audio/wav" : "audio/mpeg";
}

export type ByteRange = { start: number; end: number };

/**
 * Membaca satu rentang byte. null berarti kirim berkas utuh, "invalid" berarti di luar ukuran berkas.
 * Safari meminta audio dengan rentang dan menolak balasan tanpa 206.
 */
export function parseByteRange(header: string | null, size: number): ByteRange | "invalid" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const length = Number(match[2]);
    return length > 0 && size > 0 ? { start: Math.max(0, size - length), end: size - 1 } : "invalid";
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (match[2] && Number(match[2]) < start) return null;
  return start < size ? { start, end } : "invalid";
}
