"use client";

import { useEffect } from "react";

import { Button } from "@/components/Button";
import { DateStamp } from "@/components/DateStamp";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { SaveStatus } from "@/components/SaveStatus";
import { StampBook } from "@/components/StampBook";
import { StoryLineView } from "@/components/StoryLineView";
import type { Question } from "@/content/schema";
import type { LessonStory } from "@/content/story-schema";
import type { CompletedSession } from "@/lib/guest";
import { sentenceEnd } from "@/lib/practice-display";
import { toLocalDateKey } from "@/lib/review";
import { setSoundEnabled } from "@/lib/sound";

export interface ResultAnswerRow {
  questionId: string;
  choiceIndex: number | null;
  correct: boolean;
}

function Hanamaru() {
  return (
    <svg role="img" aria-label="Hanamaru" viewBox="0 0 120 120" className="h-16 w-16 shrink-0 text-correct sm:h-20 sm:w-20" fill="none">
      <g stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M61 55 C56 51 49 55 50 62 C51 70 62 73 68 67 C77 58 70 45 59 44 C45 43 37 55 40 68 C43 82 58 88 71 82 C80 78 84 68 81 59" />
        <path d="M59 17 C67 12 75 20 79 27 C87 24 98 27 99 37 C101 45 94 49 98 57 C105 64 106 74 98 80 C91 85 84 80 80 88 C77 98 68 103 59 98 C51 94 49 88 41 92 C31 97 23 90 24 80 C25 72 18 70 15 63 C11 53 18 45 27 43 C32 41 29 32 35 26 C42 18 50 23 59 17 Z" />
      </g>
    </svg>
  );
}

