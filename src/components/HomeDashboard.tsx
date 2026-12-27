"use client";

import { ArrowRight, CalendarDays, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { ProgressBar } from "@/components/ProgressBar";
import { useGuest } from "@/components/GuestProvider";
import type { LessonChapterListing } from "@/content/lesson-reader";
import { makePlannedSession } from "@/lib/planned-session";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { addDaysToDateKey, isReviewDue, toLocalDateKey } from "@/lib/review";

export function HomeDashboard({ chapters }: { chapters: LessonChapterListing[] }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const contentState = useExamContent();
  const [notice, setNotice] = useState<string | null>(null);
  const exam = state.onboarding.exam;
  const questions = contentState.content?.questions ?? [];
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
  const visibleChapters = chapters.filter((chapter) => chapter.exam === exam);

  function startRandom() {
    const session = makePlannedSession(state, questions, "random");
    if (!session) {
      setNotice("Soal latihan acak untuk ujian ini belum cukup.");
      return;
    }
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  function startReview(questionIds: string[]) {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam,
      count: 20,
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

  if (!contentState.content) {
    return <ExamContentNotice state={contentState} />;
  }

  return (
    <div className="flex min-w-0 flex-col gap-7">
      <header>
        <h1 className="mt-1 font-display text-3xl font-bold">Mau belajar apa hari ini?</h1>
      </header>

      {state.activeSession ? (
        <section className="rounded-[10px] border border-action bg-surface p-4">
          <h2 className="font-display text-lg font-bold">Sesi masih tersimpan</h2>
          <p className="mt-1 text-sm text-ink/70">Lanjut dari soal {state.activeSession.currentIndex + 1} tanpa mengulang jawaban.</p>
          <Button className="mt-3" onClick={() => router.push("/latihan/sesi")}>Lanjutkan sesi <ArrowRight aria-hidden size={18} /></Button>
        </section>
      ) : null}

      <section aria-labelledby="latihan-acak" className="rounded-[10px] border border-line bg-surface p-4">
        <h2 id="latihan-acak" className="font-display text-xl font-bold">Latihan acak</h2>
        <p className="mt-1 text-sm text-ink/70">Sepuluh soal campur dari ujian pilihanmu, langsung tanpa materi.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button size="lg" onClick={startRandom}>Mulai latihan acak <ArrowRight aria-hidden size={20} /></Button>
          <Button size="lg" variant="secondary" onClick={() => router.push("/ujian")}>Coba simulasi mini</Button>
        </div>
        {notice ? <p role="alert" className="mt-3 text-sm text-wrong">{notice}</p> : null}
      </section>

      {visibleChapters.map((chapter) => (
        <section key={chapter.id} aria-labelledby={`bab-${chapter.id}`} className="rounded-[10px] border border-line bg-surface p-4">
          <p className="text-sm font-medium text-action">Hidup di Jepang bareng Raka</p>
          <h2 id={`bab-${chapter.id}`} className="mt-1 font-display text-xl font-bold"><Furigana text={chapter.title} enabled={state.settings.furigana} /></h2>
          <div className="mt-3">
            {chapter.levels.map((level) => {
              const content = (
                <>
                  <span className="min-w-0">
                    <Furigana text={level.title} enabled={state.settings.furigana} className="block font-medium" />
                    <span className="mt-1 block text-sm text-ink/65">
                      {level.status === "ready" ? `${level.cardCount} kartu, ${Math.min(10, level.questionCount)} soal` : "Masih disiapkan"}
                    </span>
                    {state.stamps[level.lessonId] ? <span className="mt-1 block text-sm text-correct">Stempel didapat</span> : null}
                  </span>
                  {level.status === "ready" ? <ArrowRight aria-hidden className="shrink-0 text-action" size={19} /> : null}
                </>
              );
              return level.status === "ready" ? (
                <Link key={level.id} href={`/belajar/${chapter.exam}/${chapter.id}/${level.id}`} className="flex min-h-16 items-center justify-between gap-3 border-t border-line py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                  {content}
                </Link>
              ) : (
                <div key={level.id} className="flex min-h-16 items-center border-t border-line py-3 text-ink/70">{content}</div>
              );
            })}
          </div>
        </section>
      ))}

      {visibleChapters.length === 0 ? (
        <section className="rounded-[10px] border border-line bg-surface p-4 text-sm text-ink/70">
          <Lulu scene="kosong" />
          <p>Materi untuk ujian ini masih disiapkan. Latihan acak tetap mengikuti soal yang tersedia.</p>
        </section>
      ) : null}

      <section aria-labelledby="progres-hari-ini" className="rounded-[10px] border border-line bg-surface p-4">
        <h2 id="progres-hari-ini" className="font-display text-xl font-bold">Progres hari ini</h2>
        <div className="mt-4"><ProgressBar value={activity.minutes} max={target} label={`${activity.minutes} dari ${target} menit`} ariaLabel="Progres target harian" /></div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/75"><span>{activity.answered} soal dijawab</span><span>{activity.correct} jawaban benar</span></div>
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/70"><CalendarDays aria-hidden size={18} /> {studyDays} hari belajar minggu ini</p>
      </section>

      <section aria-labelledby="judul-ulangan" className="rounded-[10px] border border-line bg-surface p-4">
        <div className="flex items-start gap-3"><RotateCcw aria-hidden className="mt-1 shrink-0 text-action" /><div><h2 id="judul-ulangan" className="font-display text-xl font-bold">Waktunya diulang</h2><p className="mt-1 text-sm text-ink/70">{dueIds.length} soal menunggu untuk diulang.</p></div></div>
        {dueIds.length > 0 ? <Button className="mt-4" variant="secondary" onClick={() => startReview(dueIds)}>Mulai ulangan <ArrowRight aria-hidden size={18} /></Button> : null}
      </section>
    </div>
  );
}
