"use client";

import { useEffect, useState } from "react";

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
    <svg role="img" aria-label="Hanamaru" viewBox="0 0 120 120" className="h-28 w-28 text-hanamaru" fill="none">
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
  onBack: () => void;
  questions?: readonly Question[];
  answerRows?: readonly ResultAnswerRow[];
  soundEnabled?: boolean;
}) {
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const resultStory = resultDetails?.lessonId
    ? stories.find((item) => item.lessonId === resultDetails.lessonId) ?? null
    : null;
  const topWrong = resultWrongTypes[0];
  const questionMap = new Map(questions.map((question) => [question.id, question]));
  const rows = answerRows.filter((row) => questionMap.has(row.questionId));
  const openIndex = rows.findIndex((row) => row.questionId === openQuestionId);
  const openRow = openIndex >= 0 ? rows[openIndex] : undefined;
  const openQuestion = openRow ? questionMap.get(openRow.questionId) : undefined;
  const openCorrectText = openQuestion
    ? openQuestion.choices[openQuestion.answerIndex]?.text ?? openQuestion.choices[openQuestion.answerIndex]?.imageAlt ?? ""
    : "";
  const openSelectedText = openQuestion && openRow?.choiceIndex !== null && openRow?.choiceIndex !== undefined
    ? openQuestion.choices[openRow.choiceIndex]?.text ?? openQuestion.choices[openRow.choiceIndex]?.imageAlt ?? ""
    : "";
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
    <div data-session-result className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5 px-4 py-8">
      <div className="flex w-full flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Lulu scene={luluSceneFor(percentage)} className="h-28 w-28" />
            {percentage >= 80 ? <Hanamaru /> : null}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-action">Latihan selesai</p>
            <h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1>
            <p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p>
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
                  ? "Semua jawaban benar, coba campur dengan jenis soal lain."
                  : percentage < 50
                    ? "Banyak soal belum tepat, ulangi dari bagian dasar."
                    : "Masih ada soal yang perlu diulang."}
              </p>
            )}
            {retryText ? <p className="mt-2 text-sm text-ink/75" data-retry-summary>{retryText}</p> : null}
          </div>
        </div>
        <DateStamp exam={result.exam} dateKey={dateKey} seed={result.id} animate />
      </div>
      {resultDetails?.mode === "level" && resultStory && storyEnabled ? (
        <StoryLineView line={resultStory.closing} furigana={furigana} />
      ) : null}
      {earnedAt && resultStory ? <StampBook story={resultStory} earnedAt={earnedAt} furigana={furigana} /> : null}
      <section className="w-full rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Bagian yang perlu diulang</h2>{resultWrongTypes.length > 0 ? <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}><Furigana text={label} enabled={furigana} /></li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu diulang dari sesi ini.</p>}</section>
      {rows.length > 0 ? (
        <section className="w-full rounded-[10px] border border-line bg-surface p-4" aria-labelledby="jawaban-per-soal">
          <h2 id="jawaban-per-soal" className="font-display text-lg font-bold">Jawaban per soal</h2>
          <p className="mt-1 text-sm text-ink/70">Ketuk satu tanda untuk membuka pembahasannya.</p>
          <div role="group" aria-label="Jawaban per soal" className="mt-3 flex flex-wrap gap-1">
            {rows.map((row, index) => (
              <button
                key={`${row.questionId}-${index}`}
                type="button"
                aria-label={`Soal ${index + 1}, ${row.correct ? "benar" : "salah"}`}
                aria-expanded={openQuestionId === row.questionId}
                aria-controls={openQuestionId === row.questionId ? `pembahasan-hasil-${index}` : undefined}
                onClick={() => setOpenQuestionId((current) => current === row.questionId ? null : row.questionId)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] border border-line bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                {row.correct ? (
                  <span aria-hidden className="block h-4 w-4 rounded-full border-2 border-correct" />
                ) : (
                  <span aria-hidden className="block h-0.5 w-5 -rotate-45 bg-wrong" />
                )}
              </button>
            ))}
          </div>
          {openRow && openQuestion ? (
            <div id={`pembahasan-hasil-${openIndex}`} data-result-explanation className="mt-4 border-t border-line pt-4">
              <p className="text-sm text-ink/70">Soal {openIndex + 1}</p>
              <p lang="ja" className="mt-1 break-words font-medium"><Furigana text={openQuestion.prompt} enabled={furigana} /></p>
              <p className={`mt-3 font-medium ${openRow.correct ? "text-correct" : "text-wrong"}`}>
                {openRow.correct ? "Benar." : "Belum tepat. Yang benar "}
                {!openRow.correct ? <Furigana text={openCorrectText} enabled={furigana} /> : null}
                {!openRow.correct ? sentenceEnd(openCorrectText) : null}
              </p>
              {!openRow.correct && openRow.choiceIndex !== null ? (
                <p className="mt-1 text-sm text-ink/75">
                  Jawabanmu <Furigana text={openSelectedText} enabled={furigana} />{sentenceEnd(openSelectedText)}
                </p>
              ) : null}
              {result.retry?.questionIds.includes(openQuestion.id) ? (
                <p className="mt-1 text-sm text-correct">Di coba lagi dan jadi benar.</p>
              ) : null}
              <h3 className="mt-3 font-medium">Alasan</h3>
              <p className="mt-1 break-words text-sm text-ink/75"><Furigana text={openQuestion.explanation} enabled={furigana} /></p>
              <h3 className="mt-3 font-medium">Arti kalimat</h3>
              <p className="mt-1 break-words text-sm text-ink/75"><Furigana text={openQuestion.translation} enabled={furigana} /></p>
            </div>
          ) : null}
        </section>
      ) : null}
      <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      <SaveStatus />
      <div className="flex flex-wrap gap-3"><Button size="lg" onClick={onPracticeAgain}>Latihan lagi</Button><Button size="lg" variant="secondary" onClick={onBack}>Kembali ke Belajar</Button></div>
    </div>
  );
}
