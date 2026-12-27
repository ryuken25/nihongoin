"use client";

import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { SaveStatus } from "@/components/SaveStatus";
import { StampBook } from "@/components/StampBook";
import { StoryLineView } from "@/components/StoryLineView";
import type { LessonStory } from "@/content/story-schema";
import type { CompletedSession } from "@/lib/guest";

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

export function PracticeResultView({ result, resultDetails, resultWrongTypes, stories, furigana, storyEnabled, earnedAt, onPracticeAgain, onBack }: {
  result: CompletedSession;
  resultDetails: { mode?: "random" | "level"; lessonId?: string; questionIds: string[] } | null;
  resultWrongTypes: string[];
  stories: LessonStory[];
  furigana: boolean;
  storyEnabled: boolean;
  earnedAt?: string;
  onPracticeAgain: () => void;
  onBack: () => void;
}) {
  const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const resultStory = resultDetails?.lessonId
    ? stories.find((item) => item.lessonId === resultDetails.lessonId) ?? null
    : null;
  return (
    <div data-session-result className="mx-auto flex w-full max-w-3xl flex-col items-start gap-5 px-4 py-8">
      {resultDetails?.mode === "level" && resultStory ? (
        <>
          <Lulu scene="hasil" />
          <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
          {storyEnabled ? <StoryLineView line={resultStory.closing} furigana={furigana} /> : null}
          {earnedAt ? <StampBook story={resultStory} earnedAt={earnedAt} furigana={furigana} /> : null}
        </>
      ) : (
        <div className="w-full">
          <div className="flex flex-col items-start gap-4">
            {percentage >= 80 ? <Hanamaru /> : <Lulu scene="hasil" />}
            <div><p className="text-sm font-medium text-action">Latihan selesai</p><h1 className="mt-1 font-display text-3xl font-bold">{result.correct} dari {result.total} benar</h1><p className="mt-2 text-xl text-ink/75">{percentage}% jawaban benar</p></div>
          </div>
        </div>
      )}
      <section className="w-full rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Bagian yang perlu diulang</h2>{resultWrongTypes.length > 0 ? <ul className="mt-2 list-disc pl-5 text-ink/75">{resultWrongTypes.map((label) => <li key={label}><Furigana text={label} enabled={furigana} /></li>)}</ul> : <p className="mt-2 text-sm text-ink/70">Tidak ada bagian yang perlu diulang dari sesi ini.</p>}</section>
      <p className="text-sm text-ink/70">Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.</p>
      <SaveStatus />
      <div className="flex flex-wrap gap-3"><Button size="lg" onClick={onPracticeAgain}>Latihan lagi</Button><Button size="lg" variant="secondary" onClick={onBack}>Kembali ke Belajar</Button></div>
    </div>
  );
}
