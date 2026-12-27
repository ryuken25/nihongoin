import { readFileSync } from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AnswerChoice } from "@/components/AnswerChoice";
import { BottomPanel } from "@/components/BottomPanel";
import { PracticeResultView } from "@/components/PracticeResultView";
import { SessionProgressTrack } from "@/components/SessionProgressTrack";

vi.mock("@/components/SaveStatus", () => ({ SaveStatus: () => null }));

describe("jalur kemajuan sesi", () => {
  it("menampilkan satu titik per soal dengan titik sekarang lebih besar", () => {
    const html = renderToStaticMarkup(
      <SessionProgressTrack value={2} max={5} currentIndex={2} label="Soal 3 dari 5" meta="Bentuk tata bahasa" />,
    );
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="2"');
    expect(html).toContain("Soal 3 dari 5");
    expect(html).toContain("Bentuk tata bahasa");
    expect(html).not.toContain("%");
    expect(html).not.toContain("truncate");
    expect(html.match(/data-station-dot=/g)).toHaveLength(5);
    expect(html.match(/data-station-current="true"/g)).toHaveLength(1);
    expect(html).toContain("h-5 w-5");
    expect(html).not.toContain("data-station-marker");
  });

  it("memakai satu penanda kalau soal lebih dari 12", () => {
    const html = renderToStaticMarkup(
      <SessionProgressTrack value={13} max={20} currentIndex={13} label="Soal 14 dari 20" />,
    );
    expect(html).toContain('aria-valuenow="13"');
    expect(html).toContain('aria-valuemax="20"');
    expect(html).toContain("data-station-marker");
    expect(html).not.toContain("data-station-dot");
  });
});

describe("pilihan jawaban bersama simulasi", () => {
  it("tidak membocorkan benar atau salah sebelum status diberikan", () => {
    const html = renderToStaticMarkup(
      <AnswerChoice marker="1" selected>すみません</AnswerChoice>,
    );
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('data-answer-status="selected"');
    expect(html).not.toContain("Benar");
    expect(html).not.toContain("Salah");
    expect(html).not.toContain("data-pen-mark");
  });
});

describe("panel pembahasan", () => {
  it("tidak modal, tanpa lapisan gelap, dan maksimal 55 persen layar di HP", () => {
    const html = renderToStaticMarkup(
      <BottomPanel open title="Pembahasan" footer={<button type="button">Soal berikutnya</button>}>
        Benar
      </BottomPanel>,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-labelledby=');
    expect(html).not.toContain("aria-modal");
    expect(html).not.toContain("bg-overlay");
    expect(html).toContain("sr-only");
    expect(html).toContain("max-h-[55dvh]");
    expect(html).toContain("overflow-y-auto");
  });
});

describe("kalimat Lulu di hasil", () => {
  it.each([
    { correct: 2, total: 2, line: "Semua benar. Lulu ikut bangga!" },
    { correct: 1, total: 2, line: "Sedikit lagi. Yuk ulang yang tadi meleset." },
    { correct: 0, total: 2, line: "Pelan-pelan saja. Kita ulang bareng, ya." },
  ])("memakai kalimat sesuai hasil $correct dari $total", ({ correct, total, line }) => {
    const html = renderToStaticMarkup(
      <PracticeResultView
        result={{
          id: "hasil-kalimat",
          exam: "n5",
          total,
          correct,
          completedAt: "2026-01-02T00:00:00.000Z",
          firstPractice: false,
        }}
        resultDetails={null}
        resultWrongTypes={[]}
        stories={[]}
        furigana={false}
        storyEnabled={false}
        onPracticeAgain={() => undefined}
        onBack={() => undefined}
      />,
    );
    expect(html).toContain(line);
  });
});

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4]
    .map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(first: string, second: string): number {
  const high = Math.max(luminance(first), luminance(second));
  const low = Math.min(luminance(first), luminance(second));
  return (high + 0.05) / (low + 0.05);
}

function readVariables(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/--c-([\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((match) => [match[1]!, match[2]!]),
  );
}

describe("kontras warna jalur", () => {
  const css = readFileSync(path.join(process.cwd(), "src", "app", "globals.css"), "utf8");
  const lightBlock = /:root,\s*\[data-theme="light"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  const darkBlock = /\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  const light = readVariables(lightBlock);
  const dark = readVariables(darkBlock);
  const lineIds = ["n5", "n4", "n3", "n2", "n1", "jft"] as const;

  it("memenuhi 4.5 untuk keenam jalur di dua tema", () => {
    for (const id of lineIds) {
      const lightAction = new RegExp(
        `\\[data-line="${id}"\\]\\s*\\{\\s*--c-action:\\s*(#[0-9a-fA-F]{6});`,
      ).exec(css)?.[1];
      const darkAction = new RegExp(
        `\\[data-theme="dark"\\]\\[data-line="${id}"\\][\\s\\S]*?--c-action:\\s*(#[0-9a-fA-F]{6});`,
      ).exec(css)?.[1];
      expect(lightAction, `action terang ${id}`).toBeTruthy();
      expect(darkAction, `action gelap ${id}`).toBeTruthy();
      for (const background of ["paper", "surface", "soft"] as const) {
        expect(contrast(lightAction!, light[background]!), `${id} terang di ${background}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(darkAction!, dark[background]!), `${id} gelap di ${background}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(light["action-contrast"]!, lightAction!), `${id} terang kontras`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark["action-contrast"]!, darkAction!), `${id} gelap kontras`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
