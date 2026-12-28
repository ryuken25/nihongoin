"use client";

import { Check, Minus, X } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/Button";
import { DateStamp } from "@/components/DateStamp";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { ResultTrain } from "@/components/ResultTrain";
import type { ExamId } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import { stripFurigana } from "@/lib/furigana";
import type { MockResult, MockResultReview } from "@/lib/mock/types";
import { toLocalDateKey } from "@/lib/review";

function Review({ review, index, furigana }: { review: MockResultReview; index: number; furigana: boolean }) {
  const skipped = review.selectedIndex === null;
  return (
    <details data-mock-review open={!review.correct} className="group min-w-0 rounded-lg border-2 border-line bg-surface">
      <summary className="flex min-h-13 cursor-pointer list-none items-start gap-3 rounded-lg p-4 lg:p-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-action">Soal {index + 1}</span>
          <span role="heading" aria-level={3} className="mt-1 block font-display text-lg font-bold leading-8"><Furigana text={review.question.prompt} enabled={furigana} /></span>
        </span>
        <span className={`flex shrink-0 items-center gap-1.5 text-sm font-medium ${review.correct ? "text-correct" : skipped ? "text-ink/70" : "text-wrong"}`}>
          {review.correct ? <Check aria-hidden size={18} /> : skipped ? <Minus aria-hidden size={18} /> : <X aria-hidden size={18} />}
          {review.correct ? "Benar" : skipped ? "Belum dijawab" : "Belum tepat"}
        </span>
      </summary>
      <div className="px-4 pb-4 lg:px-5 lg:pb-5">
        {!review.correct && review.selectedIndex !== null ? <p className="text-sm">Jawabanmu <Furigana text={review.question.choices[review.selectedIndex]?.text ?? "Pilihan gambar"} enabled={furigana} /></p> : null}
        <p className="mt-1 text-sm">Jawaban benar <Furigana text={review.question.choices[review.correctIndex]?.text ?? "Pilihan gambar"} enabled={furigana} /></p>
        <div className="mt-4"><h4 className="font-medium">Arti kalimat</h4><p className="mt-1 whitespace-pre-line text-sm text-ink/75"><Furigana text={review.translation} enabled={furigana} /></p></div>
        <div className="mt-4"><h4 className="font-medium">Alasan</h4><p className="mt-1 text-sm text-ink/75"><Furigana text={review.explanation} enabled={furigana} /></p></div>
        <details className="rincian mt-4 border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pt-2">{review.whyWrong.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}.</span><p className="mt-1"><Furigana text={entry.reason} enabled={furigana} /></p></li>)}</ul></details>
        {review.transcript.length ? <details className="rincian mt-4 border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pt-2">{review.transcript.map((segment, segmentIndex) => <div key={segmentIndex}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={furigana} /></p></div>)}</div></details> : null}
      </div>
    </details>
  );
}

export function MockResultView({ exam, result, furigana, onDone }: { exam: ExamId; result: MockResult; furigana: boolean; onDone: () => void }) {
  const weak = result.timedSections.filter((part) => part.correct < part.total);
  const scene = result.correct === result.total ? "benar" : result.percentage < 50 ? "belumTepat" : "hasil";
  return (
    <div data-mock-result className="flex min-w-0 flex-col gap-8 pb-6">
      <header className="flex min-w-0 flex-col gap-5 lg:max-w-3xl">
        <div className="flex items-center gap-4 sm:gap-6">
          <Lulu scene={scene} className="h-28 w-28 shrink-0 sm:h-40 sm:w-40" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-action">Simulasi selesai</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-4xl">{result.correct} dari {result.total} benar</h1>
            <p className="mt-1 text-lg text-ink/75">{result.percentage}% jawaban benar</p>
          </div>
          <span className="max-sm:hidden"><DateStamp exam={exam} dateKey={toLocalDateKey(new Date(result.submittedAt))} seed={String(result.submittedAt)} animate /></span>
        </div>
        <ResultTrain cars={result.reviews.map((review) => review.correct ? "right" : "missed")} />
        <p className="text-sm text-ink/75">{result.automatic ? "Waktu habis, jadi simulasi dikumpulkan otomatis. " : ""}Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      </header>
      <div className="grid min-w-0 gap-8 lg:grid-cols-2">
        <section aria-labelledby="nilai-bagian">
          <h2 id="nilai-bagian" className="font-display text-xl font-bold">Nilai per kelompok</h2>
          <div className="mt-3 divide-y-2 divide-line rounded-lg border-2 border-line bg-surface px-4">{result.scoringSections.map((part) => <div key={part.id} className="flex items-center justify-between gap-4 py-3"><Furigana text={part.label} enabled={furigana} /><span className="shrink-0 font-medium">{part.percentage}% <span className="text-sm font-normal text-ink/70">({part.correct}/{part.total})</span></span></div>)}</div>
        </section>
        <section aria-labelledby="perlu-dilatih">
          <h2 id="perlu-dilatih" className="font-display text-xl font-bold">Bagian yang perlu dilatih</h2>
          {weak.length ? <ul className="mt-3 divide-y-2 divide-line rounded-lg border-2 border-line bg-surface px-4">{weak.map((part) => <li key={part.id} className="flex items-center justify-between gap-4 py-2"><span className="min-w-0"><Furigana text={part.label} enabled={furigana} /><span className="block text-sm text-ink/70">{part.correct} dari {part.total} benar</span></span><Link href={`/latihan?bagian=${part.id}`} aria-label={`Latih ${stripFurigana(part.label)}`} className="press-light inline-flex min-h-11 shrink-0 items-center rounded-lg border border-line bg-surface px-4 font-medium hover:border-action">Latih</Link></li>)}</ul> : <p className="mt-3 text-ink/75">Semua bagian benar. Tidak ada yang perlu dilatih dari sesi ini.</p>}
        </section>
      </div>
      <Button size="lg" className="self-start" onClick={onDone}>Kembali ke Ujian</Button>
      <section aria-labelledby="pembahasan-simulasi">
        <h2 id="pembahasan-simulasi" className="font-display text-2xl font-bold">Pembahasan tiap soal</h2>
        <p className="mt-1 text-sm text-ink/70">Soal yang sudah benar dilipat. Ketuk untuk membukanya.</p>
        <div className="mt-4 flex flex-col gap-4 xl:grid xl:grid-cols-2 xl:items-start">{result.reviews.map((review, index) => <Review key={review.question.id} review={review} index={index} furigana={furigana} />)}</div>
      </section>
    </div>
  );
}
