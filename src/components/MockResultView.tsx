"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { Button } from "@/components/Button";
import { DateStamp } from "@/components/DateStamp";
import { Furigana } from "@/components/Furigana";
import { LuluStage } from "@/components/LuluStage";
import { ResultTrain } from "@/components/ResultTrain";
import { StimulusText } from "@/components/StimulusText";
import { VoiceButton } from "@/components/VoiceBars";
import { questionVoiceUrl } from "@/config/voice";
import type { ExamId } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import { stripFurigana } from "@/lib/furigana";
import type { MockResult, MockResultReview, PublicMockStimulus } from "@/lib/mock/types";
import { toLocalDateKey } from "@/lib/review";

/** Coretan guru di lembar jawaban. Lingkaran untuk yang benar, garis miring untuk yang meleset. */
function PenMark({ kind }: { kind: "right" | "wrong" }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className={`pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 ${kind === "right" ? "text-correct" : "text-wrong"}`} fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round">
      <path d={kind === "right" ? "M18 5C9 5 4 11 4 18s6 13 14 13c9 0 14-6 14-14C32 10 27 4 18 4" : "M6 30 30 6"} />
    </svg>
  );
}

export function Review({ review, index, furigana, startOpen = !review.correct, stimulus, replay = false }: { review: MockResultReview; index: number; furigana: boolean; startOpen?: boolean; stimulus?: PublicMockStimulus; replay?: boolean }) {
  const skipped = review.selectedIndex === null;
  const fold = "min-h-11 justify-start! font-bold text-action underline underline-offset-4";
  return (
    <details data-mock-review open={startOpen} className="rincian min-w-0 border-b-2 border-line">
      <summary className="min-h-16 py-4 focus-visible:outline-2 focus-visible:outline-action">
        <span className="flex min-w-0 flex-1 items-start gap-3 sm:gap-5">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center font-display text-xl font-extrabold">
            <span className="sr-only">Soal </span>
            {review.correct ? <PenMark kind="right" /> : skipped ? <span aria-hidden className="absolute inset-0 rounded-full border-2 border-dashed border-ink/45" /> : <PenMark kind="wrong" />}
            <span className="nomor-koreksi relative">{index + 1}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-bold ${review.correct ? "text-correct" : skipped ? "text-ink/75" : "text-wrong"}`}>{review.correct ? "Benar" : skipped ? "Belum dijawab" : "Belum tepat"}</span>
            <span role="heading" aria-level={3} className="block break-words font-display text-lg font-bold leading-8"><Furigana text={review.question.prompt} enabled={furigana} /></span>
          </span>
        </span>
      </summary>
      <div className="grid gap-x-10 gap-y-5 pb-6 sm:pl-16 lg:grid-cols-2">
        {stimulus ? <details className="rincian min-w-0 lg:col-span-2"><summary className={fold}>Teks bacaannya</summary><div className="border-2 border-ink/70 bg-surface p-4 sm:p-5">{stimulus.title ? <p lang="ja" className="mb-3 font-display text-lg font-bold"><Furigana text={stimulus.title} enabled={furigana} /></p> : null}<StimulusText text={stimulus.text} enabled={furigana} /></div></details> : null}
        {replay && review.question.audio?.audioSrc?.startsWith("/media/") ? <ReplayAudio sources={[review.question.audio.audioSrc, ...(review.question.spokenChoices ? [questionVoiceUrl(review.question.spokenChoices.file)] : [])]} /> : null}
        <ol className="flex min-w-0 flex-col gap-3">
          {review.question.choices.map((choice, choiceIndex) => {
            const right = choiceIndex === review.correctIndex;
            const picked = choiceIndex === review.selectedIndex;
            return (
              <li key={choiceIndex} className={`flex items-start gap-3 ${right || picked ? "" : "text-ink/75"}`}>
                <span aria-hidden className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${picked ? "border-ink bg-ink text-surface" : "border-ink/60"}`}>{right ? <PenMark kind="right" /> : picked ? <PenMark kind="wrong" /> : null}<span className={`relative ${picked ? "nomor-koreksi [--tepi:var(--c-ink)]" : ""}`}>{choiceIndex + 1}</span></span>
                <span className="min-w-0 flex-1 pt-0.5">
                  {choice.imageSrc ? <Image src={choice.imageSrc} alt={stripFurigana(choice.imageAlt ?? "Pilihan gambar")} width={140} height={105} unoptimized /> : <span className={`break-words ${right ? "font-bold" : ""}`}><Furigana text={choice.text ?? "Pilihan gambar"} enabled={furigana} /></span>}
                  {right || picked ? <span className={`block text-sm font-bold ${right ? "text-correct" : "text-wrong"}`}>{right && picked ? "Jawabanmu, benar" : right ? "Jawaban benar" : "Jawabanmu"}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="flex min-w-0 flex-col gap-3">
          <div><h4 className="font-bold">Arti kalimat</h4><p className="whitespace-pre-line text-ink/80"><Furigana text={review.translation} enabled={furigana} /></p></div>
          <div><h4 className="font-bold">Alasan</h4><p className="text-ink/80"><Furigana text={review.explanation} enabled={furigana} /></p></div>
          <div>
            <details className="rincian"><summary className={fold}>Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-2 pb-3 pt-1">{review.whyWrong.map((entry) => <li key={entry.choiceIndex} className="flex gap-3"><span className="w-4 shrink-0 text-right font-bold">{entry.choiceIndex + 1}</span><p className="min-w-0 text-ink/80"><Furigana text={entry.reason} enabled={furigana} /></p></li>)}</ul></details>
            {review.transcript.length ? <details className="rincian"><summary className={fold}>Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pb-3 pt-1">{review.transcript.map((segment, segmentIndex) => <div key={segmentIndex}><p className="font-bold">{PEMERAN[segment.speaker].name}</p><p lang="ja"><Furigana text={segment.script} enabled={furigana} /></p><p lang="ja" className="text-sm text-ink/75">{segment.reading}</p></div>)}</div></details> : null}
          </div>
        </div>
      </div>
    </details>
  );
}

/** Dengar lagi soal dan pilihannya, berurutan seperti saat try out. */
function ReplayAudio({ sources }: { sources: string[] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const next = useRef(0);
  function play(index: number) {
    const audio = audioRef.current;
    const source = sources[index];
    if (!audio || !source) {
      setPlaying(false);
      return;
    }
    next.current = index + 1;
    audio.src = source;
    setPlaying(true);
    void audio.play().catch(() => setPlaying(false));
  }
  return (
    <div className="lg:col-span-2">
      <audio ref={audioRef} preload="none" className="hidden" aria-hidden="true" onEnded={() => play(next.current)} />
      <VoiceButton speaking={playing} onClick={() => {
        if (!playing) return play(0);
        audioRef.current?.pause();
        setPlaying(false);
      }}>{playing ? "Hentikan suara" : "Dengar lagi"}</VoiceButton>
    </div>
  );
}

export function MockResultView({ exam, result, furigana, onDone }: { exam: ExamId; result: MockResult; furigana: boolean; onDone: () => void }) {
  const weak = result.timedSections.filter((part) => part.correct < part.total);
  const scene = result.correct === result.total ? "benar" : result.percentage < 50 ? "belumTepat" : "hasil";
  return (
    <div data-mock-result className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-5 lg:max-w-3xl">
        <div className="flex items-center gap-4 sm:gap-6">
          <LuluStage scene={scene} className="min-w-0 flex-1">
            <h1 className="font-judul text-2xl sm:text-4xl">{result.correct} dari {result.total} benar</h1>
            <p className="mt-1 text-ink/75">{result.percentage}% jawaban benar</p>
          </LuluStage>
          <span className="max-sm:hidden"><DateStamp exam={exam} dateKey={toLocalDateKey(new Date(result.submittedAt))} seed={String(result.submittedAt)} animate /></span>
        </div>
        <ResultTrain cars={result.reviews.map((review) => review.correct ? "right" : "missed")} />
        <p className="text-ink/75">{result.automatic ? "Waktu habis, jadi simulasi dikumpulkan otomatis. " : ""}Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      </header>
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <section aria-labelledby="nilai-bagian" className="panel">
          <h2 id="nilai-bagian" className="font-judul text-xl">Nilai per kelompok</h2>
          <ul className="mt-4 flex flex-col gap-5">
            {result.scoringSections.map((part) => (
              <li key={part.id}>
                <div className="flex items-baseline justify-between gap-4"><span className="min-w-0 font-medium"><Furigana text={part.label} enabled={furigana} /></span><span className="shrink-0 font-display text-lg font-extrabold">{part.percentage}% <span className="font-sans text-sm font-normal text-ink/75">({part.correct}/{part.total})</span></span></div>
                {/* Rel yang sudah dilewati, berhenti di persentase benar. */}
                <span aria-hidden className="relative mx-2.5 mt-2 flex h-5 items-center">
                  <span className="absolute inset-x-0 h-2 bg-line" />
                  <span className="absolute left-0 h-2 bg-action" style={{ width: `${part.percentage}%` }} />
                  <span className="absolute h-5 w-5 -translate-x-1/2 rounded-full border-4 border-action bg-surface" style={{ left: `${part.percentage}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="perlu-dilatih" className="panel">
          <h2 id="perlu-dilatih" className="font-judul text-xl">Bagian yang perlu dilatih</h2>
          {weak.length ? <ul className="mt-2 divide-y-2 divide-line">{weak.map((part) => <li key={part.id} className="flex items-center justify-between gap-4 py-2"><span className="min-w-0 font-medium"><Furigana text={part.label} enabled={furigana} /><span className="block text-sm font-normal text-ink/75">{part.correct} dari {part.total} benar</span></span><Link href={`/latihan?bagian=${part.id}`} aria-label={`Latih ${stripFurigana(part.label)}`} className="group inline-flex min-h-11 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><span className="papan-maju flex h-10 items-center bg-action pl-4 pr-6 font-display font-extrabold text-action-contrast transition-transform duration-100 group-hover:translate-x-0.5 motion-reduce:transition-none">Latih</span></Link></li>)}</ul> : <p className="mt-3 text-ink/75">Semua bagian benar. Tidak ada yang perlu dilatih dari sesi ini.</p>}
        </section>
      </div>
      <Button size="lg" className="self-start" onClick={onDone}>Kembali ke Ujian</Button>
      <section aria-labelledby="pembahasan-simulasi">
        <h2 id="pembahasan-simulasi" className="font-judul text-2xl">Pembahasan tiap soal</h2>
        <p className="mt-1 text-ink/75">Soal yang sudah benar dilipat. Ketuk untuk membukanya.</p>
        <div className="mt-4 border-t-2 border-line">{result.reviews.map((review, index) => <Review key={review.question.id} review={review} index={index} furigana={furigana} />)}</div>
      </section>
    </div>
  );
}
