import { describe, expect, it } from "vitest";

import { audioContentType, parseByteRange } from "@/lib/audio-response";

describe("balasan audio", () => {
  it("memberi label sesuai jenis berkas", () => {
    expect(audioContentType("/a/soal.mp3")).toBe("audio/mpeg");
    expect(audioContentType("/a/contoh.WAV")).toBe("audio/wav");
  });

  it("membaca rentang yang dipakai browser", () => {
    expect(parseByteRange(null, 100)).toBeNull();
    expect(parseByteRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
    expect(parseByteRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
    expect(parseByteRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange("bytes=100-", 100)).toBe("invalid");
    expect(parseByteRange("bytes=5-2", 100)).toBeNull();
    expect(parseByteRange("bytes=0-1,4-5", 100)).toBeNull();
  });
});
