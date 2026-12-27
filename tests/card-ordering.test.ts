import { describe, expect, it } from "vitest";

import {
  insertAt,
  insertionIndexForPoint,
  isPointInside,
  moveItem,
  orderAnnouncement,
  reorderItem,
} from "@/lib/card-ordering";

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

describe("logika penggeseran urutan", () => {
  it("menentukan tempat jatuh pada baris mendatar dan tumpukan tegak", () => {
    const horizontal = [rect(0, 0, 50, 40), rect(60, 0, 50, 40), rect(120, 0, 50, 40)];
    expect(insertionIndexForPoint({ x: 10, y: 20 }, horizontal)).toBe(0);
    expect(insertionIndexForPoint({ x: 70, y: 20 }, horizontal)).toBe(1);
    expect(insertionIndexForPoint({ x: 200, y: 20 }, horizontal)).toBe(3);
    const vertical = [rect(0, 0, 200, 40), rect(0, 50, 200, 40), rect(0, 100, 200, 40)];
    expect(insertionIndexForPoint({ x: 20, y: 10 }, vertical)).toBe(0);
    expect(insertionIndexForPoint({ x: 20, y: 70 }, vertical)).toBe(1);
    expect(insertionIndexForPoint({ x: 20, y: 160 }, vertical)).toBe(3);
  });

  it("menolak jatuh di luar area", () => {
    const area = rect(10, 10, 100, 60);
    expect(isPointInside({ x: 50, y: 40 }, area)).toBe(true);
    expect(isPointInside({ x: 5, y: 40 }, area)).toBe(false);
    expect(isPointInside({ x: 50, y: 100 }, area)).toBe(false);
  });

  it("menyisipkan dan menggeser kartu dengan batas aman", () => {
    expect(insertAt(["a", "b"], "x", 1)).toEqual(["a", "x", "b"]);
    expect(insertAt(["a", "b"], "x", 99)).toEqual(["a", "b", "x"]);
    expect(reorderItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(reorderItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toMatchObject({ index: 0, changed: false });
    expect(moveItem(["a", "b", "c"], 2, 1)).toMatchObject({ index: 2, changed: false });
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual({ items: ["b", "a", "c"], index: 0, changed: true });
  });

  it("membuat pengumuman posisi baru", () => {
    expect(orderAnnouncement("料理を", 1, 4)).toBe("料理を pindah ke posisi 2 dari 4.");
  });
});
