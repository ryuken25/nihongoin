"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/Button";
import { DateStamp } from "@/components/DateStamp";
import { Furigana } from "@/components/Furigana";
import { HomeButton } from "@/components/HomeButton";
import { LevelUp } from "@/components/LevelUp";
import { LuluStage } from "@/components/LuluStage";
import { ResultTrain, type CarOutcome } from "@/components/ResultTrain";
import { SaveStatus } from "@/components/SaveStatus";
import { StationSign } from "@/components/StationSign";
import { StampBook } from "@/components/StampBook";
import { StoryLineView } from "@/components/StoryLineView";
import { WritingButton } from "@/components/WritingSheet";
import type { Question } from "@/content/schema";
import type { LessonStory } from "@/content/story-schema";
import type { CompletedSession } from "@/lib/guest";
import { EXAM_INFO } from "@/config/exams";
import { cn } from "@/lib/cn";
import { isKanjiQuestion, testedWord } from "@/lib/light-activities";
import { sentenceEnd } from "@/lib/practice-display";
import { toLocalDateKey } from "@/lib/review";
import { playSound, setSoundEnabled } from "@/lib/sound";

export interface ResultAnswerRow {
  questionId: string;
  choiceIndex: number | null;
  correct: boolean;
  /** Kalimat utuh untuk soal menyusun kata. */
  sentence?: { selected: string; correct: string };
}

function Hanamaru({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label="Hanamaru" viewBox="0 0 120 120" className={cn("shrink-0 text-hanamaru", className)} fill="none">
      <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M61 55 C56 51 49 55 50 62 C51 70 62 73 68 67 C77 58 70 45 59 44 C45 43 37 55 40 68 C43 82 58 88 71 82 C80 78 84 68 81 59" />
        <path d="M59 17 C67 12 75 20 79 27 C87 24 98 27 99 37 C101 45 94 49 98 57 C105 64 106 74 98 80 C91 85 84 80 80 88 C77 98 68 103 59 98 C51 94 49 88 41 92 C31 97 23 90 24 80 C25 72 18 70 15 63 C11 53 18 45 27 43 C32 41 29 32 35 26 C42 18 50 23 59 17 Z" />
      </g>
    </svg>
  );
}

function luluSceneFor(correct: number, total: number): "benar" | "belumTepat" | "hasil" {
  if (total > 0 && correct === total) return "benar";
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
  if (percentage < 50) return "belumTepat";
  return "hasil";
}

function luluLineFor(scene: "benar" | "belumTepat" | "hasil"): string {
  if (scene === "benar") return "Semua benar. Lulu ikut bangga!";
  if (scene === "belumTepat") return "Pelan-pelan saja. Kita ulang bareng, ya.";
  return "Sedikit lagi. Yuk ulang yang tadi meleset.";
}

function lowerFirst(text: string): string {
  return text.length > 0 ? `${text[0]!.toLowerCase()}${text.slice(1)}` : text;
}

