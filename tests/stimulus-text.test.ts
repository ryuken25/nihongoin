import { describe, expect, it } from "vitest";

import { splitStimulusText } from "@/lib/stimulus-text";

describe("teks bacaan", () => {
  it("mempertahankan ganti baris dan baris kosong di tengah", () => {
    expect(splitStimulusText("一\n\n二\r\n三\n")).toEqual([{ kind: "lines", lines: ["一", "", "二", "三"] }]);
  });

  it("menjadikan baris berpemisah sebagai tabel tanpa merusak furigana", () => {
    expect(splitStimulusText("{案内|あんない}\nＡ｜{十時|じゅうじ}\nＢ｜九時\n終わり")).toEqual([
      { kind: "lines", lines: ["{案内|あんない}"] },
      { kind: "table", rows: [["Ａ", "{十時|じゅうじ}"], ["Ｂ", "九時"]] },
      { kind: "lines", lines: ["終わり"] },
    ]);
  });

  it("memisahkan tabel dengan jumlah kolom berbeda", () => {
    expect(splitStimulusText("Ａ｜一\nＢ｜二｜三").map((block) => block.kind)).toEqual(["table", "table"]);
  });
});
