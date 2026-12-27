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
import { LessonCardBody } from "@/components/LessonCard";
import { ChatReplyBoard, OrderingBoard, TapSentenceInput, WordPairBoard } from "@/components/LightActivities";
import { Lulu } from "@/components/Lulu";
import { PracticeAudio } from "@/components/PracticeAudio";
import { ProgressBar } from "@/components/ProgressBar";
import { QuestionPrompt } from "@/components/QuestionPrompt";
import { SaveStatus } from "@/components/SaveStatus";
import { StampBook } from "@/components/StampBook";
import { StoryLineView } from "@/components/StoryLineView";
import { useGuest } from "@/components/GuestProvider";
import { QUESTION_TYPE_META } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import { getQuestionInstruction } from "@/config/question-instructions";
import type { LessonCard, LessonLevel } from "@/content/lesson-schema";
import type { Question, Stimulus } from "@/content/schema";
import type { LessonStory } from "@/content/story-schema";
import type { ActiveSession, CompletedSession, SessionAnswer } from "@/lib/guest";
import { getMarkedWords, stripFurigana } from "@/lib/furigana";
import { createId } from "@/lib/id";
import { completeLessonLevel } from "@/lib/lesson-progress";
import { lessonConceptNames } from "@/lib/lesson-concepts";
import { recordStorySessionAnswer } from "@/lib/lesson-session";
import { buildLightweightActivities } from "@/lib/light-activities";
import { makePlannedSession } from "@/lib/planned-session";
import { isSentenceOrderingScaffold, practiceProgress, sentenceEnd, sentenceFromTokenOrder } from "@/lib/practice-display";
import { changeSavedQuestion } from "@/lib/progress";
import { scheduleReview, toLocalDateKey } from "@/lib/review";
import { stimulusForQuestion } from "@/lib/practice";
import { drawStoryReaction } from "@/lib/story-reactions";

interface PracticeSessionProps {
  questions: Question[];
  stimuli: Stimulus[];
  lessons?: LessonLevel[];
  stories?: LessonStory[];
}

interface Interaction {
  questionId: string;
  questionIndex: number;
  choiceIndex: number | null;
  checked: boolean;
  responseOrder?: number[];
}

interface ResultDetails {
  mode?: "random" | "level";
  lessonId?: string;
  questionIds: string[];
}

const noFuriganaBeforeAnswer = new Set(["kanji_reading", "kanji_writing", "vocabulary_paraphrase"]);

function answerFor(session: ActiveSession, questionId: string, index: number): SessionAnswer | undefined {
  const originalCount = session.questionIds.length - (session.retryQueuedIds?.length ?? 0);
  return index >= originalCount ? session.retryAnswers?.[index] : session.answers[questionId];
}

