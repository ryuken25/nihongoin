import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { loadLessons } from "@/content/lesson-reader";

describe("audio materi", () => {
  it("punya berkas untuk setiap kartu dan kata", () => {
    const segments = loadLessons("n5").flatMap((lesson) =>
      lesson.cards.flatMap((card) => [
        ...card.audioSegments,
        ...(card.type === "term" ? card.terms.flatMap((term) => term.audioSegments) : []),
      ]),
    );
    expect(segments.length).toBeGreaterThan(0);
    for (const segment of segments) {
      expect(segment.audioSrc, segment.script).toBeTruthy();
      expect(existsSync(path.join(process.cwd(), "public", segment.audioSrc!)), segment.audioSrc).toBe(true);
    }
  });
});
