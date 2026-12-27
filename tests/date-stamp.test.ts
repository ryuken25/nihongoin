import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DateStamp } from "@/components/DateStamp";
import { formatStampDate, stampTilt } from "@/lib/date-stamp";

describe("tanggal stempel", () => {
  it("menampilkan tanggal bulan dan hari dengan titik", () => {
    expect(formatStampDate("2026-12-27")).toBe("12.27");
    expect(formatStampDate("2026-01-05")).toBe("01.05");
    expect(formatStampDate("2026-12-27T10:30:00.000Z")).toBe("12.27");
    expect(formatStampDate("12.27")).toBe("12.27");
    expect(formatStampDate("")).toBe("--.--");
  });

  it("memberi kemiringan tetap per seed dan tidak nol", () => {
    const first = stampTilt("sesi-satu");
    expect(stampTilt("sesi-satu")).toBe(first);
    expect(first).not.toBe(0);
    expect(Math.abs(first)).toBeLessThanOrEqual(4);
    const values = ["a", "b", "c", "d", "e", "f"].map((seed) => stampTilt(seed));
    expect(new Set(values).size).toBeGreaterThan(1);
    for (const value of values) {
      expect(value).not.toBe(0);
      expect(Math.abs(value)).toBeLessThanOrEqual(4);
    }
  });

  it("merender tiga baris stempel dengan exam, tanggal, dan 済", () => {
    const animated = renderToStaticMarkup(createElement(DateStamp, {
      exam: "n4",
      dateKey: "2026-12-27",
      seed: "sesi-a",
      animate: true,
    }));
    expect(animated).toContain('data-date-stamp="true"');
    expect(animated).toContain('data-exam="n4"');
    expect(animated).toContain(">N4</text>");
    expect(animated).toContain(">12.27</text>");
    expect(animated).toContain('lang="ja"');
    expect(animated).toContain(">済</text>");
    expect(animated).toContain("date-stamp-drop");
    expect(animated).toContain("--stamp-tilt");
    const still = renderToStaticMarkup(createElement(DateStamp, {
      exam: "jft",
      dateKey: "2026-01-05",
      seed: "sesi-b",
      animate: false,
    }));
    expect(still).not.toContain("date-stamp-drop");
    expect(still).toContain(">JFT</text>");
    expect(still).toContain(">01.05</text>");
  });
});
