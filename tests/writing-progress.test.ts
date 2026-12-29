import { afterEach, describe, expect, it, vi } from "vitest";

import { unitsOfLine } from "@/lib/goresan";
import { createDefaultGuestState, type GuestState } from "@/lib/guest";
import { progressPayload } from "@/lib/progress";
import { progressSyncSchema } from "@/lib/progress-schema";
import { toLocalDateKey } from "@/lib/review";
import { studyMinutes } from "@/lib/study-time";
import {
  addWritingTime,
  defaultWritingMap,
  finishedUnits,
  finishWritingUnit,
  forgetWriting,
  formatKun,
  isStudyDay,
  kanaComesFirst,
  kanjiMapOf,
  nextWritingUnit,
  recallOrder,
  savedWritingRound,
  saveWritingRound,
  storedWritingTimes,
  unitAfter,
  unitsOfMap,
  wordWithReading,
  writingMapOfPath,
  writingTimesOf,
  WRITING_MAPS,
} from "@/lib/writing-progress";

const earnedAt = "2026-12-28T03:00:00.000Z";
const finishAll = (state: GuestState, ids: string[]) => ids.reduce((current, id) => finishWritingUnit(current, id, earnedAt), state);
const ids = (map: (typeof WRITING_MAPS)[number]) => unitsOfMap(map).map((unit) => unit.id);

describe("cap latihan menulis", () => {
  it("menyimpan cap sekali dan mempertahankan tanggal pertama", () => {
    const first = finishWritingUnit(createDefaultGuestState(), "hiragana-01", earnedAt);
    expect(first.stamps["tulis/hiragana-01"]).toEqual({ id: "tulis", lessonId: "tulis/hiragana-01", earnedAt });
    expect(finishWritingUnit(first, "hiragana-01", "2026-12-30T03:00:00.000Z")).toBe(first);
    expect(finishedUnits(first.stamps, unitsOfLine("hiragana"))).toBe(1);
    expect(nextWritingUnit(first.stamps, unitsOfLine("hiragana"))?.id).toBe("hiragana-02");
  });

  it("menghitung hari selesai menulis sebagai hari belajar", () => {
    const state = finishWritingUnit(createDefaultGuestState(), "n5-01", earnedAt);
    const day = toLocalDateKey(new Date(earnedAt));
    expect(isStudyDay(state, day)).toBe(true);
    expect(isStudyDay(state, "2026-12-20")).toBe(false);
    const story = { ...state, stamps: { cerita: { id: "x", lessonId: "n5/baru-sampai/kenalan", earnedAt } } };
    expect(isStudyDay(story, day)).toBe(false);
  });

  it("semua cap menulis muat dalam satu kiriman ke akun", () => {
    const all = finishAll(createDefaultGuestState(), WRITING_MAPS.flatMap(ids));
    const payload = progressPayload(all);
    expect(payload.stamps).toHaveLength(WRITING_MAPS.flatMap(ids).length);
    expect(progressSyncSchema.safeParse(payload).success).toBe(true);
  });
});

describe("peta menulis", () => {
  it("mendahulukan kana untuk N5 dan JFT-Basic sampai selesai", () => {
    const empty = createDefaultGuestState();
    expect(defaultWritingMap("n5", empty.stamps)).toBe("kana");
    expect(defaultWritingMap("jft", empty.stamps)).toBe("kana");
    expect(defaultWritingMap("n3", empty.stamps)).toBe("n3");
    const kana = finishAll(empty, ids("kana"));
    expect(kanaComesFirst("n5", kana.stamps)).toBe(false);
    expect(defaultWritingMap("n5", kana.stamps)).toBe("n5");
    expect(kanjiMapOf("jft", finishAll(kana, ids("n5")).stamps)).toBe("n4");
  });

  it("mengenali peta dari alamat halaman", () => {
    expect(writingMapOfPath("/menulis", "n2", {})).toBe("n2");
    expect(writingMapOfPath("/menulis/kana", "n2", {})).toBe("kana");
    expect(writingMapOfPath("/menulis/katakana-03", "n2", {})).toBe("kana");
    expect(writingMapOfPath("/menulis/n4-02", "n2", {})).toBe("n4");
    expect(writingMapOfPath("/menulis/tidak-ada", "n2", {})).toBeNull();
    expect(writingMapOfPath("/belajar", "n2", {})).toBeNull();
  });

  it("melanjutkan hiragana ke katakana, tetapi tidak menyeberang level", () => {
    expect(unitAfter(unitsOfLine("hiragana").at(-1)!.id)?.id).toBe("katakana-01");
    expect(unitAfter(unitsOfLine("katakana").at(-1)!.id)).toBeUndefined();
    expect(unitAfter(unitsOfLine("n5").at(-1)!.id)).toBeUndefined();
  });
});

describe("soal menulis dari ingatan", () => {
  it("mengacak tanpa kehilangan huruf dan tidak mulai dari huruf terakhir", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      let value = seed + 1;
      const order = recallOrder(["a", "b", "c", "d"], () => (value = (value * 16807) % 2147483647) / 2147483647);
      expect([...order].sort()).toEqual(["a", "b", "c", "d"]);
      expect(order[0]).not.toBe("d");
    }
    expect(recallOrder(["a"])).toEqual(["a"]);
  });

  it("menaruh bacaan di atas kanji saja dan bisa menyembunyikan huruf yang ditanya", () => {
    expect(wordWithReading("安い", "やすい")).toBe("{安|やす}い");
    expect(wordWithReading("食べ物", "たべもの")).toBe("{食|た}べ{物|もの}");
    expect(wordWithReading("安い", "やすい", "安")).toBe("{□|やす}い");
    expect(wordWithReading("かさ", "かさ", "か")).toBe("□さ");
    expect(wordWithReading("大人", "おとな")).toBe("{大人|おとな}");
    expect(formatKun("い.れる")).toBe("い(れる)");
    expect(formatKun("ひと")).toBe("ひと");
  });
});

describe("sesi menulis yang ditinggal", () => {
  function memory() {
    const items = new Map<string, string>();
    return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key) };
  }
  afterEach(() => vi.unstubAllGlobals());

  it("hanya melanjutkan stasiun yang sama dan menolak isi yang rusak", () => {
    vi.stubGlobal("sessionStorage", memory());
    const round = { unit: "hiragana-01", learn: "あいうえお", recall: "おえういあ", index: 2, results: {}, repeated: false };
    saveWritingRound(round);
    expect(savedWritingRound("hiragana-01", "あいうえお")).toEqual(round);
    expect(savedWritingRound("hiragana-02", "かきくけこ")).toBeNull();
    saveWritingRound({ ...round, index: 10 });
    expect(savedWritingRound("hiragana-01", "あいうえお")).toBeNull();
  });

  it("menghitung waktu menulis ke target harian dan bisa dilupakan", () => {
    vi.stubGlobal("sessionStorage", memory());
    vi.stubGlobal("localStorage", memory());
    const start = new Date(2026, 11, 29, 9, 0, 0).getTime();
    for (let letter = 0; letter < 10; letter += 1) addWritingTime(new Date(start + letter * 20_000));
    expect(studyMinutes(writingTimesOf(storedWritingTimes()), "2026-12-29")).toBe(3);
    addWritingTime(new Date(start + 86_400_000));
    expect(writingTimesOf(storedWritingTimes())).toHaveLength(1);
    forgetWriting();
    expect(writingTimesOf(storedWritingTimes())).toEqual([]);
    expect(writingTimesOf("{rusak")).toEqual([]);
  });
});
