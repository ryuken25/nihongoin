"use client";

import { Bookmark, BookmarkCheck, Check, Flag, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { BottomPanel } from "@/components/BottomPanel";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { PracticeAudio } from "@/components/PracticeAudio";
import { ProgressBar } from "@/components/ProgressBar";
import { SaveStatus } from "@/components/SaveStatus";
import { useGuest } from "@/components/GuestProvider";
import { QUESTION_TYPE_META } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import type { Question, Stimulus } from "@/content/schema";
import type { CompletedSession } from "@/lib/guest";
import { scheduleReview, toLocalDateKey } from "@/lib/review";
import { stimulusForQuestion } from "@/lib/practice";

interface PracticeSessionProps {
  questions: Question[];
  stimuli: Stimulus[];
}

const noFuriganaBeforeAnswer = new Set(["kanji_reading", "kanji_writing", "vocabulary_paraphrase"]);

function Hanamaru() {
  return (
    <svg role="img" aria-label="Hanamaru" viewBox="0 0 120 120" className="h-28 w-28 text-correct">
      <g fill="none" stroke="currentColor" strokeWidth="4">
        <circle cx="60" cy="60" r="18" />
        {[0, 60, 120, 180, 240, 300].map((angle) => <ellipse key={angle} cx="60" cy="25" rx="15" ry="22" transform={`rotate(${angle} 60 60)`} />)}
      </g>
      <path d="m49 60 8 8 16-19" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PracticeSession({ questions, stimuli }: PracticeSessionProps) {
  const router = useRouter();
  const { state, loading, updateGuest } = useGuest();
  const session = state.activeSession;
  const [interaction, setInteraction] = useState<{
    questionId: string;
    choiceIndex: number | null;
    checked: boolean;
  } | null>(null);
  const [result, setResult] = useState<CompletedSession | null>(null);
  const [resultWrongTypes, setResultWrongTypes] = useState<string[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const sessionQuestions = useMemo(() => {
    if (!session) return [];
    return session.questionIds.map((id) => questions.find((question) => question.id === id)).filter((question): question is Question => Boolean(question));
  }, [questions, session]);
  const firstUnanswered = sessionQuestions.findIndex(
    (item) => !session?.answers[item.id],
  );
  const answeredPrefix = firstUnanswered < 0
    ? Math.max(sessionQuestions.length - 1, 0)
    : firstUnanswered;
  const storedIndex = session?.currentIndex ?? 0;
  const restoredIndex = interaction === null
    ? Math.max(storedIndex, answeredPrefix)
    : storedIndex;
  const currentIndex = Math.min(
    restoredIndex,
    Math.max(sessionQuestions.length - 1, 0),
  );
  const question = sessionQuestions[currentIndex];
  const existingAnswer = question ? session?.answers[question.id] : undefined;
  const selected = interaction !== null && interaction.questionId === question?.id
    ? interaction.choiceIndex
    : existingAnswer?.choiceIndex ?? null;
  const checked = interaction !== null && interaction.questionId === question?.id
    ? interaction.checked
    : Boolean(existingAnswer);

  useEffect(() => {
    if (!loading && !session && !result) {
      router.replace(state.onboarding.step === "first_practice" ? "/" : "/latihan");
    }
  }, [loading, result, router, session, state.onboarding.step]);

  if (loading) {
    return <p className="mx-auto max-w-xl px-4 py-10">Memuat sesi…</p>;
  }

  if (result) {
    const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-5 px-4 py-8">
        {percentage >= 80 ? <Hanamaru /> : <Lulu scene="hasil" />}
        <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
        <section className="w-full rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Bagian yang perlu dilatih</h2>{resultWrongTypes.length > 0 ? <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}>{label}</li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu dilatih dari sesi ini.</p>}</section>
        <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
        <Button size="lg" onClick={() => router.push("/belajar")}>Kembali ke Belajar</Button>
      </div>
    );
  }

  if (!session || !question) {
    return <p className="mx-auto max-w-xl px-4 py-10">Sesi tidak ditemukan. Kembali ke pengaturan latihan…</p>;
  }

  const stimulus = stimulusForQuestion(question, stimuli);
  const answerChoice = question.choices[question.answerIndex];
  const furiganaBeforeAnswer = state.settings.furigana && !noFuriganaBeforeAnswer.has(question.type);
  const saved = state.savedQuestions.includes(question.id);
  const reported = state.reports.some((report) => report.questionId === question.id);

  function checkAnswer() {
    if (selected === null || checked || !question || !session) return;
    const correct = selected === question.answerIndex;
    const now = new Date();
    const today = toLocalDateKey(now);
    updateGuest((current) => {
      if (!current.activeSession) return current;
      const previousReview = current.reviews[question.id];
      const review = scheduleReview(previousReview, correct, now);
      const reviews = { ...current.reviews };
      if (review) reviews[question.id] = review;
      const previousActivity = current.activity[today] ?? { answered: 0, correct: 0, minutes: 0 };
      return {
        ...current,
        activeSession: { ...current.activeSession, answers: { ...current.activeSession.answers, [question.id]: { choiceIndex: selected, correct } } },
        reviews,
        activity: { ...current.activity, [today]: { answered: previousActivity.answered + 1, correct: previousActivity.correct + (correct ? 1 : 0), minutes: previousActivity.minutes + 1 } },
      };
    });
    setInteraction({ questionId: question.id, choiceIndex: selected, checked: true });
  }

  function nextQuestion() {
    if (!session || !question) return;
    if (currentIndex < sessionQuestions.length - 1) {
      updateGuest((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, currentIndex: currentIndex + 1 } } : current);
      requestAnimationFrame(() => headingRef.current?.focus());
      return;
    }
    const completed: CompletedSession = {
      id: session.id,
      exam: session.exam,
      total: sessionQuestions.length,
      correct: sessionQuestions.filter((item) => session.answers[item.id]?.correct).length,
      completedAt: new Date().toISOString(),
      firstPractice: session.firstPractice,
    };
    setResultWrongTypes([...new Set(sessionQuestions.filter((item) => !session.answers[item.id]?.correct).map((item) => QUESTION_TYPE_META[item.type].label))]);
    setResult(completed);
    updateGuest((current) => ({
      ...current,
      onboarding: session.firstPractice ? { ...current.onboarding, step: "complete" } : current.onboarding,
      activeSession: null,
      completedSessions: [...current.completedSessions, completed],
    }));
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl min-w-0 flex-col px-4 pt-4">
      <div className="flex items-center justify-between gap-3"><Button variant="ghost" className="px-2" onClick={() => router.push(session.firstPractice ? "/" : "/latihan")}>Simpan dan keluar</Button><span className="text-sm text-ink/70">{QUESTION_TYPE_META[question.type].label}</span></div>
      <div className="mt-3"><ProgressBar value={currentIndex + 1} max={sessionQuestions.length} label={`Soal ${currentIndex + 1} dari ${sessionQuestions.length}`} ariaLabel="Progres sesi latihan" /></div>
      <div className="mt-2 flex justify-end"><SaveStatus /></div>
      {process.env.NODE_ENV !== "production" && question.status === "draft" ? <p className="mt-3 text-xs font-medium text-ink/60">Soal draft untuk development</p> : null}
      {question.status === "ai_checked" ? <p className="mt-3 text-xs font-medium text-ink/60">Belum dicek pengajar</p> : null}
      <div className="flex flex-1 flex-col gap-5 py-6">
        {stimulus ? <section className="rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold" lang="ja">{stimulus.title}</h2><p className="mt-3 leading-8"><Furigana text={stimulus.text} enabled={state.settings.furigana} /></p></section> : null}
        {question.audioSegments.length > 0 ? <PracticeAudio key={question.id} segments={question.audioSegments} /> : null}
        <div className={noFuriganaBeforeAnswer.has(question.type) ? "rounded-[10px] border border-line bg-surface p-4" : undefined}>
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold leading-9 focus:outline-none"><Furigana text={question.prompt} enabled={checked ? state.settings.furigana : furiganaBeforeAnswer} /></h1>
          {question.type === "sentence_ordering" ? <p className="mt-2 text-sm text-ink/70">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
        </div>
        <div className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban">
          {question.choices.map((choice, index) => {
            const status = checked && index === question.answerIndex ? "correct" : checked && index === selected ? "wrong" : undefined;
            return <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} status={status} disabled={checked} onSelect={() => setInteraction({ questionId: question.id, choiceIndex: index, checked: false })}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={choice.imageAlt ?? ""} width={140} height={105} unoptimized className="max-w-full rounded-[10px]" /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>;
          })}
        </div>
        <Button variant="ghost" className="self-start px-2" aria-pressed={saved} onClick={() => updateGuest((current) => ({ ...current, savedQuestions: saved ? current.savedQuestions.filter((id) => id !== question.id) : [...current.savedQuestions, question.id] }))}>{saved ? <BookmarkCheck aria-hidden size={19} /> : <Bookmark aria-hidden size={19} />}{saved ? "Tersimpan" : "Simpan soal"}</Button>
      </div>
      {!checked ? <div className="sticky bottom-0 border-t border-line bg-paper py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><Button size="lg" className="w-full" disabled={selected === null} onClick={checkAnswer}>Cek jawaban</Button></div> : null}
      <BottomPanel open={checked} title="Pembahasan">
        <div className="flex min-w-0 flex-col gap-4">
          <p className={`flex items-start gap-2 font-medium ${existingAnswer?.correct || selected === question.answerIndex ? "text-correct" : "text-wrong"}`}>{existingAnswer?.correct || selected === question.answerIndex ? <Check aria-hidden className="shrink-0" /> : <X aria-hidden className="shrink-0" />}<span>{existingAnswer?.correct || selected === question.answerIndex ? "Benar." : "Belum tepat."} Yang benar <Furigana text={answerChoice?.text ?? answerChoice?.imageAlt ?? ""} enabled={state.settings.furigana} />.</span></p>
          <div><h3 className="font-medium">Arti kalimat</h3><p className="mt-1 text-sm text-ink/75">{question.translation}</p></div>
          <div><h3 className="font-medium">Alasan</h3><p className="mt-1 text-sm text-ink/75">{question.explanation}</p></div>
          <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pt-2">{question.whyWrong.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}. <Furigana text={question.choices[entry.choiceIndex]?.text ?? ""} enabled={state.settings.furigana} /></span><p className="mt-1">{entry.reason}</p></li>)}</ul></details>
          {question.audioSegments.length > 0 ? <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pt-2">{question.audioSegments.map((segment, index) => <div key={index}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={state.settings.furigana} /></p></div>)}</div></details> : null}
          <Button variant="ghost" className="self-start px-0" disabled={reported} onClick={() => updateGuest((current) => current.reports.some((report) => report.questionId === question.id) ? current : { ...current, reports: [...current.reports, { questionId: question.id, createdAt: new Date().toISOString() }] })}><Flag aria-hidden size={18} />{reported ? "Laporan tersimpan" : "Laporkan soal ini"}</Button>
          <Button size="lg" onClick={nextQuestion}>{currentIndex === sessionQuestions.length - 1 ? "Lihat hasil" : "Soal berikutnya"}</Button>
        </div>
      </BottomPanel>
    </div>
  );
}
