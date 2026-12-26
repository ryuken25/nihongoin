"use client";

import { Bookmark, BookmarkCheck, Check, Flag, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { BottomPanel } from "@/components/BottomPanel";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { Genkouyoushi } from "@/components/Genkouyoushi";
import { Lulu } from "@/components/Lulu";
import { PracticeAudio } from "@/components/PracticeAudio";
import { ProgressBar } from "@/components/ProgressBar";
import { QuestionPrompt } from "@/components/QuestionPrompt";
import { SaveStatus } from "@/components/SaveStatus";
import { useGuest } from "@/components/GuestProvider";
import { changeSavedQuestion } from "@/lib/progress";
import { QUESTION_TYPE_META } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import { getQuestionInstruction } from "@/config/question-instructions";
import type { Question, Stimulus } from "@/content/schema";
import type { CompletedSession } from "@/lib/guest";
import { getMarkedWords, stripFurigana } from "@/lib/furigana";
import { scheduleReview, toLocalDateKey } from "@/lib/review";
import { stimulusForQuestion } from "@/lib/practice";

interface PracticeSessionProps {
  questions: Question[];
  stimuli: Stimulus[];
}

const noFuriganaBeforeAnswer = new Set(["kanji_reading", "kanji_writing", "vocabulary_paraphrase"]);

function sentenceEnd(text: string | undefined): string {
  return text && /[。．.!！?？]$/u.test(text) ? "" : ".";
}

function Hanamaru() {
  return (
    <svg role="img" aria-label="Hanamaru" viewBox="0 0 120 120" className="h-28 w-28 text-hanamaru" fill="none">
      <g stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M61 55 C56 51 49 55 50 62 C51 70 62 73 68 67 C77 58 70 45 59 44 C45 43 37 55 40 68 C43 82 58 88 71 82 C80 78 84 68 81 59" />
        <path d="M59 17 C67 12 75 20 79 27 C87 24 98 27 99 37 C101 45 94 49 98 57 C105 64 106 74 98 80 C91 85 84 80 80 88 C77 98 68 103 59 98 C51 94 49 88 41 92 C31 97 23 90 24 80 C25 72 18 70 15 63 C11 53 18 45 27 43 C32 41 29 32 35 26 C42 18 50 23 59 17 Z" />
      </g>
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
  const [panelHeight, setPanelHeight] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);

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
  const questionId = question?.id;

  useEffect(() => {
    if (!loading && !session && !result) {
      router.replace(state.onboarding.step === "first_practice" ? "/" : "/latihan");
    }
  }, [loading, result, router, session, state.onboarding.step]);

  useEffect(() => {
    if (!checked) return;
    const frame = requestAnimationFrame(() => {
      const selectedChoice = choicesRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!selectedChoice) return;
      const top = selectedChoice.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [checked, panelHeight, questionId]);

  if (loading) {
    return <p className="mx-auto max-w-xl px-4 py-10">Memuat sesi…</p>;
  }

  if (result) {
    const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5 px-4 py-8">
        <div className="w-full">
          <div className="flex flex-col items-start gap-4">
            {percentage >= 80 ? <Hanamaru /> : <Lulu scene="hasil" />}
            <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
          </div>
        </div>
        <section className="w-full rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Bagian yang perlu dilatih</h2>{resultWrongTypes.length > 0 ? <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}>{label}</li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu dilatih dari sesi ini.</p>}</section>
        <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
        <SaveStatus />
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
  const isCorrect = existingAnswer?.correct ?? selected === question.answerIndex;
  const selectedChoice = selected === null ? undefined : question.choices[selected];
  const kanjiPanelText = question.type === "kanji_reading"
    ? getMarkedWords(question.prompt)[0]
    : question.type === "kanji_writing"
      ? stripFurigana(answerChoice?.text ?? "")
      : undefined;
  const promptContent = <>
    <QuestionPrompt headingRef={headingRef} prompt={question.prompt} instruction={getQuestionInstruction(question.type, "id")} furigana={checked ? state.settings.furigana : furiganaBeforeAnswer} />
    {question.type === "sentence_ordering" ? <p className="mt-2 text-sm text-ink/70">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
  </>;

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
      const attemptId = `${session.id}:${question.id}`;
      return {
        ...current,
        practiceAttempts: current.practiceAttempts.some((attempt) => attempt.id === attemptId) ? current.practiceAttempts : [...current.practiceAttempts, {
          id: attemptId,
          sessionId: session.id,
          questionId: question.id,
          choiceIndex: selected,
          correct,
          answeredAt: now.toISOString(),
          localDate: today,
        }],
        activeSession: { ...current.activeSession, answers: { ...current.activeSession.answers, [question.id]: { choiceIndex: selected, correct } } },
        reviews,
        lastAnsweredAt: { ...current.lastAnsweredAt, [question.id]: now.toISOString() },
        activity: { ...current.activity, [today]: { answered: previousActivity.answered + 1, correct: previousActivity.correct + (correct ? 1 : 0), minutes: previousActivity.minutes + 1 } },
      };
    });
    setInteraction({ questionId: question.id, choiceIndex: selected, checked: true });
  }

  function reportQuestion() {
    if (!question) return;
    const createdAt = new Date().toISOString();
    updateGuest((current) => current.reports.some((report) => report.questionId === question.id) ? current : { ...current, reports: [...current.reports, { questionId: question.id, createdAt }] });
    void fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: question.id, createdAt }),
    }).catch(() => undefined);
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
      <div className="mt-3"><ProgressBar value={Object.keys(session.answers).length} max={sessionQuestions.length} label={`Soal ${currentIndex + 1} dari ${sessionQuestions.length}`} ariaLabel="Progres sesi latihan" /></div>
      <div className="mt-2 flex justify-end"><SaveStatus /></div>
      {process.env.NODE_ENV !== "production" && question.status === "draft" ? <p className="mt-3 text-xs font-medium text-ink/60">Soal draft untuk development</p> : null}
      {question.status === "ai_checked" ? <p className="mt-3 text-xs font-medium text-ink/60">Belum dicek pengajar</p> : null}
      <div className="flex flex-1 flex-col gap-5 py-6" style={{ paddingBottom: checked ? panelHeight : undefined }}>
        {stimulus ? <section className="rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold" lang="ja">{stimulus.title}</h2><p className="mt-3 leading-8"><Furigana text={stimulus.text} enabled={state.settings.furigana} /></p></section> : null}
        {question.audioSegments.length > 0 ? <PracticeAudio key={question.id} segments={question.audioSegments} /> : null}
        {promptContent}
        <div ref={choicesRef} className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban">
          {question.choices.map((choice, index) => {
            const status = checked && index === question.answerIndex ? "correct" : checked && index === selected ? "wrong" : undefined;
            return <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} status={status} disabled={checked} onSelect={() => setInteraction({ questionId: question.id, choiceIndex: index, checked: false })}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={choice.imageAlt ?? ""} width={140} height={105} unoptimized className="max-w-full rounded-[10px]" /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>;
          })}
        </div>
        <Button variant="ghost" className="self-start px-2" aria-pressed={saved} onClick={() => updateGuest((current) => changeSavedQuestion(current, question.id, saved, new Date().toISOString(), crypto.randomUUID()))}>{saved ? <BookmarkCheck aria-hidden size={19} /> : <Bookmark aria-hidden size={19} />}{saved ? "Tersimpan" : "Simpan soal"}</Button>
      </div>
      {!checked ? <div className="sticky bottom-0 border-t border-line bg-paper py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><Button size="lg" className="w-full" disabled={selected === null} onClick={checkAnswer}>Cek jawaban</Button></div> : null}
      <BottomPanel
        open={checked}
        title="Pembahasan"
        onHeightChange={setPanelHeight}
        footer={<Button size="lg" className="w-full" onClick={nextQuestion}>{currentIndex === sessionQuestions.length - 1 ? "Lihat hasil" : "Soal berikutnya"}</Button>}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <p className={`flex items-start gap-2 font-medium ${isCorrect ? "text-correct" : "text-wrong"}`}>{isCorrect ? <Check aria-hidden className="shrink-0" /> : <X aria-hidden className="shrink-0" />}<span>{isCorrect ? "Benar." : "Belum tepat."} Yang benar <Furigana text={answerChoice?.text ?? answerChoice?.imageAlt ?? ""} enabled={state.settings.furigana} />{sentenceEnd(answerChoice?.text ?? answerChoice?.imageAlt)}</span></p>
          {!isCorrect ? <p className="text-sm text-ink/75">Jawabanmu <Furigana text={selectedChoice?.text ?? selectedChoice?.imageAlt ?? ""} enabled={state.settings.furigana} />{sentenceEnd(selectedChoice?.text ?? selectedChoice?.imageAlt)}</p> : null}
          {kanjiPanelText ? <div><h3 className="font-medium">{question.type === "kanji_writing" ? "Jawaban kanji" : "Kata yang diuji"}</h3><Genkouyoushi text={kanjiPanelText} className="mt-2" /></div> : null}
          <div><h3 className="font-medium">Arti kalimat</h3><p className="mt-1 text-sm text-ink/75">{question.translation}</p></div>
          <div><h3 className="font-medium">Alasan</h3><p className="mt-1 text-sm text-ink/75">{question.explanation}</p></div>
          <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pt-2">{question.whyWrong.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}. <Furigana text={question.choices[entry.choiceIndex]?.text ?? ""} enabled={state.settings.furigana} /></span><p className="mt-1">{entry.reason}</p></li>)}</ul></details>
          {question.audioSegments.length > 0 ? <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pt-2">{question.audioSegments.map((segment, index) => <div key={index}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={state.settings.furigana} /></p></div>)}</div></details> : null}
          <Button variant="ghost" className="self-start px-0" disabled={reported} onClick={reportQuestion}><Flag aria-hidden size={18} />{reported ? "Laporan tersimpan" : "Laporkan soal ini"}</Button>
        </div>
      </BottomPanel>
    </div>
  );
}
