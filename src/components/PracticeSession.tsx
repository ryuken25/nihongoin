"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { KeyHint, useSessionKeys } from "@/components/SessionKeys";
import { StationSign } from "@/components/StationSign";
import { STATION_NAMES } from "@/config/stations";
import { BottomPanel } from "@/components/BottomPanel";
import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { Genkouyoushi } from "@/components/Genkouyoushi";
import { LessonCardBody } from "@/components/LessonCard";
import { ChatReplyBoard, ListenOrderBoard, OrderingBoard, TapSentenceInput, WordPairBoard, WritingBoard } from "@/components/LightActivities";
import { HomeButton } from "@/components/HomeButton";
import { Lulu } from "@/components/Lulu";
import { PracticeAudio } from "@/components/PracticeAudio";
import { PracticeResultView, type ResultAnswerRow } from "@/components/PracticeResultView";
import { QuestionPrompt } from "@/components/QuestionPrompt";
import { AutoReadSwitch, QuestionVoice } from "@/components/QuestionVoice";
import { TrainCars } from "@/components/ResultTrain";
import { SaveStatus } from "@/components/SaveStatus";
import { SessionProgressTrack } from "@/components/SessionProgressTrack";
import { SoundToggle } from "@/components/SoundToggle";
import { StoryLineView } from "@/components/StoryLineView";
import { StimulusText } from "@/components/StimulusText";
import { TrainLoading } from "@/components/TrainLoading";
import { useGuest } from "@/components/GuestProvider";
import { CharacterNote, WritingButton } from "@/components/WritingSheet";
import { EXAM_INFO, QUESTION_TYPE_META, timedSections } from "@/config/exams";
import { PEMERAN } from "@/config/pemeran";
import { getQuestionInstruction } from "@/config/question-instructions";
import type { LessonCard, LessonLevel } from "@/content/lesson-schema";
import type { Question } from "@/content/schema";
import type { ActiveSession, CompletedSession, SessionAnswer } from "@/lib/guest";
import { stripFurigana } from "@/lib/furigana";
import { loadWritingCharacters, type WritingCharacter } from "@/lib/goresan";
import { createId } from "@/lib/id";
import { completeLessonLevel } from "@/lib/lesson-progress";
import { lessonConceptNames } from "@/lib/lesson-concepts";
import { canRecall } from "@/lib/recall";
import { recordStorySessionAnswer } from "@/lib/lesson-session";
import { buildLightweightActivities, buildTapSentenceActivities, buildWritingInterlude, isKanjiQuestion, testedWord, writingPositionInLevel, type LightInterludeActivity, type WritingActivity } from "@/lib/light-activities";
import { makePlannedSession } from "@/lib/planned-session";
import { isSentenceOrderingScaffold, practiceProgress, sentenceEnd, sentenceFromTokenOrder } from "@/lib/practice-display";
import { changeSavedQuestion } from "@/lib/progress";
import { buildRandomInterludes, type ListenOrderActivity } from "@/lib/random-activities";
import { scheduleReview, toLocalDateKey } from "@/lib/review";
import { createSessionSeed, makeActiveSession, stimulusForQuestion } from "@/lib/practice";
import { playSound, setSoundEnabled } from "@/lib/sound";
import { drawStoryReaction } from "@/lib/story-reactions";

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
  answers?: ResultAnswerRow[];
}

type SessionInterlude = LightInterludeActivity | ListenOrderActivity | WritingActivity;

const noFuriganaBeforeAnswer = new Set(["kanji_reading", "kanji_writing", "vocabulary_paraphrase"]);
const emptyQuestions: Question[] = [];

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

function interludeTitle(activity: SessionInterlude): string {
  if (activity.kind === "match_words") {
    return activity.id.startsWith("aktivitas/") ? "Cocokkan kata" : "Pasangkan kata dengan artinya";
  }
  if (activity.kind === "urutkan") return "Urutkan kartunya";
  if (activity.kind === "balas-chat") return "Balas chat";
  if (activity.kind === "tulis") return `Tulis ${activity.char}`;
  return "Dengar lalu susun";
}

/** Papan jalan keluar: ujung lancip pulang ke beranda, sambungannya menyimpan sesi lalu keluar. */
function SessionHeader({ sound, onSound, onLeave }: { sound: boolean; onSound: () => void; onLeave: () => void }) {
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center">
        <HomeButton />
        <button type="button" onClick={onLeave} className="group inline-flex min-h-11 min-w-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
          <span className="flex h-10 items-center border-2 border-action bg-surface px-3 font-display font-extrabold text-action group-hover:bg-soft sm:px-4">Simpan dan keluar</span>
        </button>
      </div>
      <SoundToggle enabled={sound} onToggle={onSound} />
    </header>
  );
}

