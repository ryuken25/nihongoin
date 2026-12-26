import { describe, expect, it } from "vitest";

import { PEMERAN, PEMERAN_IDS } from "@/config/pemeran";

describe("config pemeran", () => {
  it("memuat semua id dan data potret yang konsisten", () => {
    expect(PEMERAN_IDS).toEqual([
      "ren", "misaki", "sota", "aoi", "tanaka", "yamada", "sato", "narator", "stasiun", "raka", "hana", "yuta", "kakek", "nenek", "pochi",
    ]);
    for (const id of PEMERAN_IDS) {
      expect(PEMERAN[id]).toMatchObject({ id, portrait: `/pemeran/${id}.webp` });
      expect(PEMERAN[id].name.length).toBeGreaterThan(0);
      expect(PEMERAN[id].role.length).toBeGreaterThan(0);
    }
  });

  it("membatasi pemeran yang tidak boleh tampil di simulasi", () => {
    expect(PEMERAN_IDS.filter((id) => !PEMERAN[id].allowedInMock)).toEqual([
      "raka", "hana", "yuta", "kakek", "nenek", "pochi",
    ]);
  });
});
