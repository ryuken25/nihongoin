"use client";

import { Check, X } from "lucide-react";

import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { PEMERAN } from "@/config/pemeran";
import type { MockResult } from "@/lib/mock/types";

export function MockResultView({ result, furigana, onDone }: { result: MockResult; furigana: boolean; onDone: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-6 pb-6">
      <div>
        <p className="text-sm font-medium text-action">Simulasi selesai</p>
        <h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1>
        <p className="mt-2 text-xl text-ink/75">{result.percentage}% jawaban benar</p>
        {result.automatic ? <p className="mt-2 text-sm text-ink/70">Waktu habis, jadi simulasi dikumpulkan otomatis.</p> : null}
      </div>
      <p className="text-sm font-medium">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:gap-8">
      <section aria-labelledby="nilai-bagian">
        <h2 id="nilai-bagian" className="font-display text-xl font-bold">Persentase per kelompok nilai</h2>
        <div className="mt-3 divide-y-2 divide-line rounded-lg border-2 border-line bg-surface px-4">{result.scoringSections.map((part) => <div key={part.id} className="flex items-center justify-between gap-4 py-3"><Furigana text={part.label} enabled={furigana} /><span className="font-medium">{part.percentage}% <span className="text-sm font-normal text-ink/65">({part.correct}/{part.total})</span></span></div>)}</div>
      </section>
      <section aria-labelledby="nilai-blok">
        <h2 id="nilai-blok" className="font-display text-xl font-bold">Persentase per blok</h2>
        <div className="mt-3 divide-y-2 divide-line rounded-lg border-2 border-line bg-surface px-4">{result.timedSections.map((part) => <div key={part.id} className="flex items-center justify-between gap-4 py-3"><Furigana text={part.label} enabled={furigana} /><span className="font-medium">{part.percentage}%</span></div>)}</div>
      </section>
      </div>
      <section className="rounded-lg border-2 border-line bg-surface p-4"><h2 className="font-display text-xl font-bold">Bagian yang perlu dilatih</h2>{result.focusAreas.length ? <ul className="mt-2 list-disc pl-5 text-ink/75">{result.focusAreas.map((area) => <li key={area}><Furigana text={area} enabled={furigana} /></li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu dilatih dari sesi ini.</p>}</section>
      <section aria-labelledby="pembahasan-simulasi">
        <h2 id="pembahasan-simulasi" className="font-display text-2xl font-bold">Pembahasan tiap soal</h2>
        <div className="mt-4 flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:items-start">{result.reviews.map((review, index) => <article key={review.question.id} className="min-w-0 rounded-lg border-2 border-line bg-surface p-4 lg:p-5">
          <p className="text-sm font-medium text-action">Soal {index + 1}</p>
          <h3 className="mt-2 font-display text-lg font-bold leading-8"><Furigana text={review.question.prompt} enabled={furigana} /></h3>
          <p className={`mt-3 flex items-start gap-2 font-medium ${review.correct ? "text-correct" : "text-wrong"}`}>{review.correct ? <Check aria-hidden className="shrink-0" /> : <X aria-hidden className="shrink-0" />}<span>{review.correct ? "Benar" : "Belum tepat"}</span></p>
          <p className="mt-2 text-sm">Jawabanmu <Furigana text={review.selectedIndex === null ? "Tidak dijawab" : review.question.choices[review.selectedIndex]?.text ?? "Pilihan gambar"} enabled={furigana} /></p>
          <p className="mt-1 text-sm">Jawaban benar <Furigana text={review.question.choices[review.correctIndex]?.text ?? "Pilihan gambar"} enabled={furigana} /></p>
          <div className="mt-4"><h4 className="font-medium">Arti kalimat</h4><p className="mt-1 whitespace-pre-line text-sm text-ink/75"><Furigana text={review.translation} enabled={furigana} /></p></div>
          <div className="mt-4"><h4 className="font-medium">Alasan</h4><p className="mt-1 text-sm text-ink/75"><Furigana text={review.explanation} enabled={furigana} /></p></div>
          <details className="mt-4 border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pt-2">{review.whyWrong.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}.</span><p className="mt-1"><Furigana text={entry.reason} enabled={furigana} /></p></li>)}</ul></details>
          {review.transcript.length ? <details className="mt-4 border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pt-2">{review.transcript.map((segment, segmentIndex) => <div key={segmentIndex}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={furigana} /></p></div>)}</div></details> : null}
        </article>)}</div>
      </section>
      <Button size="lg" className="lg:self-start" onClick={onDone}>Kembali ke Ujian</Button>
    </div>
  );
}
