"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/Button";
import { DateStamp } from "@/components/DateStamp";
import { LuluStage } from "@/components/LuluStage";
import { Review } from "@/components/MockResultView";
import { TrainCars } from "@/components/ResultTrain";
import { EXAM_INFO, QUESTION_TYPE_META, timedSections, type ExamId } from "@/config/exams";
import { tryoutMinutes } from "@/config/tryout";
import { cn } from "@/lib/cn";
import type { MockEstimate, MockResult, MockResultReview, PublicMockStimulus } from "@/lib/mock/types";
import { toLocalDateKey } from "@/lib/review";

type Filter = "salah" | "kosong" | "semua";

function duration(milliseconds: number): string {
  const minutes = Math.max(1, Math.round(milliseconds / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} jam${minutes % 60 ? ` ${minutes % 60} menit` : ""}` : `${minutes} menit`;
}

function verdict(exam: ExamId, estimate: MockEstimate): string {
  if (exam === "jft") return estimate.level ? `Perkiraan levelmu ${estimate.level}.` : "Belum sampai batas A1, yaitu 145.";
  const low = estimate.sections.filter((section) => section.minimum !== null && section.score < section.minimum);
  if (estimate.passed) return `Kira-kira lulus. Batas ${EXAM_INFO[exam].shortName} itu ${estimate.passScore}.`;
  if (estimate.passScore !== null && estimate.total < estimate.passScore) return `Kurang ${estimate.passScore - estimate.total} lagi untuk sampai batas lulus ${estimate.passScore}.`;
  return `Totalnya cukup, tapi ${low.map((section) => section.label).join(" dan ")} belum sampai batas minimum.`;
}

function ScoreRail({ score, max, minimum }: { score: number; max: number; minimum: number | null }) {
  const place = (value: number) => `${(value / max) * 100}%`;
  return (
    <span aria-hidden className="relative mx-2.5 mt-2 flex h-6 items-center">
      <span className="absolute inset-x-0 h-2.5 bg-line" />
      <span className="absolute left-0 h-2.5 bg-action" style={{ width: place(score) }} />
      {minimum !== null ? <span className="absolute h-6 w-1 -translate-x-1/2 bg-ink" style={{ left: place(minimum) }} /> : null}
      <span className="absolute h-5 w-5 -translate-x-1/2 rounded-full border-4 border-action bg-surface" style={{ left: place(score) }} />
    </span>
  );
}

export function TryoutResultView({ exam, result, estimate, stimuli, furigana, onDone }: {
  exam: ExamId;
  result: MockResult;
  estimate: MockEstimate;
  stimuli: PublicMockStimulus[];
  furigana: boolean;
  onDone: () => void;
}) {
  const wrong = result.reviews.filter((review) => !review.correct && review.selectedIndex !== null);
  const empty = result.reviews.filter((review) => review.selectedIndex === null);
  const [filter, setFilter] = useState<Filter>(wrong.length ? "salah" : empty.length ? "kosong" : "semua");
  const shown = filter === "salah" ? wrong : filter === "kosong" ? empty : result.reviews;
  const filled = Math.round(result.percentage / 10);
  const jft = exam === "jft";
  const types = result.types ?? [];
  const weakest = [...types].filter((item) => item.correct < item.total).sort((a, b) => a.correct / a.total - b.correct / b.total).slice(0, 3);
  const firstIndex = (sectionId: string) => result.reviews.findIndex((review) => review.question.timedSection === sectionId);
  const groups: Array<{ key: string; section: string; review: MockResultReview; items: MockResultReview[] }> = [];
  for (const review of shown) {
    const key = `${review.question.timedSection}:${review.question.type}`;
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(review);
    else groups.push({ key, section: timedSections[exam].find((item) => item.id === review.question.timedSection)?.label ?? "", review, items: [review] });
  }
  return (
    <div data-tryout-result className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-5 lg:max-w-3xl">
        <div className="flex items-center gap-4 sm:gap-6">
          <LuluStage scene={estimate.passed ? "benar" : result.percentage < 50 ? "belumTepat" : "hasil"} className="min-w-0 flex-1">
            <p className="text-sm font-bold">Perkiraan nilai {EXAM_INFO[exam].name}</p>
            <h1 className="font-judul text-3xl tabular-nums sm:text-5xl">{estimate.total} <span className="text-lg sm:text-2xl">dari {estimate.max}</span></h1>
            <p className="mt-1 text-pretty">{verdict(exam, estimate)}</p>
          </LuluStage>
          <span className="max-sm:hidden"><DateStamp exam={exam} dateKey={toLocalDateKey(new Date(result.submittedAt))} seed={String(result.submittedAt)} animate /></span>
        </div>
        <figure>
          <TrainCars label={`${result.correct} dari ${result.total} soal benar`} cars={Array.from({ length: 10 }, (_, index) => index < filled ? "right" : "missed")} />
          <figcaption className="mt-2">{result.correct} dari {result.total} soal benar. {result.automatic ? "Waktunya habis, jadi dikumpulkan otomatis." : `Selesai dalam ${duration(result.usedMs ?? 0)} dari ${duration(tryoutMinutes(exam) * 60_000)}.`}</figcaption>
        </figure>
      </header>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="rapor-tryout" className="panel min-w-0">
          <h2 id="rapor-tryout" className="font-judul text-2xl">Nilai per kelompok</h2>
          <ul className="mt-4 flex flex-col gap-6">
            {estimate.sections.map((section) => (
              <li key={section.id}>
                <p className="flex items-baseline justify-between gap-4"><span className="min-w-0 font-medium">{section.label}</span><span className="shrink-0 font-display text-2xl font-extrabold tabular-nums">{section.score}<span className="text-base font-bold text-ink/75"> / {section.max}</span></span></p>
                <ScoreRail score={section.score} max={section.max} minimum={section.minimum} />
                <p className="mt-1 text-sm text-ink/75">{section.correct} dari {section.total} benar{section.minimum === null ? "" : section.score >= section.minimum ? `, lewat batas minimum ${section.minimum}` : `, batas minimumnya ${section.minimum}`}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 border-t-2 border-line pt-4 text-sm text-ink/75">Ini perkiraan dari persentase jawaban benar, bukan nilai resmi. {jft ? "JFT-Basic" : "JLPT"} yang asli menghitung nilai dengan skalanya sendiri.</p>
        </section>

        <section aria-labelledby="per-mondai" className="panel min-w-0">
          <h2 id="per-mondai" className="font-judul text-2xl">Per jenis soal</h2>
          {timedSections[exam].map((section) => (
            <div key={section.id} className="mt-5">
              <h3 className="font-bold">{section.label}</h3>
              <ul className="mt-2 divide-y divide-line">
                {types.filter((item) => item.timedSection === section.id).map((item) => (
                  <li key={item.type} className="flex items-center gap-3 py-2">
                    {jft ? null : <span lang="ja" className="w-14 shrink-0 font-display text-sm font-extrabold">問題{item.number}</span>}
                    <span className="min-w-0 flex-1 text-sm sm:text-base">{QUESTION_TYPE_META[item.type].label}</span>
                    <span aria-hidden className="relative h-2.5 w-16 shrink-0 bg-line sm:w-24"><span className="absolute inset-y-0 left-0 bg-action" style={{ width: `${(item.correct / item.total) * 100}%` }} /></span>
                    <span className="w-12 shrink-0 text-right font-display font-extrabold tabular-nums">{item.correct}/{item.total}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>

      {weakest.length ? (
        <section aria-labelledby="latih-tryout" className="lg:max-w-3xl">
          <h2 id="latih-tryout" className="font-judul text-2xl">Latih ini dulu</h2>
          <ul className="mt-2 divide-y-2 divide-line border-y-2 border-line">
            {weakest.map((item) => (
              <li key={`${item.timedSection}-${item.type}`} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0 font-medium">{QUESTION_TYPE_META[item.type].label}<span className="block text-sm font-normal text-ink/75">{item.correct} dari {item.total} benar</span></span>
                <Link href={`/latihan?bagian=${item.timedSection}`} aria-label={`Latih ${QUESTION_TYPE_META[item.type].label}`} className="group inline-flex min-h-11 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><span className="papan-maju flex h-10 items-center bg-action pl-4 pr-6 font-display font-extrabold text-action-contrast transition-transform duration-100 group-hover:translate-x-0.5 motion-reduce:transition-none">Latih</span></Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Button size="lg" className="self-start" onClick={onDone}>Kembali ke Ujian</Button>

      <section aria-labelledby="pembahasan-tryout" className="min-w-0">
        <h2 id="pembahasan-tryout" className="font-judul text-2xl">Pembahasan</h2>
        <div role="group" aria-label="Soal yang ditampilkan" className="mt-3 flex flex-wrap gap-y-2">
          {([["salah", "Salah", wrong.length], ["kosong", "Kosong", empty.length], ["semua", "Semua", result.total]] as const).map(([value, label, count], index) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={cn("min-h-11 border-2 border-action px-4 font-display font-extrabold focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action", index > 0 && "-ml-0.5", filter === value ? "bg-action text-action-contrast" : "bg-surface text-action hover:bg-soft")}>{label} <span className="tabular-nums">{count}</span></button>
          ))}
        </div>
        {shown.length === 0 ? <p className="mt-4 text-ink/75">{filter === "salah" ? "Tidak ada jawaban yang salah." : "Semua soal sempat kamu jawab."}</p> : null}
        {groups.map((group) => (
          <section key={group.key} className="mt-7" aria-label={QUESTION_TYPE_META[group.review.question.type].label}>
            <h3 className="flex flex-wrap items-baseline gap-x-3 border-b-[6px] border-action pb-1.5">{group.review.question.part ? <span lang="ja" className="font-display text-lg font-extrabold">問題{group.review.question.part.number}</span> : null}<span className="font-bold">{QUESTION_TYPE_META[group.review.question.type].label}</span><span className="text-sm text-ink/75">{group.section}</span></h3>
            {group.items.map((review) => (
              <Review
                key={review.question.id}
                review={review}
                index={review.question.questionIndex - firstIndex(review.question.timedSection)}
                furigana={furigana}
                startOpen={false}
                stimulus={stimuli.find((item) => item.id === review.question.stimulusId)}
                replay
              />
            ))}
          </section>
        ))}
      </section>
    </div>
  );
}
