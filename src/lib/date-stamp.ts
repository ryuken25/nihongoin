export function formatStampDate(dateKey: string): string {
  const value = dateKey.trim();
  const full = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value);
  if (full) {
    return `${full[2]!.padStart(2, "0")}.${full[3]!.padStart(2, "0")}`;
  }
  const short = /^(\d{1,2})[./-](\d{1,2})$/.exec(value);
  if (short) {
    return `${short[1]!.padStart(2, "0")}.${short[2]!.padStart(2, "0")}`;
  }
  return value || "--.--";
}

export function stampTilt(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const base = (hash >>> 0) % 9 - 4;
  return base === 0 ? 2 : base;
}