/** Coretan pena guru Jepang, sama dengan coretan di pilihan jawaban. Lingkaran berarti benar, garis miring berarti salah. */
function VerdictMark({ correct }: { correct: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      <path d={correct ? "M18 5 C 9 5 4 11 4 18 C 4 26 10 31 18 31 C 27 31 32 25 32 17 C 32 10 27 4 18 4" : "M6 30 L30 6"} />
    </svg>
  );
}

const linkButton = "inline-flex min-h-11 items-center gap-2 self-start text-left font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

export function PracticeSession() {
  const router = useRouter();
  const { state, loading, updateGuest } = useGuest();
  const session = state.activeSession;
  const [interaction, setInteraction] = useState<Interaction | null>(null);
  const [result, setResult] = useState<CompletedSession | null>(null);
  const [resultDetails, setResultDetails] = useState<ResultDetails | null>(null);
  const [resultWrongTypes, setResultWrongTypes] = useState<string[]>([]);
  const [panelHeight, setPanelHeight] = useState(0);
  const [referenceCardId, setReferenceCardId] = useState<string | null>(null);
  const [interlude, setInterlude] = useState<SessionInterlude | null>(null);
  const [interludeComplete, setInterludeComplete] = useState(false);
  const [listenOrderCanCheck, setListenOrderCanCheck] = useState(false);
  const [writingStarted, setWritingStarted] = useState(false);
  const [writingCharacter, setWritingCharacter] = useState<WritingCharacter | null>(null);
  const [seenInterludeIds, setSeenInterludeIds] = useState<string[]>([]);
  const contentState = useExamContent(session?.exam ?? result?.exam ?? state.onboarding.exam);
  const questions = contentState.content?.questions ?? emptyQuestions;
  const stimuli = contentState.content?.stimuli ?? [];
  const lessons = contentState.content?.lessons ?? [];
  const stories = contentState.content?.stories ?? [];
  const [speakingChoice, setSpeakingChoice] = useState<number | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const materialLinkRef = useRef<HTMLButtonElement>(null);
  const referenceHeadingRef = useRef<HTMLHeadingElement>(null);
  const listenOrderCheckRef = useRef<(() => void) | null>(null);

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
  const originalQuestionIds = session ? session.questionIds.slice(0, originalCount) : [];

  const lesson = lessons.find((item) => item.id === session?.lessonId) ?? null;
  const story = lesson ? stories.find((item) => item.lessonId === lesson.id) ?? null : null;
  const questionLesson = lesson ?? lessons.find((item) => question?.lessonIds?.includes(item.id)) ?? null;
  const referenceCard = questionLesson && referenceCardId
    ? questionLesson.cards.find((card) => card.id === referenceCardId) ?? null
    : null;
  const tapSentenceActivities = session?.mode
    ? buildTapSentenceActivities(sessionQuestions, session.seed)
    : [];
  const tapActivity = question && session?.mode
    ? tapSentenceActivities.find((activity) => activity.sourceQuestionId === question.id) ?? null
    : null;
  const activityLesson = session?.mode === "level"
    ? lesson ?? lessons.find((item) => sessionQuestions.some((itemQuestion) => itemQuestion.lessonIds?.includes(item.id))) ?? null
    : null;
  const levelInterlude = activityLesson && session?.mode === "level"
    ? buildLightweightActivities(activityLesson, sessionQuestions, session.seed).interludes[0] ?? null
    : null;
  const randomInterludes = session?.mode === "random" && contentState.content
    ? buildRandomInterludes({
      exam: session.exam,
      bank: contentState.content.activities,
      questions,
      sessionQuestionIds: originalQuestionIds,
      seed: session.seed,
    })
    : [];
  const levelWritingIndex = activityLesson && session?.mode === "level" ? writingPositionInLevel(originalCount) : null;
  const levelWriting = session && levelWritingIndex !== null
    ? buildWritingInterlude({
      exam: session.exam,
      questions: sessionQuestions.slice(0, originalCount),
      afterIndex: levelWritingIndex,
      lesson: activityLesson,
      seed: session.seed,
    })
    : null;
  const writingInterlude = session?.recall
    ? null
    : levelWriting ?? randomInterludes.map((item) => item.activity).find((activity) => activity.kind === "tulis") ?? null;
  const writingChar = writingInterlude?.char;

  useSessionKeys();

  // Goresannya dimuat selagi mengerjakan soal. Kalau gagal, selingan menulisnya dilewati.
  useEffect(() => {
    if (!writingChar) return;
    let current = true;
    loadWritingCharacters([writingChar]).then(
      ([character]) => { if (current && character) setWritingCharacter(character); },
      () => undefined,
    );
    return () => { current = false; };
  }, [writingChar, currentIndex]);

  useEffect(() => {
    setSoundEnabled(state.settings.sound);
  }, [state.settings.sound]);

  useEffect(() => {
    if (!loading && !session && !result) {
      router.replace("/latihan");
    }
  }, [loading, result, router, session]);

  useEffect(() => {
    if (!checked || referenceCardId || panelHeight <= 0) return;
    const frame = requestAnimationFrame(() => {
      const container = choicesRef.current;
      if (!container) return;
      const marked = Array.from(
        container.querySelectorAll<HTMLElement>('[aria-pressed="true"], [data-answer-status="correct"]'),
      );
      const targets = marked.length > 0 ? [...new Set(marked)] : [container];
      const rects = targets.map((target) => target.getBoundingClientRect());
      const pairTop = Math.min(...rects.map((rect) => rect.top));
      const pairBottom = Math.max(...rects.map((rect) => rect.bottom));
      const panelTop = window.innerHeight - panelHeight;
      const margin = 16;
      const availableTop = margin;
      const availableBottom = Math.max(availableTop, panelTop - margin);
      const availableHeight = availableBottom - availableTop;
      const pairHeight = pairBottom - pairTop;
      const desiredTop = pairHeight <= availableHeight
        ? availableTop + (availableHeight - pairHeight) / 2
        : availableTop;
      const delta = pairTop - desiredTop;
      if (Math.abs(delta) > 1) {
        window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: "auto" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [checked, panelHeight, questionId, referenceCardId]);

  useEffect(() => {
    if (!checked || !window.matchMedia("(min-width: 64rem)").matches) return;
    const frame = requestAnimationFrame(() => {
      const choices = choicesRef.current?.getBoundingClientRect();
      const panel = document.querySelector("[data-panel-scroll]")?.parentElement?.getBoundingClientRect();
      if (!choices || !panel || panel.bottom <= window.innerHeight) return;
      window.scrollBy({ top: Math.max(0, Math.min(choices.top, panel.bottom - window.innerHeight) - 16), behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [checked, questionId]);

  useEffect(() => {
    if (!referenceCardId) return;
    const frame = requestAnimationFrame(() => referenceHeadingRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [referenceCardId]);

  useEffect(() => {
    if (result || interlude || session?.retryIntroPending || !questionId) return;
    window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [currentIndex, interlude, questionId, result, session?.retryIntroPending]);

  useEffect(() => {
    if (!interlude) return;
    window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [interlude]);

  useEffect(() => {
    if (!session?.retryIntroPending) return;
    window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [session?.retryIntroPending]);

  if (loading) {
    return <TrainLoading label="Memuat sesi" />;
  }

  if (!contentState.content) {
    return <div className="session-shell mx-auto max-w-xl px-4 py-10"><ExamContentNotice state={contentState} /></div>;
  }

  function toggleSound() {
    const next = !state.settings.sound;
    setSoundEnabled(next);
    updateGuest((current) => ({ ...current, settings: { ...current.settings, sound: next } }));
  }

  function practiceAgain() {
    if (!resultDetails?.mode) {
      router.push("/latihan");
      return;
    }
    const next = makePlannedSession(state, questions, resultDetails.mode, resultDetails.lessonId, result?.exam);
    if (!next) return;
    window.scrollTo(0, 0);
    updateGuest((current) => ({ ...current, activeSession: next }));
    setInteraction(null);
    setResult(null);
    setResultDetails(null);
    setResultWrongTypes([]);
    setReferenceCardId(null);
    setInterlude(null);
    setInterludeComplete(false);
    setSeenInterludeIds([]);
  }

  function retryWrong(questionIds: string[]) {
    const selected = questionIds
      .map((id) => questions.find((item) => item.id === id))
      .filter((item): item is Question => Boolean(item));
    const next = makeActiveSession(
      selected,
      result?.exam ?? state.onboarding.exam,
      false,
      createSessionSeed(),
    );
    if (!next) return;
    window.scrollTo(0, 0);
    updateGuest((current) => ({ ...current, activeSession: next }));
    setInteraction(null);
    setResult(null);
    setResultDetails(null);
    setResultWrongTypes([]);
    setReferenceCardId(null);
    setInterlude(null);
    setInterludeComplete(false);
    setSeenInterludeIds([]);
  }

  function finishSession() {
    if (!session) return;
    window.scrollTo(0, 0);
    const completedAt = new Date().toISOString();
    const originalIds = session.questionIds.slice(0, originalCount);
    const answerRows: ResultAnswerRow[] = originalIds.map((id) => {
      const answer = session.answers[id];
      const activity = tapSentenceActivities.find((item) => item.sourceQuestionId === id);
      return {
        questionId: id,
        choiceIndex: answer?.choiceIndex ?? null,
        correct: Boolean(answer?.correct),
        ...(activity && answer?.responseOrder?.length ? {
          sentence: {
            selected: sentenceFromTokenOrder(activity, answer.responseOrder),
            correct: sentenceFromTokenOrder(activity, activity.correctOrder),
          },
        } : {}),
      };
    });
    const retryIds = session.retryQueuedIds ?? [];
    const retryAnswers = session.retryAnswers ?? {};
    const retryEntries = retryIds.map((id, offset) => ({
      id,
      answer: retryAnswers[originalCount + offset],
    }));
    const attempted = retryEntries.filter((entry) => Boolean(entry.answer)).length;
    const retryCorrectIds = retryEntries
      .filter((entry) => entry.answer?.correct)
      .map((entry) => entry.id);
    const completed: CompletedSession = {
      id: session.id,
      exam: session.exam,
      total: originalCount,
      correct: originalIds.filter((id) => session.answers[id]?.correct).length,
      completedAt,
      firstPractice: session.firstPractice,
      ...(retryIds.length > 0 ? {
        retry: {
          total: retryIds.length,
          attempted,
          correct: retryCorrectIds.length,
          questionIds: retryCorrectIds,
        },
      } : {}),
    };
    const wrongQuestions = originalIds.map((id) => questions.find((item) => item.id === id)).filter((item): item is Question => Boolean(item && !session.answers[item.id]?.correct));
    if (session.mode) {
      const counts = new Map<string, number>();
      const addName = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);
      for (const wrong of wrongQuestions) {
        const wrongLesson = lessons.find((item) => wrong.lessonIds?.includes(item.id));
        const labels = wrongLesson ? lessonConceptNames(wrongLesson) : {};
        for (const tag of wrong.tags.filter((item) => item.startsWith("concept:"))) {
          const id = tag.slice(8);
          addName(labels[id] ?? "Bagian dari materi ini");
        }
        if (wrong.tags.every((tag) => !tag.startsWith("concept:"))) addName(QUESTION_TYPE_META[wrong.type].label);
      }
      setResultWrongTypes(
        [...counts.entries()]
          .sort((left, right) => right[1] - left[1])
          .map(([name]) => name),
      );
    } else {
      const counts = new Map<string, number>();
      for (const wrong of wrongQuestions) {
        const label = QUESTION_TYPE_META[wrong.type].label;
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      setResultWrongTypes(
        [...counts.entries()]
          .sort((left, right) => right[1] - left[1])
          .map(([label]) => label),
      );
    }
    setResultDetails({ mode: session.mode, lessonId: session.lessonId, questionIds: originalIds, answers: answerRows });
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

  if (result) {
    const earnedAt = resultDetails?.lessonId ? state.stamps[resultDetails.lessonId]?.earnedAt : undefined;
    return (
      <PracticeResultView
        result={result}
        resultDetails={resultDetails}
        resultWrongTypes={resultWrongTypes}
        stories={stories}
        furigana={state.settings.furigana}
        storyEnabled={state.settings.story}
        earnedAt={earnedAt}
        onPracticeAgain={practiceAgain}
        onRetryWrong={retryWrong}
        onBack={() => router.push("/belajar")}
        questions={questions}
        answerRows={resultDetails?.answers ?? []}
        soundEnabled={state.settings.sound}
      />
    );
  }

  if (!session) {
    return <p className="session-shell mx-auto max-w-xl px-4 py-10 text-ink/75">Latihan tidak ditemukan. Kembali ke pengaturan latihan…</p>;
  }

  if (session.retryIntroPending) {
    const retryCount = session.retryQueuedIds?.length ?? 0;
    return (
      <div className="session-shell mx-auto flex min-h-dvh w-full max-w-[40rem] min-w-0 flex-col px-4 pt-4 sm:justify-center lg:max-w-[52rem]">
        <SessionHeader sound={state.settings.sound} onSound={toggleSound} onLeave={() => router.push(session.firstPractice || session.mode ? "/belajar" : "/latihan")} />
        <div className="flex flex-1 flex-col justify-center gap-4 py-10">
          <Lulu scene="pembahasan" className="h-36 w-36" />
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-3xl font-extrabold focus:outline-none">Yuk, coba lagi {retryCount} soal</h1>
          <p className="text-ink/80">Gerbong yang masih kosong itu soal yang meleset. Nilaimu tetap, jadi santai saja.</p>
          <TrainCars cars={originalQuestionIds.map((id) => session.answers[id]?.correct ? "right" : "missed")} />
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <Button
              data-enter-action
              size="lg"
              className="sm:min-w-44"
              onClick={() => {
                window.scrollTo(0, 0);
                updateGuest((current) => current.activeSession ? {
                  ...current,
                  activeSession: {
                    ...current.activeSession,
                    retryIntroPending: false,
                    currentIndex: originalCount,
                  },
                } : current);
              }}
            >Coba lagi</Button>
            <Button size="lg" variant="secondary" onClick={() => finishSession()}>Langsung lihat hasil</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!question) {
    return <p className="session-shell mx-auto max-w-xl px-4 py-10 text-ink/75">Latihan tidak ditemukan. Kembali ke pengaturan latihan…</p>;
  }

  if (interlude) {
    return (
      <div className="session-shell mx-auto flex min-h-dvh w-full max-w-[40rem] min-w-0 flex-col px-4 pt-4 sm:justify-center lg:max-w-[52rem]">
        <SessionHeader sound={state.settings.sound} onSound={toggleSound} onLeave={() => router.push("/belajar")} />
        <div className={interlude.kind === "tulis" ? "selingan-tulis flex flex-1 flex-col gap-3 py-3 sm:flex-none" : "flex flex-1 flex-col gap-5 py-6 sm:flex-none"}>
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-extrabold focus:outline-none">{interludeTitle(interlude)}</h1>
            {interlude.kind === "tulis" && writingCharacter ? <CharacterNote character={writingCharacter} /> : null}
            <p className="text-ink/75">{interlude.kind === "tulis" && interlude.word !== interlude.char ? <>Dari kata <span lang="ja" className="font-bold text-ink">{interlude.word}</span>. </> : null}<Furigana text={interlude.prompt} enabled={state.settings.furigana} /></p>
          </div>
          {interlude.kind === "match_words" ? <WordPairBoard activity={interlude} furigana={state.settings.furigana} onComplete={() => setInterludeComplete(true)} /> : null}
          {interlude.kind === "urutkan" ? <OrderingBoard activity={interlude} furigana={state.settings.furigana} onComplete={() => setInterludeComplete(true)} /> : null}
          {interlude.kind === "balas-chat" ? <ChatReplyBoard activity={interlude} furigana={state.settings.furigana} onComplete={() => setInterludeComplete(true)} /> : null}
          {interlude.kind === "tulis" && writingCharacter ? <WritingBoard character={writingCharacter} started={writingStarted} onStart={() => setWritingStarted(true)} onComplete={completeWriting} /> : null}
          {interlude.kind === "listen_order" ? <ListenOrderBoard activity={interlude} furigana={state.settings.furigana} onComplete={() => setInterludeComplete(true)} checkRef={listenOrderCheckRef} onCanCheckChange={setListenOrderCanCheck} /> : null}
        </div>
        <div className="sticky bottom-0 z-10 -mx-4 border-t-2 border-line bg-paper px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {interludeComplete ? (
            <Button data-enter-action size="lg" className="w-full" onClick={advanceInterlude}>Lanjut ke soal</Button>
          ) : interlude.kind === "tulis" && !writingStarted ? (
            <div className="flex items-center gap-3">
              <Button data-enter-action size="lg" className="min-w-0 flex-1" onClick={startWriting}>Tulis sekarang</Button>
              <Button size="lg" variant="ghost" className="session-flush shrink-0" onClick={advanceInterlude}>Lewati</Button>
            </div>
          ) : interlude.kind === "listen_order" ? (
            <div className="flex items-center gap-3">
              <Button size="lg" className="min-w-0 flex-1" disabled={!listenOrderCanCheck} onClick={() => listenOrderCheckRef.current?.()}>Cek susunan</Button>
              <Button size="lg" variant="ghost" className="session-flush shrink-0" onClick={advanceInterlude}>Lewati</Button>
            </div>
          ) : (
            <Button size="lg" variant="secondary" className="w-full" onClick={advanceInterlude}>Lewati</Button>
          )}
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
  const wordTested = testedWord(question);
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
  const outcomes = (isRetry ? session.questionIds.slice(originalCount) : originalQuestionIds)
    .map((id, index) => answerFor(session, id, isRetry ? originalCount + index : index)?.correct);
  let streak = 0;
  for (let index = checked ? currentIndex : currentIndex - 1; index >= 0; index -= 1) {
    if (!answerFor(session, session.questionIds[index]!, index)?.correct) break;
    streak += 1;
  }
  const voice = contentState.content.voices[question.id];
  const questionKey = `${currentIndex}:${question.id}`;
  const recalling = Boolean(session.recall) && !checked && selected === null && revealedKey !== questionKey
    && canRecall(question);
  const selectedReason = tapActivity ? undefined : question.whyWrong.find((entry) => entry.choiceIndex === selected)?.reason;
  const otherReasons = question.whyWrong.filter((entry) => tapActivity || entry.choiceIndex !== selected);
  const scaffoldOnlyPrompt = question.type === "sentence_ordering" && isSentenceOrderingScaffold(question.prompt);
  const promptContent = <>
    <QuestionPrompt
      headingRef={headingRef}
      promptLanguage={tapActivity && scaffoldOnlyPrompt ? "id" : "ja"}
      prompt={tapActivity && scaffoldOnlyPrompt ? tapActivity.prompt : question.prompt}
      instruction={tapActivity ? (scaffoldOnlyPrompt ? null : tapActivity.prompt) : getQuestionInstruction(question.type, "id")}
      furigana={checked ? state.settings.furigana : furiganaBeforeAnswer}
    />
    {question.type === "sentence_ordering" && !tapActivity ? <p className="mt-2 text-sm text-ink/75">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
  </>;

  function canLaunch(activity: SessionInterlude): boolean {
    if (seenInterludeIds.includes(activity.id)) return false;
    return activity.kind !== "tulis" || (!session?.recall && writingCharacter?.char === activity.char);
  }

  function interludeAfter(index: number): SessionInterlude | null {
    if (!session) return null;
    if (session.mode === "level") {
      if (index === 1 && index < originalCount - 1 && levelInterlude && !seenInterludeIds.includes(levelInterlude.id)) {
        return levelInterlude;
      }
      return index === levelWritingIndex && levelWriting && canLaunch(levelWriting) ? levelWriting : null;
    }
    if (session.mode === "random") {
      const found = randomInterludes.find((item) => item.afterIndex === index && canLaunch(item.activity));
      return found?.activity ?? null;
    }
    return null;
  }

  function launchInterlude(activity: SessionInterlude) {
    window.scrollTo(0, 0);
    setSeenInterludeIds((current) => current.includes(activity.id) ? current : [...current, activity.id]);
    setReferenceCardId(null);
    setListenOrderCanCheck(false);
    listenOrderCheckRef.current = null;
    setInterludeComplete(false);
    setWritingStarted(false);
    setInterlude(activity);
  }

  function startWriting() {
    setWritingStarted(true);
    headingRef.current?.focus({ preventScroll: true });
  }

  function completeWriting() {
    const fromPad = document.activeElement?.closest(".selingan-tulis-kotak");
    setInterludeComplete(true);
    // Yang memakai keyboard langsung sampai di tombol lanjutannya.
    if (fromPad) requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-enter-action]")?.focus({ preventScroll: true }));
  }

  function advanceInterlude() {
    if (!session) return;
    window.scrollTo(0, 0);
    const nextIndex = currentIndex + 1;
    updateGuest((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, currentIndex: nextIndex } } : current);
    setListenOrderCanCheck(false);
    listenOrderCheckRef.current = null;
    setInterlude(null);
    setInterludeComplete(false);
  }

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
      const previousActivity = current.activity[today] ?? { answered: 0, correct: 0 };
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
        activity: { ...current.activity, [today]: { answered: previousActivity.answered + 1, correct: previousActivity.correct + (correct ? 1 : 0) } },
      };
    });
    setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex, checked: true, ...(tapActivity ? { responseOrder: [...responseOrder] } : {}) });
    playSound(correct ? "correct" : "wrong", streak);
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
    const pendingInterlude = interludeAfter(currentIndex);
    if (pendingInterlude) {
      launchInterlude(pendingInterlude);
      return;
    }
    if (
      currentIndex === originalCount - 1
      && (session.retryQueuedIds?.length ?? 0) > 0
    ) {
      window.scrollTo(0, 0);
      updateGuest((current) => current.activeSession ? {
        ...current,
        activeSession: { ...current.activeSession, retryIntroPending: true },
      } : current);
      return;
    }
    if (currentIndex < sessionQuestions.length - 1) {
      window.scrollTo(0, 0);
      updateGuest((current) => current.activeSession ? { ...current, activeSession: { ...current.activeSession, currentIndex: currentIndex + 1 } } : current);
      setReferenceCardId(null);
      return;
    }
    finishSession();
  }

  function closeReference() {
    setReferenceCardId(null);
    requestAnimationFrame(() => materialLinkRef.current?.focus());
  }

  return (
    <div data-question-id={question.id} data-session-mode={session.mode ?? "classic"} data-retry={isRetry ? "true" : "false"} className={`session-shell mx-auto flex min-h-dvh w-full max-w-[40rem] min-w-0 flex-col px-4 pt-4 lg:max-w-[76rem] lg:px-10 lg:pt-6`}>
      <SessionHeader sound={state.settings.sound} onSound={toggleSound} onLeave={() => router.push(session.firstPractice || session.mode ? "/belajar" : "/latihan")} />
      <div className="mt-4"><SessionProgressTrack value={progress.value} max={progress.max} currentIndex={isRetry ? Math.max(0, currentIndex - originalCount) : currentIndex} label={progress.label} meta={isRetry ? "Coba lagi" : QUESTION_TYPE_META[question.type].label} ariaLabel="Progres sesi latihan" outcomes={outcomes} /></div>
      <SaveStatus />
      <div className={`flex flex-1 flex-col gap-5 pt-6 ${checked ? "pb-6" : ""} lg:grid lg:items-start lg:gap-x-10 lg:gap-y-6 lg:py-8 ${stimulus ? "lg:grid-cols-2" : "lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]"}`} style={{ paddingBottom: checked && panelHeight > 0 ? panelHeight : undefined }}>
        {stimulus ? <section data-reading className="min-w-0 lg:sticky lg:top-6 lg:row-span-2 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:p-6 border-2 border-ink/70 bg-surface p-4"><h2 className="font-display text-lg font-extrabold" lang="ja"><Furigana text={stimulus.title ?? ""} enabled={state.settings.furigana} /></h2><div className="mt-3"><StimulusText text={stimulus.text} enabled={state.settings.furigana} /></div></section> : null}
        <div className="flex min-w-0 flex-col gap-5 max-lg:contents lg:gap-6">
        {question.audioSegments.some((segment) => segment.audioSrc) ? <section className="min-w-0"><PracticeAudio key={question.id} segments={question.audioSegments} /></section> : null}
        <section className="flex min-w-0 flex-col gap-2">
          {promptContent}
        </section>
        {voice && !checked && !recalling ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {voice.question && !tapActivity ? (
              <>
                <QuestionVoice key={questionKey} file={voice.question} marks={voice.marks} label="Dengarkan soal" auto={state.settings.autoRead} onChoice={setSpeakingChoice} />
                <AutoReadSwitch enabled={state.settings.autoRead} onToggle={() => updateGuest((current) => ({ ...current, settings: { ...current.settings, autoRead: !current.settings.autoRead } }))} />
              </>
            ) : <p className="text-sm text-ink/70">Suaranya bisa didengar setelah dijawab.</p>}
          </div>
        ) : null}
        {recalling ? (
          <div className="flex flex-col gap-1 border-y-2 border-dashed border-ink/40 py-5">
            <p className="font-display text-lg font-extrabold">Coba ingat jawabannya dulu.</p>
            <p className="text-sm text-ink/75">Sudah ada di kepala? Baru buka pilihannya.</p>
          </div>
        ) : tapActivity ? (
          <div ref={choicesRef}><TapSentenceInput activity={tapActivity} value={responseOrder} disabled={checked} furigana={state.settings.furigana} onChange={(order) => setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex: order[starPosition - 1] ?? null, checked: false, responseOrder: order })} /></div>
        ) : (
          <div ref={choicesRef} data-answer-choices className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban">
            {question.choices.map((choice, index) => {
              const status = checked && index === question.answerIndex ? "correct" : checked && index === selected ? "wrong" : undefined;
              const markDelay = checked && selected !== null && selected !== question.answerIndex && index === question.answerIndex ? 120 : 0;
              return <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} status={status} disabled={checked} speaking={!checked && speakingChoice === index} markDelay={markDelay} onSelect={() => {
                playSound("select");
                setInteraction({ questionId: question.id, questionIndex: currentIndex, choiceIndex: index, checked: false });
              }}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={stripFurigana(choice.imageAlt ?? "")} width={140} height={105} unoptimized className="max-w-full rounded-md" /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>;
            })}
          </div>
        )}
        <button type="button" aria-pressed={saved} className={linkButton} onClick={() => updateGuest((current) => changeSavedQuestion(current, question.id, saved, new Date().toISOString(), createId()))}>
          <svg aria-hidden viewBox="0 0 16 22" className="h-5 w-4 shrink-0"><path d="M1.5 1.5h13v18.5L8 15.2 1.5 20z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.5" /></svg>
          {saved ? "Tersimpan" : "Simpan soal"}
        </button>
        {!checked ? <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t-2 border-line bg-paper px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:mx-0 lg:mt-0 lg:border-t-0 lg:px-0">{recalling ? <Button data-enter-action size="lg" className="w-full" onClick={() => setRevealedKey(questionKey)}>Lihat pilihan</Button> : <Button data-enter-action size="lg" className="w-full" disabled={!canCheck} onClick={checkAnswer}>Cek jawaban</Button>}</div> : null}
        </div>
        {!checked && !stimulus ? (
          <aside aria-label="Info soal" className="hidden min-w-0 flex-col gap-5 lg:flex">
            <StationSign previous={EXAM_INFO[session.exam].name} next={timedSections[session.exam].find((item) => item.id === question.timedSection)?.label}>
              <p lang="ja" className="font-display text-3xl font-extrabold">{STATION_NAMES[question.type]}</p>
            </StationSign>
            <Lulu scene="belajar" className="mx-auto h-44 w-44" />
            <div className="flex flex-col gap-2">
              {tapActivity ? null : <KeyHint keys={question.choices.map((_, index) => String(index + 1))}>pilih jawaban</KeyHint>}
              <KeyHint keys={["Enter"]}>cek, lalu lanjut</KeyHint>
            </div>
          </aside>
        ) : null}
      <BottomPanel
        open={checked}
        title={referenceCard ? "Materi terkait" : "Pembahasan"}
        onHeightChange={setPanelHeight}
        dock={stimulus ? "below" : "side"}
        tone={referenceCard ? undefined : isCorrect ? "correct" : "wrong"}
        footer={referenceCard ? <Button size="lg" className="w-full" onClick={closeReference}>Kembali ke soal</Button> : <Button data-enter-action size="lg" className="w-full" onClick={nextQuestion}>{currentIndex === sessionQuestions.length - 1 ? "Lihat hasil" : "Soal berikutnya"}</Button>}
      >
        {referenceCard ? (
          <div className="flex min-w-0 flex-col gap-4">
            <h3 ref={referenceHeadingRef} tabIndex={-1} className="font-display text-xl font-extrabold focus:outline-none"><Furigana text={referenceCard.title} enabled={state.settings.furigana} /></h3>
            <LessonCardBody key={referenceCard.id} card={referenceCard} furigana={state.settings.furigana} />
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-3 lg:gap-4">
            <p className={`flex items-center gap-3 font-display text-lg font-extrabold leading-8 ${isCorrect ? "text-correct" : "text-wrong"}`}><VerdictMark correct={isCorrect} /><span className="min-w-0 break-words">{isCorrect ? "Benar" : <>Belum tepat, yang benar <Furigana text={correctAnswerText} enabled={state.settings.furigana} /></>}</span>{isCorrect && streak >= 3 ? <span className="ml-auto shrink-0 text-sm text-action">{streak} benar beruntun</span> : null}</p>
            {!isCorrect ? <div data-selected-reason><p className="font-bold">Jawabanmu <Furigana text={selectedAnswerText} enabled={state.settings.furigana} />{sentenceEnd(selectedAnswerText)}</p>{selectedReason ? <p className="mt-1 text-sm text-ink/80 lg:text-base"><Furigana text={selectedReason} enabled={state.settings.furigana} /></p> : null}</div> : null}
            {voice?.sentence ? <QuestionVoice key={`jawaban-${questionKey}`} file={voice.sentence} label="Dengarkan kalimatnya" auto={state.settings.autoRead} autoDelay={650} /> : null}
            {storyReaction ? <StoryLineView line={storyReaction} furigana={state.settings.furigana} /> : null}
            {!storyReaction && !isCorrect && state.settings.story && session.mode === "level" && story ? <Lulu scene="pembahasan" className="h-20 w-20" /> : null}
            {wordTested && isKanjiQuestion(question) ? <div><h3 className="font-display font-bold">{question.type === "kanji_writing" ? "Jawaban kanji" : "Kata yang diuji"}</h3><div className="mt-1 flex flex-wrap items-center gap-x-5"><Genkouyoushi text={wordTested} className="my-1" /><WritingButton word={wordTested} /></div></div> : null}
            <div data-explanation><h3 className="font-display font-bold">Alasan</h3><p className="mt-1 text-sm text-ink/80 lg:text-base"><Furigana text={question.explanation} enabled={state.settings.furigana} /></p></div>
            <div><h3 className="font-display font-bold">Arti kalimat</h3><p className="mt-1 whitespace-pre-line text-sm text-ink/80 lg:text-base"><Furigana text={question.translation} enabled={state.settings.furigana} /></p></div>
            {wordTested && !isKanjiQuestion(question) ? <WritingButton word={wordTested} className="self-start">Cara nulis <span lang="ja">{wordTested}</span></WritingButton> : null}
            {materialCard ? <button ref={materialLinkRef} type="button" onClick={() => setReferenceCardId(materialCard.id)} className={linkButton}>Lihat lagi materinya</button> : null}
            <div className="border-t-2 border-line empty:hidden">
              {otherReasons.length > 0 ? <details className="rincian border-b-2 border-line"><summary className="min-h-13 py-2 font-bold text-ink focus-visible:-outline-offset-2">Kenapa pilihan lain salah</summary><ul className="flex flex-col gap-3 pb-4 pt-1">{otherReasons.map((entry) => <li key={entry.choiceIndex} className="text-sm text-ink/75"><span className="font-medium text-ink">{entry.choiceIndex + 1}. <Furigana text={question.choices[entry.choiceIndex]?.text ?? ""} enabled={state.settings.furigana} /></span><p className="mt-1"><Furigana text={entry.reason} enabled={state.settings.furigana} /></p></li>)}</ul></details> : null}
              {question.audioSegments.some((segment) => segment.audioSrc) ? <details className="rincian border-b-2 border-line"><summary className="min-h-13 py-2 font-bold text-ink focus-visible:-outline-offset-2">Transkrip dan bacaan audio</summary><div className="flex flex-col gap-3 pb-4 pt-1">{question.audioSegments.map((segment, index) => <div key={index}><p className="text-sm font-medium">{PEMERAN[segment.speaker].name}</p><p lang="ja" className="mt-1 text-sm text-ink/75">{segment.reading}</p><p className="mt-1 text-sm"><Furigana text={segment.script} enabled={state.settings.furigana} /></p></div>)}</div></details> : null}
            </div>
            <button type="button" disabled={reported} onClick={reportQuestion} className="min-h-11 self-start text-left text-sm font-medium text-ink/75 underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:no-underline">{reported ? "Laporan tersimpan" : "Laporkan soal ini"}</button>
          </div>
        )}
      </BottomPanel>
      </div>
    </div>
  );
}