export function PracticeResultView({
  result,
  resultDetails,
  resultWrongTypes,
  stories,
  furigana,
  storyEnabled,
  earnedAt,
  onPracticeAgain,
  onRetryWrong,
  onBack,
  questions = [],
  answerRows = [],
  soundEnabled,
}: {
  result: CompletedSession;
  resultDetails: { mode?: "random" | "level"; lessonId?: string; questionIds: string[] } | null;
  resultWrongTypes: string[];
  stories: LessonStory[];
  furigana: boolean;
  storyEnabled: boolean;
  earnedAt?: string;
  onPracticeAgain: () => void;
  onRetryWrong?: (questionIds: string[]) => void;
  onBack: () => void;
  questions?: readonly Question[];
  answerRows?: readonly ResultAnswerRow[];
  soundEnabled?: boolean;
}) {
  const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const luluScene = luluSceneFor(result.correct, result.total);
  const resultStory = resultDetails?.lessonId
    ? stories.find((item) => item.lessonId === resultDetails.lessonId) ?? null
    : null;
  const topWrong = resultWrongTypes[0];
  const questionMap = new Map(questions.map((question) => [question.id, question]));
  const rows = answerRows.filter((row) => questionMap.has(row.questionId));
  const wrongItems = rows.flatMap((row, index) => {
    const question = questionMap.get(row.questionId);
    if (!question || row.correct) return [];
    const correctChoice = question.choices[question.answerIndex];
    const selectedChoice = row.choiceIndex !== null ? question.choices[row.choiceIndex] : undefined;
    return [{
      row,
      question,
      index,
      kanjiWord: isKanjiQuestion(question) ? testedWord(question) : null,
      correctText: row.sentence?.correct ?? correctChoice?.text ?? correctChoice?.imageAlt ?? "",
      selectedText: row.sentence?.selected ?? selectedChoice?.text ?? selectedChoice?.imageAlt ?? "",
    }];
  });
  const cars = rows.map((row): CarOutcome =>
    row.correct ? "right" : result.retry?.questionIds.includes(row.questionId) ? "fixed" : "missed");
  const dateKey = toLocalDateKey(new Date(result.completedAt));
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (soundEnabled !== undefined) setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const variant = [...result.id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
    const timer = window.setTimeout(() => playSound("departure", variant), 450);
    return () => window.clearTimeout(timer);
  }, [result.id]);

  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [result.id]);

  const summarySentence = topWrong ? (
    <>
      Paling banyak meleset di <Furigana text={lowerFirst(topWrong)} enabled={furigana} />.
    </>
  ) : wrongItems.length > 0 ? (
    "Ada soal yang perlu diulang."
  ) : (
    "Tidak ada soal yang perlu diulang."
  );

  return (
    <div data-session-result className={`mx-auto flex min-h-dvh w-full max-w-[40rem] flex-col items-start gap-6 px-4 py-8 lg:py-12 ${wrongItems.length > 0 ? "lg:grid lg:max-w-[72rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:px-10" : "lg:justify-center"}`}>
      <div className={wrongItems.length > 0 ? "contents lg:flex lg:flex-col lg:items-start lg:gap-6" : "contents"}>
      <HomeButton />
      <header className="w-full">
        <LuluStage scene={luluScene} className="rounded-b-none">
          <p className="font-display text-lg font-extrabold leading-snug sm:text-xl" data-lulu-line>{luluLineFor(luluScene)}</p>
        </LuluStage>
        <StationSign previous="Latihan selesai" next={EXAM_INFO[result.exam].name}>
          <h1 ref={headingRef} tabIndex={-1} data-result-heading className="py-1 font-judul text-3xl focus:outline-none sm:text-4xl">{result.correct} dari {result.total} benar</h1>
        </StationSign>
        <div className="mt-6"><ResultTrain cars={cars} /></div>
        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="min-w-0 text-ink/80">{summarySentence}</p>
          <div className="flex shrink-0 items-center gap-2">
            {percentage >= 80 ? <Hanamaru className="h-20 w-20 sm:h-24 sm:w-24" /> : null}
            <DateStamp exam={result.exam} dateKey={dateKey} seed={result.id} animate />
          </div>
        </div>
      </header>
      {/* Stempel yang sudah ada sebelum latihan ini tidak ikut dihitung sebagai hasilnya. */}
      <LevelUp sessionId={result.id} stampIds={resultStory && earnedAt === result.completedAt ? [resultStory.lessonId] : []} className="w-full" />
      {resultDetails?.mode === "level" && resultStory && storyEnabled ? (
        <StoryLineView line={resultStory.closing} furigana={furigana} />
      ) : null}
      {earnedAt && resultStory ? <StampBook story={resultStory} earnedAt={earnedAt} furigana={furigana} /> : null}
      </div>
      {wrongItems.length > 0 ? (
        <section className="w-full min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-labelledby="soal-salah">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="soal-salah" className="font-judul text-2xl">Soal yang perlu diulang</h2>
            {onRetryWrong ? (
              <Button onClick={() => onRetryWrong(wrongItems.map((item) => item.row.questionId))}>Ulangi soal salah</Button>
            ) : null}
          </div>
          {/* Tiap soal yang meleset jadi pemberhentian di jalur pulang. */}
          <ol className="mt-5 flex flex-col">
            {wrongItems.map((item, order) => (
              <li key={`${item.row.questionId}-${item.index}`} className="relative flex min-w-0 flex-col gap-1.5 pb-5 pl-14 last:pb-0">
                {order < wrongItems.length - 1 ? <span aria-hidden className="absolute -bottom-2 left-[1.0625rem] top-4 w-1.5 bg-action" /> : null}
                <p className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border-4 border-action bg-surface font-display font-extrabold leading-none"><span className="sr-only">Soal </span>{item.index + 1}</p>
                <p lang="ja" className="break-words pt-1.5 text-lg font-medium"><Furigana text={item.question.prompt} enabled={furigana} /></p>
                <p className="text-ink/75">
                  Jawabanmu <Furigana text={item.selectedText} enabled={furigana} />{sentenceEnd(item.selectedText)}
                </p>
                <p className="font-medium text-correct">
                  Yang benar <Furigana text={item.correctText} enabled={furigana} />{sentenceEnd(item.correctText)}
                </p>
                <details className="rincian">
                  <summary className="min-h-11 py-2 font-bold text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">Pembahasan</summary>
                  <div data-result-explanation className="flex flex-col gap-3 pb-2 pt-1">
                    {result.retry?.questionIds.includes(item.question.id) ? (
                      <p className="font-medium text-correct">Sudah benar waktu dicoba lagi.</p>
                    ) : null}
                    <div>
                      <h3 className="font-display font-bold">Alasan</h3>
                      <p className="mt-1 break-words text-ink/80"><Furigana text={item.question.explanation} enabled={furigana} /></p>
                    </div>
                    <div>
                      <h3 className="font-display font-bold">Arti kalimat</h3>
                      <p className="mt-1 break-words text-ink/80"><Furigana text={item.question.translation} enabled={furigana} /></p>
                    </div>
                    {item.kanjiWord ? <WritingButton word={item.kanjiWord} className="self-start">Cara nulis <span lang="ja">{item.kanjiWord}</span></WritingButton> : null}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <div className={wrongItems.length > 0 ? "contents lg:flex lg:flex-col lg:items-start lg:gap-6" : "contents"}>
      <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      <SaveStatus />
      <div className="flex flex-wrap gap-3">
        <Button size="lg" variant={wrongItems.length > 0 ? "secondary" : "primary"} onClick={onPracticeAgain}>Latihan lagi</Button>
        <Button size="lg" variant="secondary" onClick={onBack}>Kembali ke Belajar</Button>
      </div>
      </div>
    </div>
  );
}
