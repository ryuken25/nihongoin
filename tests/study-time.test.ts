import { describe, expect, it } from "vitest";

import { studyMinutes } from "@/lib/study-time";

const at = (time: string, localDate = "2026-12-28") => ({ answeredAt: `2026-12-28T${time}.000Z`, localDate });

describe("lama latihan harian", () => {
  it("menghitung waktu, bukan jumlah soal", () => {
    const quick = Array.from({ length: 10 }, (_, index) => at(`08:00:${String(index * 5).padStart(2, "0")}`));
    expect(studyMinutes(quick, "2026-12-28")).toBe(1);
    expect(studyMinutes([at("08:00:00"), at("08:03:00"), at("08:06:00")], "2026-12-28")).toBe(6);
  });

  it("tidak menghitung waktu istirahat dan hari lain", () => {
    expect(studyMinutes([at("08:00:00"), at("08:02:00"), at("11:00:00"), at("11:02:00")], "2026-12-28")).toBe(4);
    expect(studyMinutes([at("08:00:00", "2026-12-27")], "2026-12-28")).toBe(0);
    expect(studyMinutes([], "2026-12-28")).toBe(0);
  });

  it("tidak terpengaruh urutan data dari akun", () => {
    expect(studyMinutes([at("08:06:00"), at("08:00:00"), at("08:03:00")], "2026-12-28")).toBe(6);
  });
});
