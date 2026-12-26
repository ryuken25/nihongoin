"use client";

import { ArrowRight, CalendarDays, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/Button";
import { Lulu } from "@/components/Lulu";
import { ProgressBar } from "@/components/ProgressBar";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO } from "@/config/exams";
import type { Question } from "@/content/schema";
import { addDaysToDateKey, isReviewDue, toLocalDateKey } from "@/lib/review";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";

export function HomeDashboard({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const exam = state.onboarding.exam;
  const today = toLocalDateKey(new Date());
  const activity = state.activity[today] ?? { answered: 0, correct: 0, minutes: 0 };
  const target = state.onboarding.targetMinutes ?? 5;
  const dueIds = Object.entries(state.reviews)
    .filter(([, review]) => isReviewDue(review, today))
    .map(([id]) => id)
    .filter((id) => questions.some((question) => question.id === id && question.exam === exam));
  const daysSinceMonday = (new Date().getDay() + 6) % 7;
  const weekDays = Array.from({ length: daysSinceMonday + 1 }, (_, index) =>
    addDaysToDateKey(today, index - daysSinceMonday),
  );
  const studyDays = weekDays.filter((day) => (state.activity[day]?.answered ?? 0) > 0).length;

  function start(count: number, questionIds?: string[]) {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam,
      count,
      questionIds,
      seed,
      todayKey: today,
      reviews: state.reviews,
      lastAnsweredAt: state.lastAnsweredAt,
    });
    const session = makeActiveSession(selected, exam, false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-action">{EXAM_INFO[exam].name}</p>
        <h1 className="mt-1 font-display text-3xl font-bold">Mau belajar apa hari ini?</h1>
      </header>
      {state.activeSession ? (
        <section className="rounded-[10px] border border-action bg-surface p-4">
          <h2 className="font-display text-lg font-bold">Sesi masih tersimpan</h2>
          <p className="mt-1 text-sm text-ink/70">Lanjut dari soal {state.activeSession.currentIndex + 1} tanpa mengulang jawaban.</p>
          <Button className="mt-3" onClick={() => router.push("/latihan/sesi")}>Lanjutkan sesi <ArrowRight aria-hidden size={18} /></Button>
        </section>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Button size="lg" disabled={!questions.some((question) => question.exam === exam)} onClick={() => start(5)}>Latihan 5 menit <ArrowRight aria-hidden size={20} /></Button>
        <Button size="lg" variant="secondary" onClick={() => router.push("/ujian")}>Coba simulasi mini <ArrowRight aria-hidden size={20} /></Button>
      </div>
      {!questions.some((question) => question.exam === exam) ? (
        <section className="rounded-[10px] border border-line bg-surface p-4 text-sm text-ink/70"><Lulu scene="kosong" /><p>Soal latihan untuk level ini belum tersedia. Pilih N5 untuk memakai 20 soal draft saat development.</p></section>
      ) : null}
      <section aria-labelledby="progres-hari-ini" className="rounded-[10px] border border-line bg-surface p-4">
        <h2 id="progres-hari-ini" className="font-display text-xl font-bold">Progres hari ini</h2>
        <div className="mt-4"><ProgressBar value={activity.minutes} max={target} label={`${activity.minutes} dari ${target} menit`} ariaLabel="Progres target harian" /></div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/75"><span>{activity.answered} soal dijawab</span><span>{activity.correct} jawaban benar</span></div>
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/70"><CalendarDays aria-hidden size={18} /> {studyDays} hari belajar minggu ini</p>
      </section>
      <section aria-labelledby="judul-ulangan" className="rounded-[10px] border border-line bg-surface p-4">
        <div className="flex items-start gap-3"><RotateCcw aria-hidden className="mt-1 shrink-0 text-action" /><div><h2 id="judul-ulangan" className="font-display text-xl font-bold">Waktunya diulang</h2><p className="mt-1 text-sm text-ink/70">{dueIds.length} soal menunggu untuk diulang.</p></div></div>
        {dueIds.length > 0 ? <Button className="mt-4" variant="secondary" onClick={() => start(20, dueIds)}>Mulai ulangan <ArrowRight aria-hidden size={18} /></Button> : null}
      </section>
    </div>
  );
}
