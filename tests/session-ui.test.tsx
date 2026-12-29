import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AnswerChoice } from "@/components/AnswerChoice";
import { BottomPanel } from "@/components/BottomPanel";
import { PracticeResultView } from "@/components/PracticeResultView";
import { SessionProgressTrack } from "@/components/SessionProgressTrack";
import { createDefaultGuestState } from "@/lib/guest";

vi.mock("@/components/GuestProvider", () => ({ useGuest: () => ({ state: createDefaultGuestState(), updateGuest: () => undefined }) }));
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
