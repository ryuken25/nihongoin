import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import type { WritingCharacter } from "@/lib/goresan";
import { lengthOf, matchStroke, parseStrokePath, resample, smoothPath, strokeLength, strokePoints, type StrokePoint } from "@/lib/stroke-match";

const folder = join(process.cwd(), "public/goresan");
const characters = new Map<string, string[]>();
for (const file of readdirSync(folder).filter((name) => name.endsWith(".json"))) {
  const unit = JSON.parse(readFileSync(join(folder, file), "utf8")) as { characters: WritingCharacter[] };
  for (const { char, strokes } of unit.characters) characters.set(char, strokes);
}

let seed = 11;
function random(): number {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const around = (size: number) => (random() * 2 - 1) * size;

/** Tulisan tangan tiruan: bergeser sampai `offset`, ukuran berubah sampai 8%, sedikit gemetar. */
function handwriting(d: string, offset = 6): StrokePoint[] {
  const points = resample(parseStrokePath(d), Math.max(6, Math.round(strokeLength(d) / 2)));
  const centerX = points.reduce((sum, point) => sum + point[0], 0) / points.length;
  const centerY = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const angle = random() * Math.PI * 2;
  const shift = Math.sqrt(random()) * offset;
  const scale = 1 + around(offset ? 0.08 : 0);
  return points.map(([x, y]) => [
    centerX + (x - centerX) * scale + Math.cos(angle) * shift + around(1),
    centerY + (y - centerY) * scale + Math.sin(angle) * shift + around(1),
  ]);
}

const strokesOf = (char: string) => characters.get(char)!;
/** Semua kana dan satu dari tiap 25 kanji. */
const sample = [...characters].filter(([char], index) => char < "\u3100" || index % 25 === 0);

describe("parseStrokePath", () => {
  it("membaca semua jalur di data goresan", () => {
    expect(characters.size).toBeGreaterThan(1000);
    for (const [char, strokes] of characters) {
      for (const d of strokes) {
        const inside = parseStrokePath(d).every(([x, y]) => x > -3 && x < 112 && y > -3 && y < 112);
        expect(inside, `${char} ${d}`).toBe(true);
        expect(strokeLength(d)).toBeGreaterThan(3);
      }
    }
  });

  it("membaca garis lurus, relatif, dan lengkung sambungan", () => {
    expect(parseStrokePath("M1,2h3v4l-1-1L9 9H1V2")).toEqual([[1, 2], [4, 2], [4, 6], [3, 5], [9, 9], [1, 9], [1, 2]]);
    expect(parseStrokePath("m10,10c0,5,5,10,10,10s10,5,10,10").at(-1)).toEqual([30, 30]);
    expect(() => parseStrokePath("M0,0A1,1")).toThrow();
    expect(() => parseStrokePath("M0,0C1,1,2")).toThrow();
  });
});

describe("resample", () => {
  it("membagi garis sama panjang dan menjaga kedua ujung", () => {
    const points = resample([[0, 0], [10, 0], [10, 30]], 5);
    expect(points).toEqual([[0, 0], [10, 0], [10, 10], [10, 20], [10, 30]]);
    expect(lengthOf(points)).toBe(40);
  });
});

describe("matchStroke", () => {
  it.each(["trace", "recall"] as const)("menerima tulisan yang benar dan menolak yang terbalik (%s)", (mode) => {
    let total = 0;
    let accepted = 0;
    for (const [char, strokes] of sample) {
      strokes.forEach((d, index) => {
        total += 1;
        if (matchStroke(handwriting(d), strokes, index, mode).kind === "ok") accepted += 1;
        expect(matchStroke(handwriting(d).reverse(), strokes, index, mode).kind, `${char} ${index + 1}`).toBe("reversed");
      });
    }
    expect(accepted / total).toBeGreaterThan(0.995);
  });

  it("tidak menerima goresan lain yang bukan tetangganya", () => {
    for (const [char, strokes] of sample) {
      strokes.forEach((_, index) => strokes.forEach((d, drawn) => {
        if (Math.abs(index - drawn) < 2) return;
        const match = matchStroke(handwriting(d, 0), strokes, index, "trace");
        expect(match, `${char} ${index + 1} diisi ${drawn + 1}`).toEqual(drawn > index ? { kind: "wrong-order", stroke: drawn + 1 } : { kind: "off" });
      }));
    }
  });

  it("menyebut urutan garis sejajar yang tertukar", () => {
    const three = strokesOf("三");
    const two = strokesOf("二");
    for (const mode of ["trace", "recall"] as const) {
      expect(matchStroke(handwriting(three[2]!), three, 0, mode)).toEqual({ kind: "wrong-order", stroke: 3 });
      expect(matchStroke(handwriting(three[1]!), three, 0, mode)).toEqual({ kind: "wrong-order", stroke: 2 });
      expect(matchStroke(handwriting(two[1]!), two, 0, mode)).toEqual({ kind: "wrong-order", stroke: 2 });
      // Garis pertama yang ditulis ulang bukan garis kedua.
      expect(matchStroke(handwriting(three[0]!), three, 1, mode)).toEqual({ kind: "off" });
    }
  });

  it("mengenali goresan yang berhenti di tengah dan sentuhan sekilas", () => {
    const strokes = strokesOf("一");
    const points = handwriting(strokes[0]!, 0);
    expect(matchStroke(points.slice(0, Math.floor(points.length * 0.4)), strokes, 0)).toEqual({ kind: "too-short" });
    expect(matchStroke([points[0]!], strokes, 0)).toEqual({ kind: "too-short" });
  });

  it("menolak goresan yang berhenti sebelum setengah jalan, juga goresan pendek", () => {
    for (const [char, strokes] of sample) {
      strokes.forEach((d, index) => {
        const points = resample(parseStrokePath(d), 101);
        for (const part of [36, 49]) expect(matchStroke(points.slice(0, part), strokes, index).kind, `${char} ${index + 1}`).not.toBe("ok");
      });
    }
    for (const char of ["ツ", "ぱ"]) {
      const strokes = strokesOf(char);
      const at = char === "ツ" ? 0 : 1;
      const points = resample(parseStrokePath(strokes[at]!), 101);
      expect(matchStroke(points.slice(0, 40), strokes, at), char).toEqual({ kind: "too-short" });
    }
  });

  it("menerima こ tanpa kait, tapi belokan siku tetap wajib", () => {
    for (const mode of ["trace", "recall"] as const) {
      const strokes = strokesOf("こ");
      const flat = strokePoints(strokes[0]!).slice(0, 21);
      expect(matchStroke(flat, strokes, 0, mode)).toEqual({ kind: "ok" });
      expect(matchStroke([...flat].reverse(), strokes, 0, mode)).toEqual({ kind: "reversed" });
      expect(matchStroke(strokePoints(strokes[0]!), strokes, 0, mode)).toEqual({ kind: "ok" });
    }
    const box = strokesOf("口");
    const corner = strokePoints(box[1]!);
    expect(matchStroke(corner.slice(0, 19), box, 1).kind).not.toBe("ok");
  });

  it("menolak garis lurus untuk goresan yang berbelok", () => {
    for (const char of ["く", "へ", "つ"]) {
      const strokes = strokesOf(char);
      const points = strokePoints(strokes[0]!);
      expect(matchStroke([points[0]!, points.at(-1)!], strokes, 0, "recall").kind, char).toBe("off");
    }
  });

  it("menerima lingkaran handakuten dari titik awal mana pun asal arahnya benar", () => {
    const strokes = strokesOf("ぱ");
    const index = strokes.length - 1;
    const ring = strokePoints(strokes[index]!).slice(0, -1);
    const turned = [...ring.slice(12), ...ring.slice(0, 13)];
    expect(matchStroke(turned, strokes, index).kind).toBe("ok");
    expect(matchStroke([...turned].reverse(), strokes, index).kind).toBe("reversed");
  });
});

describe("smoothPath", () => {
  it("membuat jalur svg dan kosong kalau tidak ada titik", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([[1, 2]])).toBe("M1 2L1 2");
    expect(smoothPath([[0, 0], [10, 0], [10, 10]])).toBe("M0 0Q10 0 10 5L10 10");
  });
});