function luluSceneFor(percentage: number): "benar" | "belumTepat" | "hasil" {
  if (percentage >= 80) return "benar";
  if (percentage < 50) return "belumTepat";
  return "hasil";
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
      correctText: correctChoice?.text ?? correctChoice?.imageAlt ?? "",
      selectedText: selectedChoice?.text ?? selectedChoice?.imageAlt ?? "",
    }];
  });
  const dateKey = toLocalDateKey(new Date(result.completedAt));

  useEffect(() => {
    if (soundEnabled !== undefined) setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  const retryText = result.retry
    ? result.retry.attempted === 0
      ? `${result.retry.total} soal belum dicoba lagi.`
      : result.retry.correct > 0
        ? `${result.retry.correct} dari ${result.retry.total} soal coba lagi jadi benar.`
        : "Belum ada soal coba lagi yang jadi benar."
    : null;

  return (
    <div data-session-result className="mx-auto flex w-full max-w-3xl flex-col items-start gap-6 px-4 py-8">
      <header className="w-full">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <Lulu scene={luluSceneFor(percentage)} className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
            {percentage >= 80 ? <Hanamaru /> : null}
          </div>
          <DateStamp exam={result.exam} dateKey={dateKey} seed={result.id} animate />
        </div>
        <div className="mt-3 min-w-0">
          <p className="text-sm font-medium text-action">Latihan selesai</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold">{result.correct} dari {result.total} benar</h1>
          <p className="mt-1 text-xl text-ink/75">{percentage}% jawaban benar</p>
          {topWrong ? (
            <p className="mt-2 text-ink/80">
              Bagian{" "}
              <Furigana text={topWrong} enabled={furigana} />
              {percentage >= 80
                ? " masih perlu diulang sedikit."
                : percentage < 50
                  ? " paling banyak salah, ulangi pelan-pelan."
                  : " belum stabil."}
            </p>
          ) : (
            <p className="mt-2 text-ink/80">
              {percentage >= 80
                ? "Semua jawaban benar."
                : percentage < 50
                  ? "Banyak soal belum tepat, ulangi dari bagian dasar."
                  : "Masih ada soal yang perlu diulang."}
            </p>
          )}
          {retryText ? <p className="mt-2 text-sm text-ink/75" data-retry-summary>{retryText}</p> : null}
        </div>
      </header>
      {resultDetails?.mode === "level" && resultStory && storyEnabled ? (
        <StoryLineView line={resultStory.closing} furigana={furigana} />
      ) : null}
      {earnedAt && resultStory ? <StampBook story={resultStory} earnedAt={earnedAt} furigana={furigana} /> : null}
      {rows.length > 0 ? (
        <section className="w-full" aria-labelledby="soal-salah">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line pb-3">
            <h2 id="soal-salah" className="font-display text-xl font-extrabold">Soal yang perlu diulang</h2>
            {wrongItems.length > 0 && onRetryWrong ? (
              <Button onClick={() => onRetryWrong(wrongItems.map((item) => item.row.questionId))}>Ulangi soal salah</Button>
            ) : null}
          </div>
          {wrongItems.length > 0 ? (
            <ol className="mt-4 flex flex-col gap-5">
              {wrongItems.map((item) => (
                <li key={`${item.row.questionId}-${item.index}`} className="flex flex-col gap-2 border-b-2 border-line pb-4 last:border-b-0">
                  <p className="text-sm font-semibold text-wrong">Soal {item.index + 1}</p>
                  <p lang="ja" className="break-words font-medium"><Furigana text={item.question.prompt} enabled={furigana} /></p>
                  <p className="text-sm text-ink/75">
                    Jawabanmu <Furigana text={item.selectedText} enabled={furigana} />{sentenceEnd(item.selectedText)}
                  </p>
                  <p className="text-sm text-correct">
                    Yang benar <Furigana text={item.correctText} enabled={furigana} />{sentenceEnd(item.correctText)}
                  </p>
                  <a
                    href={`#pembahasan-soal-${item.index}`}
                    className="inline-flex min-h-11 items-center self-start font-semibold text-action underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    Lihat pembahasan
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-ink/75">Tidak ada soal yang perlu diulang dari sesi ini.</p>
          )}
        </section>
      ) : null}
      {wrongItems.length > 0 ? (
        <section className="w-full" aria-labelledby="pembahasan-soal-salah">
          <h2 id="pembahasan-soal-salah" className="font-display text-xl font-extrabold">Pembahasan soal salah</h2>
          <div className="mt-4 flex flex-col gap-6">
            {wrongItems.map((item) => (
              <article
                key={`pembahasan-${item.row.questionId}-${item.index}`}
                id={`pembahasan-soal-${item.index}`}
                data-result-explanation
                className="scroll-mt-4 border-t-2 border-line pt-4"
              >
                <h3 className="font-display text-lg font-bold">Soal {item.index + 1}</h3>
                <p lang="ja" className="mt-2 break-words font-medium"><Furigana text={item.question.prompt} enabled={furigana} /></p>
                <p className="mt-3 text-sm text-wrong">
                  Jawabanmu <Furigana text={item.selectedText} enabled={furigana} />{sentenceEnd(item.selectedText)}
                </p>
                <p className="mt-1 text-sm text-correct">
                  Yang benar <Furigana text={item.correctText} enabled={furigana} />{sentenceEnd(item.correctText)}
                </p>
                {result.retry?.questionIds.includes(item.question.id) ? (
                  <p className="mt-1 text-sm text-correct">Di coba lagi dan jadi benar.</p>
                ) : null}
                <h4 className="mt-3 font-display font-bold">Alasan</h4>
                <p className="mt-1 break-words text-sm text-ink/75"><Furigana text={item.question.explanation} enabled={furigana} /></p>
                <h4 className="mt-3 font-display font-bold">Arti kalimat</h4>
                <p className="mt-1 break-words text-sm text-ink/75"><Furigana text={item.question.translation} enabled={furigana} /></p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <section className="w-full border-t-2 border-line pt-4">
        <h2 className="font-display text-xl font-extrabold">Bagian yang perlu diulang</h2>
        {resultWrongTypes.length > 0 ? (
          <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}><Furigana text={label} enabled={furigana} /></li>)}</ul>
        ) : (
          <p className="mt-2 text-sm text-ink/75">Tidak ada bagian yang perlu diulang dari sesi ini.</p>
        )}
      </section>
      <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      <SaveStatus />
      <div className="flex flex-wrap gap-3">
        <Button size="lg" variant={wrongItems.length > 0 ? "secondary" : "primary"} onClick={onPracticeAgain}>Latihan lagi</Button>
        <Button size="lg" variant="secondary" onClick={onBack}>Kembali ke Belajar</Button>
      </div>
    </div>
  );
}
