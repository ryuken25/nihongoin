import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const core = require("../public/sw-core.js") as typeof import("../public/sw-core.js");

describe("pembagian Range audio", () => {
  it.each([
    ["bytes=0-99", 1000, { kind: "range", start: 0, end: 99 }],
    ["bytes=100-", 1000, { kind: "range", start: 100, end: 999 }],
    ["bytes=-100", 1000, { kind: "range", start: 900, end: 999 }],
    ["bytes=-2000", 1000, { kind: "range", start: 0, end: 999 }],
    ["bytes=10-5000", 1000, { kind: "range", start: 10, end: 999 }],
    ["bytes=0-0", 1000, { kind: "range", start: 0, end: 0 }],
  ])("membaca %s", (header, size, expected) => {
    expect(core.parseByteRange(header, size)).toEqual(expected);
  });

  it.each([
    "bytes=1000-",
    "bytes=1001-1002",
    "bytes=-0",
  ])("menolak range di luar batas %s dengan 416", (header) => {
    expect(core.parseByteRange(header, 1000)).toEqual({ kind: "unsatisfiable" });
  });

  it("membedakan header tidak valid dan resource kosong", () => {
    expect(core.parseByteRange(null, 10)).toEqual({ kind: "none" });
    expect(core.parseByteRange("bytes=0-1,4-5", 10)).toEqual({ kind: "invalid" });
    expect(core.parseByteRange("bytes=8-3", 10)).toEqual({ kind: "invalid" });
    expect(core.parseByteRange("bytes=0-", 0)).toEqual({ kind: "unsatisfiable" });
  });
});

describe("aturan penyimpanan PWA", () => {
  const html = {
    status: 200,
    redirected: false,
    contentType: "text/html; charset=utf-8",
    cacheControl: "public, max-age=0",
  };

  it("hanya mengizinkan rute halaman publik yang eksplisit", () => {
    for (const path of ["/", "/belajar", "/belajar/n5/dasar/1/materi", "/latihan", "/latihan/sesi", "/ujian", "/aku", "/tentang", "/privasi"]) {
      expect(core.canCachePage(path, html, false), path).toBe(true);
    }
    for (const path of ["/latihan/lain", "/ujian/simulasi", "/ujian/simulasi/lanjut", "/masuk", "/dev/komponen", "/offline", "/sembunyi"]) {
      expect(core.canCachePage(path, html, false), path).toBe(false);
    }
  });

  it("mengizinkan no-store pada shell publik yang sudah diaudit", () => {
    expect(core.canCachePage("/latihan/sesi", { ...html, cacheControl: "private, no-store" }, false)).toBe(true);
  });

  it("menolak akun, redirect, status lain, RSC, dan jenis respons yang tertukar", () => {
    expect(core.canCachePage("/aku", { ...html, hasSetCookie: true }, false)).toBe(false);
    expect(core.canCachePage("/belajar", { ...html, redirected: true }, false)).toBe(false);
    expect(core.canCachePage("/belajar", { ...html, status: 404 }, false)).toBe(false);
    expect(core.canCachePage("/belajar", { ...html, contentType: "text/x-component" }, false)).toBe(false);
    expect(core.canCachePage("/belajar", { ...html, contentType: "text/x-component" }, true)).toBe(false);
    expect(core.canCachePage("/api/auth/session", { ...html, contentType: "application/json" }, false)).toBe(false);
  });

  it("memisahkan audio latihan dari audio simulasi", () => {
    expect(core.isAudioPath("/media/n5/latihan.mp3")).toBe(true);
    expect(core.isAudioPath("/suara-soal/v1/0123456789abcd.mp3")).toBe(true);
    expect(core.isAudioPath("/media/mock/n5/rahasia.mp3")).toBe(false);
    expect(core.isMockMediaPath("/media/mock/n5/rahasia.mp3")).toBe(true);
    expect(core.isPublicAssetRequest("/ujian/simulasi", "image")).toBe(false);
    expect(core.isPublicAssetRequest("/masuk", "image")).toBe(false);
    expect(core.canCacheResource({ ...html, contentType: "audio/mpeg" })).toBe(true);
    expect(core.canCacheResource({ ...html, cacheControl: "no-store" })).toBe(false);
    expect(core.canCacheResource({ ...html, cacheControl: "private, max-age=60" })).toBe(false);
    expect(core.canCacheResource({ ...html, status: 206 })).toBe(false);
  });

  it("hanya mengizinkan JSON paket latihan keenam ujian", () => {
    const json = { ...html, contentType: "application/json; charset=utf-8" };
    for (const exam of ["n5", "n4", "n3", "n2", "n1", "jft"]) {
      expect(core.isExamContentPath(`/konten/${exam}`)).toBe(true);
      expect(core.canCacheExamContent(`/konten/${exam}`, json)).toBe(true);
    }
    for (const path of ["/konten", "/konten/lain", "/konten/n5/soal", "/api/konten/n5"]) {
      expect(core.isExamContentPath(path)).toBe(false);
      expect(core.canCacheExamContent(path, json)).toBe(false);
    }
    expect(core.canCacheExamContent("/konten/n5", html)).toBe(false);
    expect(core.canCacheExamContent("/konten/n5", { ...json, cacheControl: "no-store" })).toBe(false);
    expect(core.canCacheExamContent("/konten/n5", { ...json, hasSetCookie: true })).toBe(false);
  });

  it("menyimpan halaman dan data goresan latihan menulis", () => {
    const json = { ...html, contentType: "application/json; charset=utf-8" };
    for (const path of ["/menulis", "/menulis/kana", "/menulis/hiragana-01"]) expect(core.canCachePage(path, html, false), path).toBe(true);
    expect(core.canCachePage("/menulis/hiragana-01/lain", html, false)).toBe(false);
    expect(core.canCacheWritingData("/goresan/n5-02.json", json)).toBe(true);
    expect(core.canCacheWritingData("/goresan/n5-02.json", html)).toBe(false);
    expect(core.isWritingDataPath("/goresan/LISENSI.txt")).toBe(false);
  });

  it("mengenali RSC tanpa mencampur kunci HTML", () => {
    expect(core.isRscRequest(true, "")).toBe(true);
    expect(core.isRscRequest(false, "?_rsc=abc")).toBe(true);
    expect(core.isRscRequest(false, "?rsc=abc")).toBe(false);
    expect(core.pageCacheKey("https://nihongoin.example/latihan/sesi?bagian=5&_rsc=abc#atas"))
      .toBe("https://nihongoin.example/latihan/sesi?bagian=5");
  });

  it("membuang entri paling lama ketika batas terlampaui", () => {
    expect(core.overflowKeys(["lama", "tengah", "baru"], 2)).toEqual(["lama"]);
    expect(core.overflowKeys(["lama", "baru"], 2)).toEqual([]);
  });
});
