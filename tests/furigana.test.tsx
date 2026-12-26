import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Furigana } from "@/components/Furigana";
import {
  getFuriganaReading,
  isValidFuriganaSyntax,
  parseFurigana,
  stripFurigana,
} from "@/lib/furigana";

describe("parser furigana", () => {
  it("memecah teks dan ruby", () => {
    expect(parseFurigana("{毎朝|まいあさ}、{学校|がっこう}へ行きます。")).toEqual([
      { type: "ruby", base: "毎朝", reading: "まいあさ" },
      { type: "text", value: "、" },
      { type: "ruby", base: "学校", reading: "がっこう" },
      { type: "text", value: "へ行きます。" },
    ]);
  });

  it("mengembalikan teks biasa kalau tidak ada furigana", () => {
    expect(parseFurigana("ただのテキスト")).toEqual([
      { type: "text", value: "ただのテキスト" },
    ]);
  });

  it("bisa mengambil base dan bacaan", () => {
    expect(stripFurigana("{漢字|かんじ}を{書|か}く")).toBe("漢字を書く");
    expect(getFuriganaReading("{漢字|かんじ}を{書|か}く")).toBe("かんじをかく");
  });

  it("menolak sintaks furigana rusak", () => {
    expect(isValidFuriganaSyntax("{漢字|かんじ}")).toBe(true);
    expect(isValidFuriganaSyntax("plain")).toBe(true);
    expect(isValidFuriganaSyntax("{漢字|かんじ")).toBe(false);
    expect(isValidFuriganaSyntax("{漢字}")).toBe(false);
    expect(isValidFuriganaSyntax("漢字|かんじ")).toBe(false);
    expect(isValidFuriganaSyntax("{|かんじ}")).toBe(false);
    expect(isValidFuriganaSyntax("{漢字|}")).toBe(false);
  });

  it("membiarkan input aneh sebagai teks tanpa error", () => {
    expect(parseFurigana("{{漢字|かんじ}}")).toEqual([
      { type: "text", value: "{" },
      { type: "ruby", base: "漢字", reading: "かんじ" },
      { type: "text", value: "}" },
    ]);
  });
});

describe("komponen Furigana", () => {
  it("merender tag ruby dengan lang ja", () => {
    const html = renderToStaticMarkup(
      <Furigana text="{漢字|かんじ}を書く" />,
    );
    expect(html).toContain('lang="ja"');
    expect(html).toContain("<ruby>漢字");
    expect(html).toContain("<rt");
    expect(html).toContain("かんじ");
    expect(html).toContain("を書く");
  });

  it("bisa dimatikan dan hanya menampilkan base", () => {
    const html = renderToStaticMarkup(
      <Furigana text="{漢字|かんじ}を書く" enabled={false} />,
    );
    expect(html).not.toContain("<rt");
    expect(html).not.toContain("かんじ");
    expect(html).toContain("漢字を書く");
  });

  it("aman dari HTML karena tidak memakai dangerouslySetInnerHTML", () => {
    const html = renderToStaticMarkup(
      <Furigana text={'<script>alert("x")</script> {漢字|かんじ}'} />,
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("<ruby>漢字");
  });
});
