import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Genkouyoushi } from "@/components/Genkouyoushi";
import { QuestionPrompt } from "@/components/QuestionPrompt";

describe("tampilan prompt soal", () => {
  it("menaruh perintah kecil di luar h1 kalimat", () => {
    const html = renderToStaticMarkup(
      <QuestionPrompt
        prompt="毎朝、[[{起|お}きます]]。"
        instruction="Pilih cara baca kata yang digarisbawahi."
        furigana={false}
      />,
    );
    expect(html).toContain("<p lang=\"id\" class=\"mb-2 text-sm");
    expect(html).toContain("<h1");
    expect(html).toContain("毎朝、<span role=\"mark\" data-tested-word");
    expect(html).not.toContain("border-line");
    expect(html.indexOf("Pilih cara baca")).toBeLessThan(html.indexOf("毎朝"));
  });

  it("dapat memakai perintah Indonesia sebagai isi h1", () => {
    const html = renderToStaticMarkup(
      <QuestionPrompt
        prompt="Susun potongan katanya jadi kalimat yang benar."
        promptLanguage="id"
        furigana={false}
      />,
    );
    expect(html).toContain('<h1 lang="id"');
    expect(html).toContain(">Susun potongan katanya jadi kalimat yang benar.</h1>");
    expect(html).not.toContain("＿＿");
  });

  it("menggambar satu kotak persegi untuk setiap huruf jawaban", () => {
    const html = renderToStaticMarkup(<Genkouyoushi text="{漢字|かんじ}" />);
    expect(html).toContain("role=\"img\" aria-label=\"漢字\"");
    expect(html.match(/aspect-square/g)).toHaveLength(2);
    expect(html).toContain(">漢</span>");
    expect(html).toContain(">字</span>");
    expect(html).not.toContain("<svg");
  });
});
