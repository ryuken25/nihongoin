import type { MockHistoryEntry } from "@/lib/guest";

export function localOnlyMockHistory(
  local: MockHistoryEntry[],
  server: MockHistoryEntry[],
): MockHistoryEntry[] {
  const serverIds = new Set(server.map((entry) => entry.id));
  return local.filter((entry) => !serverIds.has(entry.id));
}