function sameOrder(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function relatedLessonCard(lesson: LessonLevel, question: Question): LessonCard | null {
  const concepts = question.tags.filter((tag) => tag.startsWith("concept:")).map((tag) => tag.slice(8));
  for (const card of lesson.cards) {
    if (card.type === "term" && card.terms.some((term) => concepts.includes(term.id))) return card;
    if (card.type === "pattern" && concepts.includes(card.conceptId)) return card;
  }
  for (const card of lesson.cards) {
    if (card.type === "mistake" && card.mistakes.some((mistake) => mistake.conceptIds.some((id) => concepts.includes(id)))) return card;
  }
  return null;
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

export function PracticeSession({ questions, stimuli, lessons = [], stories = [] }: PracticeSessionProps) {
  const router = useRouter();
  const { state, loading, updateGuest } = useGuest();
  const session = state.activeSession;
  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const [result, setResult] = useState<CompletedSession | null>(null);
  const [resultDetails, setResultDetails] = useState<ResultDetails | null>(null);
  const [resultWrongTypes, setResultWrongTypes] = useState<string[]>([]);
  const [panelHeight, setPanelHeight] = useState(0);
  const [referenceCardId, setReferenceCardId] = useState<string | null>(null);
  const [interlude, setInterlude] = useState(false);
  const [interludeComplete, setInterludeComplete] = useState(false);
  const [interludeUsed, setInterludeUsed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const materialLinkRef = useRef<HTMLButtonElement>(null);
  const referenceHeadingRef = useRef<HTMLHeadingElement>(null);

  const sessionQuestions = useMemo(() => {
    if (!session) return [];
    return session.questionIds.map((id) => questions.find((question) => question.id === id)).filter((question): question is Question => Boolean(question));
  }, [questions, session]);
  const firstUnanswered = sessionQuestions.findIndex(
    (item, index) => session ? !answerFor(session, item.id, index) : true,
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
  const existingAnswer = question && session ? answerFor(session, question.id, currentIndex) : undefined;
  const currentInteraction = interaction !== null && interaction.questionId === question?.id && interaction.questionIndex === currentIndex
    ? interaction
    : null;
  const selected = currentInteraction ? currentInteraction.choiceIndex : existingAnswer?.choiceIndex ?? null;
  const checked = currentInteraction ? currentInteraction.checked : Boolean(existingAnswer);
  const responseOrder = currentInteraction?.responseOrder ?? existingAnswer?.responseOrder ?? [];
  const questionId = question?.id;
  const originalCount = (session?.questionIds.length ?? 0) - (session?.retryQueuedIds?.length ?? 0);
  const isRetry = currentIndex >= originalCount;

  const lesson = lessons.find((item) => item.id === session?.lessonId) ?? null;
  const story = lesson ? stories.find((item) => item.lessonId === lesson.id) ?? null : null;
  const questionLesson = lesson ?? lessons.find((item) => question?.lessonIds?.includes(item.id)) ?? null;
  const referenceCard = questionLesson && referenceCardId
    ? questionLesson.cards.find((card) => card.id === referenceCardId) ?? null
    : null;
  const activityLesson = lesson ?? lessons.find((item) => sessionQuestions.some((itemQuestion) => itemQuestion.lessonIds?.includes(item.id))) ?? null;
  const activities = activityLesson && session?.mode
    ? buildLightweightActivities(activityLesson, sessionQuestions, session.seed)
    : null;
  const interludeActivity = activities?.interludes[0] ?? null;
  const tapActivity = question && session?.mode
    ? activities?.sentenceTaps.find((activity) => activity.sourceQuestionId === question.id) ?? null
    : null;

  useEffect(() => {
    if (!loading && !session && !result) {
      router.replace("/latihan");
    }
  }, [loading, result, router, session]);

  useEffect(() => {
    if (!checked || referenceCardId) return;
    const frame = requestAnimationFrame(() => {
      const selectedChoice = choicesRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!selectedChoice) return;
      const top = selectedChoice.getBoundingClientRect().top + window.scrollY - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [checked, panelHeight, questionId, referenceCardId]);

  useEffect(() => {
    if (!referenceCardId) return;
    const frame = requestAnimationFrame(() => referenceHeadingRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [referenceCardId]);

  useEffect(() => {
    if (!interlude) return;
    const frame = requestAnimationFrame(() => headingRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [interlude]);

  if (loading) {
    return <p className="mx-auto max-w-xl px-4 py-10">Memuat sesi…</p>;
  }

  function practiceAgain() {
    if (!resultDetails?.mode) {
      router.push("/latihan");
      return;
    }
    const next = makePlannedSession(state, questions, resultDetails.mode, resultDetails.lessonId);
    if (!next) return;
    updateGuest((current) => ({ ...current, activeSession: next }));
    setInteraction(null);
    setResult(null);
    setResultDetails(null);
    setResultWrongTypes([]);
    setReferenceCardId(null);
    setInterlude(false);
    setInterludeUsed(false);
  }

  if (result) {
    const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
    const resultStory = resultDetails?.lessonId
      ? stories.find((item) => item.lessonId === resultDetails.lessonId) ?? null
      : null;
    const earnedAt = resultDetails?.lessonId ? state.stamps[resultDetails.lessonId]?.earnedAt : undefined;
    return (
      <div data-session-result className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5 px-4 py-8">
        {resultDetails?.mode === "level" && resultStory ? (
          <>
            <Lulu scene="hasil" />
            <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
            {state.settings.story ? <StoryLineView line={resultStory.closing} /> : null}
            {earnedAt ? <StampBook story={resultStory} earnedAt={earnedAt} /> : null}
          </>
        ) : (
          <div className="w-full">
            <div className="flex flex-col items-start gap-4">
              {percentage >= 80 ? <Hanamaru /> : <Lulu scene="hasil" />}
              <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
            </div>
          </div>
        )}
        <section className="w-full rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Bagian yang perlu diulang</h2>{resultWrongTypes.length > 0 ? <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}>{label}</li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu diulang dari sesi ini.</p>}</section>
        <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
        <SaveStatus />
        <div className="flex flex-wrap gap-3"><Button size="lg" onClick={practiceAgain}>Latihan lagi</Button><Button size="lg" variant="secondary" onClick={() => router.push("/belajar")}>Kembali ke Belajar</Button></div>
      </div>
    );
  }

  if (!session || !question) {
    return <p className="mx-auto max-w-xl px-4 py-10">Sesi tidak ditemukan. Kembali ke pengaturan latihan…</p>;
  }

  if (interlude && interludeActivity) {
    const interludeTitle = interludeActivity.kind === "match_words"
      ? "Pasangkan kata dengan artinya"
      : interludeActivity.kind === "urutkan"
        ? "Urutkan kartunya"
        : "Balas chat";
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-2xl min-w-0 flex-col px-4 pt-4">
        <Button variant="ghost" className="self-start px-2" onClick={() => router.push("/belajar")}>Simpan dan keluar</Button>
        <div className="flex flex-1 flex-col gap-5 py-6">
          <p className="text-sm text-ink/70">Aktivitas ringan di antara soal</p>
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold focus:outline-none">{interludeTitle}</h1>
          <p className="text-ink/75">{interludeActivity.prompt}</p>
          {interludeActivity.kind === "match_words" ? <WordPairBoard activity={interludeActivity} onComplete={() => setInterludeComplete(true)} /> : null}
          {interludeActivity.kind === "urutkan" ? <OrderingBoard activity={interludeActivity} onComplete={() => setInterludeComplete(true)} /> : null}
          {interludeActivity.kind === "balas-chat" ? <ChatReplyBoard activity={interludeActivity} onComplete={() => setInterludeComplete(true)} /> : null}
          <Button size="lg" disabled={!interludeComplete} onClick={() => {
            const nextIndex = currentIndex + 1;
            updateGuest((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, currentIndex: nextIndex } } : current);
            setInterlude(false);
            setInterludeUsed(true);
            setInterludeComplete(false);
            requestAnimationFrame(() => headingRef.current?.focus());
          }}>Lanjut ke soal</Button>
        </div>
      </div>
    );
  }

  const stimulus = stimulusForQuestion(question, stimuli);
  const answerChoice = question.choices[question.answerIndex];
  const furiganaBeforeAnswer = state.settings.furigana && !noFuriganaBeforeAnswer.has(question.type);
  const saved = state.savedQuestions.includes(question.id);
  const reported = state.reports.some((report) => report.questionId === question.id);
  const tapCorrect = tapActivity ? sameOrder(responseOrder, tapActivity.correctOrder) : false;
  const isCorrect = existingAnswer?.correct ?? (tapActivity ? tapCorrect : selected === question.answerIndex);
  const selectedChoice = selected === null ? undefined : question.choices[selected];
  const kanjiPanelText = question.type === "kanji_reading"
    ? getMarkedWords(question.prompt)[0]
    : question.type === "kanji_writing"
      ? stripFurigana(answerChoice?.text ?? "")
      : undefined;
  const correctAnswerText = tapActivity ? sentenceFromTokenOrder(tapActivity, tapActivity.correctOrder) : answerChoice?.text ?? answerChoice?.imageAlt ?? "";
  const selectedAnswerText = tapActivity ? sentenceFromTokenOrder(tapActivity, responseOrder) : selectedChoice?.text ?? selectedChoice?.imageAlt ?? "";
  const canCheck = tapActivity ? responseOrder.length === tapActivity.correctOrder.length : selected !== null;
  const materialCard = questionLesson ? relatedLessonCard(questionLesson, question) : null;
  const starPosition = question.type === "sentence_ordering" ? question.starPosition : 1;
  const storyReactionId = session.storyReactions?.[isRetry ? String(currentIndex) : question.id];
  const storyReaction = state.settings.story && session.mode === "level"
    ? story?.reactions.find((reaction) => reaction.id === storyReactionId) ?? null
    : null;
  const answeredCount = Object.keys(session.answers).length + Object.keys(session.retryAnswers ?? {}).length;
  const progress = practiceProgress({
    currentIndex,
    originalCount,
    retryCount: session.retryQueuedIds?.length ?? 0,
    answeredCount,
  });
  const scaffoldOnlyPrompt = question.type === "sentence_ordering" && isSentenceOrderingScaffold(question.prompt);
  const promptContent = <>
    <QuestionPrompt
      headingRef={headingRef}
      promptLanguage={tapActivity && scaffoldOnlyPrompt ? "id" : "ja"}
      prompt={tapActivity && scaffoldOnlyPrompt ? tapActivity.prompt : question.prompt}
      instruction={tapActivity ? (scaffoldOnlyPrompt ? null : tapActivity.prompt) : getQuestionInstruction(question.type, "id")}
      furigana={checked ? state.settings.furigana : furiganaBeforeAnswer}
    />
    {question.type === "sentence_ordering" && !tapActivity ? <p className="mt-2 text-sm text-ink/70">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
  </>;

  function checkAnswer() {
    if (!canCheck || checked || !question || !session) return;
    const correct = tapActivity ? sameOrder(responseOrder, tapActivity.correctOrder) : selected === question.answerIndex;
    const choiceIndex = tapActivity
      ? responseOrder[starPosition - 1] ?? question.answerIndex
      : selected!;
    const answer: SessionAnswer = {
      choiceIndex,
      correct,
      ...(tapActivity ? { responseOrder: [...responseOrder] } : {}),
    };
    const now = new Date();
    const today = toLocalDateKey(now);
    const drawn = session.mode === "level" && state.settings.story && story
      ? drawStoryReaction(
        { usedReactionIds: session.usedReactionIds ?? [] },
        story.reactions,
        correct ? "correct" : "incorrect",
      `${session.seed}:${currentIndex}:${question.id}`,
      question.id,
    )
      : null;
    updateGuest((current) => {
      if (!current.activeSession) return current;
      const active = current.activeSession;
      const previousReview = current.reviews[question.id];
      let questionIds = active.questionIds;
      let retryQueuedIds = active.retryQueuedIds ?? [];
      let review;
      if (active.mode) {
        const recorded = recordStorySessionAnswer(
          { questionIds: [...questionIds], retryQueuedIds: [...retryQueuedIds] },
          { questionId: question.id, correct, previousReview, answeredAt: now.toISOString(), localDate: today },
        );
        questionIds = recorded.session.questionIds;
        retryQueuedIds = recorded.session.retryQueuedIds;
        review = recorded.review;
      } else {
        review = scheduleReview(previousReview, correct, now);
      }
      const reviews = { ...current.reviews };
      if (review) reviews[question.id] = review;
      const previousActivity = current.activity[today] ?? { answered: 0, correct: 0, minutes: 0 };
      const attemptId = `${session.id}:${question.id}${isRetry ? `:ulang-${currentIndex}` : ""}`;
      const reactionKey = isRetry ? String(currentIndex) : question.id;
      return {
        ...current,
        practiceAttempts: current.practiceAttempts.some((attempt) => attempt.id === attemptId) ? current.practiceAttempts : [...current.practiceAttempts, {
          id: attemptId,
          sessionId: session.id,
          questionId: question.id,
          choiceIndex,
          correct,
          answeredAt: now.toISOString(),
          localDate: today,
        }],
        activeSession: {
          ...active,
          questionIds,
          retryQueuedIds,
          answers: isRetry ? active.answers : { ...active.answers, [question.id]: answer },
          retryAnswers: isRetry ? { ...active.retryAnswers, [currentIndex]: answer } : active.retryAnswers,
          usedReactionIds: drawn?.state.usedReactionIds ?? active.usedReactionIds,
          storyReactions: drawn?.reaction ? { ...active.storyReactions, [reactionKey]: drawn.reaction.id } : active.storyReactions,
        },
        reviews,
        lastAnsweredAt: { ...current.lastAnsweredAt, [question.id]: now.toISOString() },
        activity: { ...current.activity, [today]: { answered: previousActivity.answered + 1, correct: previousActivity.correct + (correct ? 1 : 0), minutes: previousActivity.minutes + 1 } },
      };
    });
    setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex, checked: true, ...(tapActivity ? { responseOrder: [...responseOrder] } : {}) });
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
    if (session.mode && !interludeUsed && currentIndex === 1 && interludeActivity) {
      setReferenceCardId(null);
      setInterludeComplete(false);
      setInterlude(true);
      return;
    }
    if (currentIndex < sessionQuestions.length - 1) {
      updateGuest((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, currentIndex: currentIndex + 1 } } : current);
      setReferenceCardId(null);
      requestAnimationFrame(() => headingRef.current?.focus());
      return;
    }
    const completedAt = new Date().toISOString();
    const originalIds = session.questionIds.slice(0, originalCount);
    const completed: CompletedSession = {
      id: session.id,
      exam: session.exam,
      total: originalCount,
      correct: originalIds.filter((id) => session.answers[id]?.correct).length,
      completedAt,
      firstPractice: session.firstPractice,
    };
    const wrongQuestions = originalIds.map((id) => questions.find((item) => item.id === id)).filter((item): item is Question => Boolean(item && !session.answers[item.id]?.correct));
    if (session.mode) {
      const names = new Set<string>();
      for (const wrong of wrongQuestions) {
        const wrongLesson = lessons.find((item) => wrong.lessonIds?.includes(item.id));
        const labels = wrongLesson ? lessonConceptNames(wrongLesson) : {};
        for (const tag of wrong.tags.filter((item) => item.startsWith("concept:"))) {
          const id = tag.slice(8);
          names.add(labels[id] ?? "Bagian dari materi ini");
        }
        if (wrong.tags.every((tag) => !tag.startsWith("concept:"))) names.add(QUESTION_TYPE_META[wrong.type].label);
      }
      setResultWrongTypes([...names]);
    } else {
      setResultWrongTypes([...new Set(wrongQuestions.map((item) => QUESTION_TYPE_META[item.type].label))]);
    }
    setResultDetails({ mode: session.mode, lessonId: session.lessonId, questionIds: originalIds });
    setResult(completed);
    updateGuest((current) => {
      let next: typeof current = {
        ...current,
        onboarding: session.firstPractice ? { ...current.onboarding, step: "complete" } : current.onboarding,
        activeSession: null,
        completedSessions: [...current.completedSessions, completed],
      };
      if (session.mode === "level" && session.lessonId && story) {
        next = completeLessonLevel(next, session.lessonId, story.stamp.id, completedAt);
      }
      return next;
    });
  }

  function closeReference() {
    setReferenceCardId(null);
    requestAnimationFrame(() => materialLinkRef.current?.focus());
  }

  return (
    <div data-question-id={question.id} data-session-mode={session.mode ?? "classic"} className="mx-auto flex min-h-dvh w-full max-w-2xl min-w-0 flex-col px-4 pt-4">
      <div className="flex items-center justify-between gap-3"><Button variant="ghost" className="px-2" onClick={() => router.push(session.firstPractice || session.mode ? "/belajar" : "/latihan")}>Simpan dan keluar</Button><span className="text-sm text-ink/70">{isRetry ? "Ulangan di sesi ini" : QUESTION_TYPE_META[question.type].label}</span></div>
      <div className="mt-3"><ProgressBar value={progress.value} max={progress.max} label={progress.label} ariaLabel="Progres sesi latihan" /></div>
      <SaveStatus />
      <div className="flex flex-1 flex-col gap-5 py-6" style={{ paddingBottom: checked ? panelHeight : undefined }}>
        {stimulus ? <section className="rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold" lang="ja">{stimulus.title}</h2><p className="mt-3 leading-8"><Furigana text={stimulus.text} enabled={state.settings.furigana} /></p></section> : null}
        {question.audioSegments.length > 0 ? <PracticeAudio key={question.id} segments={question.audioSegments} /> : null}
        {promptContent}
        {tapActivity ? (
          <div ref={choicesRef}><TapSentenceInput activity={tapActivity} value={responseOrder} disabled={checked} onChange={(order) => setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex: order[starPosition - 1] ?? null, checked: false, responseOrder: order })} /></div>
        ) : (
          <div ref={choicesRef} className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban">
            {question.choices.map((choice, index) => {
              const status = checked && index === question.answerIndex ? "correct" : checked && index === selected ? "wrong" : undefined;
              return <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} status={status} disabled={checked} onSelect={() => setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex: index, checked: false })}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={choice.imageAlt ?? ""} width={140} height={105} unoptimized className="max-w-full rounded-[10px]" /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>;
            })}
          </div>
        )}
        <Button variant="ghost" className="self-start px-2" aria-pressed={saved} onClick={() => updateGuest((current) => changeSavedQuestion(current, question.id, saved, new Date().toISOString(), createId()))}>{saved ? <BookmarkCheck aria-hidden size={19} /> : <Bookmark aria-hidden size={19} />}{saved ? "Tersimpan" : "Simpan soal"}</Button>
      </div>
      {!checked ? <div className="sticky bottom-0 border-t border-line bg-paper py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><Button size="lg" className="w-full" disabled={!canCheck} onClick={checkAnswer}>Cek jawaban</Button></div> : null}
      <BottomPanel
        open={checked}
        title={referenceCard ? "Materi terkait" : "Pembahasan"}
        onHeightChange={setPanelHeight}
        footer={referenceCard ? <Button size="lg" className="w-full" onClick={closeReference}>Kembali ke soal</Button> : <Button size="lg" className="w-full" onClick={nextQuestion}>{currentIndex === sessionQuestions.length - 1 ? "Lihat hasil" : "Soal berikutnya"}</Button>}
      >
        {referenceCard ? (
          <div className="flex min-w-0 flex-col gap-4">
            <h3 ref={referenceHeadingRef} tabIndex={-1} className="font-display text-xl font-bold focus:outline-none">{referenceCard.title}</h3>
            <LessonCardBody key={referenceCard.id} card={referenceCard} furigana={state.settings.furigana} />
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-4">
            {storyReaction ? <StoryLineView line={storyReaction} /> : null}
            {!storyReaction && !isCorrect && state.settings.story && session.mode === "level" && story ? <Lulu scene="pembahasan" className="h-20 w-20" /> : null}
            <p className={`flex items-start gap-2 font-medium ${isCorrect ? "text-correct" : "text-wrong"}`}>{isCorrect ? <Check aria-hidden className="shrink-0" /> : <X aria-hidden className="shrink-0" />}<span>{isCorrect ? "Benar. " : "Belum tepat. Yang benar "}<Furigana text={correctAnswerText} enabled={state.settings.furigana} />{sentenceEnd(correctAnswerText)}</span></p>
            {!isCorrect ? <p className="text-sm text-ink/75">Jawabanmu <Furigana text={selectedAnswerText} enabled={state.settings.furigana} />{sentenceEnd(selectedAnswerText)}</p> : null}
            {kanjiPanelText ? <div><h3 className="font-medium">{question.type === "kanji_writing" ? "Jawaban kanji" : "Kata yang diuji"}</h3><Genkouyoushi text={kanjiPanelText} className="mt-2" /></div> : null}
            <div data-explanation><h3 className="font-medium">Alasan</h3><p className="mt-1 text-sm text-ink/75">{question.explanation}</p></div>
            <div><h3 className="font-medium">Arti kalimat</h3><p className="mt-1 text-sm text-ink/75">{question.translation}</p></div>
            {materialCard ? <button ref={materialLinkRef} type="button" onClick={() => setReferenceCardId(materialCard.id)} className="min-h-11 self-start px-0 text-left font-medium text-action underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">Lihat lagi materinya</button> : null}
            <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pt-2">{question.whyWrong.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}. <Furigana text={question.choices[entry.choiceIndex]?.text ?? ""} enabled={state.settings.furigana} /></span><p className="mt-1">{entry.reason}</p></li>)}</ul></details>
            {question.audioSegments.some((segment) => segment.audioSrc) ? <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-action">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pt-2">{question.audioSegments.map((segment, index) => <div key={index}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={state.settings.furigana} /></p></div>)}</div></details> : null}
            <Button variant="ghost" className="self-start px-0" disabled={reported} onClick={reportQuestion}><Flag aria-hidden size={18} />{reported ? "Laporan tersimpan" : "Laporkan soal ini"}</Button>
          </div>
        )}
      </BottomPanel>
    </div>
  );
}
