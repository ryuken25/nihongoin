import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { blindPaths } from "@/content/blind";
import { blindOutputRoots } from "../scripts/blind-options";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("lokasi hasil pemeriksaan buta", () => {
  it("memakai folder set dan peta lokal secara default", () => {
    vi.stubEnv("CONTENT_BLIND_DIR", "");
    vi.stubEnv("CONTENT_BLIND_MAP_DIR", "");
    expect(blindOutputRoots()).toEqual({
      outputRoot: path.join(process.cwd(), ".blind", "set"),
      mapRoot: path.join(process.cwd(), ".blind", "peta"),
    });
  });

  it("mengganti set dan peta secara terpisah", () => {
    vi.stubEnv("CONTENT_BLIND_DIR", "tmp/set-pilihan");
    vi.stubEnv("CONTENT_BLIND_MAP_DIR", "tmp/peta-pilihan");
    expect(blindOutputRoots()).toEqual({ outputRoot: "tmp/set-pilihan", mapRoot: "tmp/peta-pilihan" });
    vi.stubEnv("CONTENT_BLIND_MAP_DIR", "");
    expect(blindOutputRoots()).toEqual({
      outputRoot: "tmp/set-pilihan",
      mapRoot: path.join(process.cwd(), ".blind", "peta"),
    });
  });

  it("menolak folder set dan peta yang saling bersarang", () => {
    expect(() => blindPaths(".blind/set", "uji", ".blind/set/peta")).toThrow(/tidak boleh bersarang/);
    expect(() => blindPaths(".blind/set/pemeriksa", "uji", ".blind/set")).toThrow(/tidak boleh bersarang/);
    expect(blindPaths(".blind/set", "uji", ".blind/peta").mapFile).toBe(path.join(path.resolve(".blind/peta"), "uji.json"));
  });
});
