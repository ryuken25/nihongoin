"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { StampBook } from "@/components/StampBook";
import { StationNumber, StationSign } from "@/components/StationSign";
import { StoryLineView } from "@/components/StoryLineView";
import { useGuest } from "@/components/GuestProvider";
import { LESSON_CATALOG } from "@/config/lessons";
import { PEMERAN } from "@/config/pemeran";
import type { LessonLevel } from "@/content/lesson-schema";
import type { LessonStory } from "@/content/story-schema";
import { stripFurigana } from "@/lib/furigana";
import { makePlannedSession } from "@/lib/planned-session";

export function LessonOverview({ lesson, story, questionCount }: {
  lesson: LessonLevel;
  story: LessonStory | null;
  questionCount: number;
}) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const contentState = useExamContent(lesson.exam);
  const [notice, setNotice] = useState<string | null>(null);
  const basePath = `/belajar/${lesson.exam}/${lesson.chapterId}/${lesson.levelId}`;
  const earnedAt = state.stamps[lesson.id]?.earnedAt;
  const storySpeakers = story
    ? [...new Set([story.opening, ...story.reactions, story.closing].map((line) => line.speaker))]
      .filter((speaker) => speaker !== "narator")
    : [];

  const levels = LESSON_CATALOG.find((chapter) => chapter.id === lesson.chapterId && chapter.exam === lesson.exam)?.levels ?? [];
  const position = Math.max(0, levels.findIndex((level) => level.id === lesson.levelId));
  const siblings = levels.map((level) => stripFurigana(level.title));

  function start() {
    const session = makePlannedSession(state, contentState.content?.questions ?? [], "level", lesson.id, lesson.exam);
    if (!session) {
      setNotice("Soal untuk level ini belum cukup. Coba lagi nanti.");
      return;
    }
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Button variant="ghost" className="-ml-4 self-start" onClick={() => router.push("/belajar")}>Kembali ke Belajar</Button>
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-10">
      <div className="flex min-w-0 flex-col gap-6">
      <header>
        <StationSign previous={siblings[position - 1]} next={siblings[position + 1]}>
          <div className="flex items-center gap-4 text-left">
            <StationNumber line="R" number={String(position + 1).padStart(2, "0")} size="lg" />
            <div className="min-w-0">
              {story && state.settings.story ? <p className="text-sm font-medium"><Furigana text={story.title} enabled={state.settings.furigana} /></p> : null}
              <h1 className="mt-1 font-display text-3xl font-extrabold"><Furigana text={lesson.title} enabled={state.settings.furigana} /></h1>
            </div>
          </div>
        </StationSign>
        <p className="mt-5 text-lg leading-8 text-ink/80"><Furigana text={lesson.goal} enabled={state.settings.furigana} /></p>
      </header>
      {story && state.settings.story ? (
        <>
          <div className="flex flex-wrap gap-5 border-y border-line py-3">
            {storySpeakers.map((speaker) => <div key={speaker} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><span className="font-medium">{PEMERAN[speaker].name}</span></div>)}
          </div>
          <StoryLineView line={story.opening} furigana={state.settings.furigana} />
        </>
      ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-6 xl:rounded-lg xl:border-2 xl:border-line xl:bg-surface xl:p-5">
      <p className="border-y-2 border-line py-3 text-ink/75 xl:border-0 xl:p-0 xl:font-medium xl:text-ink">{lesson.cards.length} kartu materi, lalu {questionCount} soal latihan.</p>
      <ExamContentNotice state={contentState} />
      {notice ? <p role="alert" className="text-wrong">{notice}</p> : null}
      <div className="flex flex-col gap-3">
        <Button size="lg" onClick={() => router.push(`${basePath}/materi`)}>Baca materi dulu <ArrowRight aria-hidden size={20} /></Button>
        <Button size="lg" variant="secondary" disabled={!contentState.content} onClick={start}>Langsung latihan <ArrowRight aria-hidden size={20} /></Button>
      </div>
      <p className="text-sm text-ink/65">Materi boleh dilewati. Kamu tetap bisa mendapat stempel setelah latihan selesai.</p>
      </div>
      </div>
      {story && earnedAt ? <StampBook story={story} earnedAt={earnedAt} furigana={state.settings.furigana} /> : null}
    </div>
  );
}
