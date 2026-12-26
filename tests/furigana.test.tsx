import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Furigana } from "@/components/Furigana";
import {
  getFuriganaReading,
  getMarkedWords,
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

  it("memecah kata bertanda bersama furigana", () => {
    expect(parseFurigana("この[[{店|みせ}]]へ行く")).toEqual([
      { type: "text", value: "この" },
      { type: "target", value: "{店|みせ}" },
      { type: "text", value: "へ行く" },
    ]);
    expect(stripFurigana("この[[{店|みせ}]]へ行く")).toBe("この店へ行く");
    expect(getFuriganaReading("この[[{店|みせ}]]へ行く")).toBe("このみせへ行く");
    expect(getMarkedWords("この[[{店|みせ}]]と[[家]]")).toEqual(["店", "家"]);
  });

  it("menolak sintaks furigana rusak", () => {
    expect(isValidFuriganaSyntax("{漢字|かんじ}")).toBe(true);
    expect(isValidFuriganaSyntax("plain")).toBe(true);
    expect(isValidFuriganaSyntax("{漢字|かんじ")).toBe(false);
    expect(isValidFuriganaSyntax("{漢字}")).toBe(false);
    expect(isValidFuriganaSyntax("漢字|かんじ")).toBe(false);
    expect(isValidFuriganaSyntax("{|かんじ}")).toBe(false);
    expect(isValidFuriganaSyntax("{漢字|}")).toBe(false);
    expect(isValidFuriganaSyntax("[[{漢字|かんじ}]]")).toBe(true);
    expect(isValidFuriganaSyntax("[[漢字")).toBe(false);
    expect(isValidFuriganaSyntax("漢字]]")).toBe(false);
    expect(isValidFuriganaSyntax("[[]]")).toBe(false);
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

  it("menggarisbawahi kata bertanda tanpa membacakan tandanya", () => {
    const html = renderToStaticMarkup(
      <Furigana text="この[[{店|みせ}]]へ行く" />,
    );
    expect(html).toContain("data-tested-word");
    expect(html).toContain("role=\"mark\"");
    expect(html).toContain("underline");
    expect(html).toContain("<ruby>店");
    expect(html).not.toContain("[[");
    expect(html).not.toContain("]]");
  });

  it("menjaga setiap garis kosong sebagai satu unit yang tidak terpotong", () => {
    const html = renderToStaticMarkup(
      <Furigana text="おにぎり ＿＿＿ ください。 ___" enabled={false} />,
    );
    expect(html.match(/data-sentence-blank/g)).toHaveLength(2);
    expect(html).toContain('data-sentence-blank="true" class="inline-block whitespace-nowrap">＿＿＿</span>');
    expect(html).toContain('data-sentence-blank="true" class="inline-block whitespace-nowrap">___</span>');
  });
});
