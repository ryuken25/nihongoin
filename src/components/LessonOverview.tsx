"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { BackSign } from "@/components/BackSign";
import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { StampBook } from "@/components/StampBook";
import { PlaceArt } from "@/components/TownArt";
import { LEVEL_PLACES } from "@/config/places";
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

  const showStory = story && state.settings.story ? story : null;
  const furigana = state.settings.furigana;
  const place = LEVEL_PLACES[lesson.id.split("/").at(-1) ?? ""] ?? "asrama";
  // Baru ada setelah materi pernah dibuka.
  const reachedCard = state.lessonProgress[lesson.id]?.cardIndex ?? -1;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackSign href="/belajar">Kembali ke Belajar</BackSign>
      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:grid-rows-[auto_1fr] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <header className="min-w-0">
          <PlaceArt place={place} lit className="block h-40 w-full rounded-t-2xl !overflow-hidden sm:h-48" />
          <StationSign previous={siblings[position - 1]} next={siblings[position + 1]}>
            <div className="flex items-center gap-4 text-left">
              <StationNumber line="R" number={String(position + 1).padStart(2, "0")} size="lg" />
              <div className="min-w-0">
                {showStory ? <p className="text-sm font-medium"><Furigana text={showStory.title} enabled={furigana} /></p> : null}
                <h1 className="mt-1 break-words font-judul text-3xl"><Furigana text={lesson.title} enabled={furigana} /></h1>
              </div>
            </div>
          </StationSign>
          <p className="mt-5 max-w-[60ch] text-lg font-medium leading-8"><Furigana text={lesson.goal} enabled={furigana} /></p>
        </header>
        <section aria-label="Mulai level ini" className="min-w-0 lg:sticky lg:top-8 lg:row-span-2 lg:self-start">
          <p className="tiket-atas bg-soft px-5 pb-6 pt-5 font-display text-xl font-extrabold leading-snug">{lesson.cards.length} kartu materi, lalu {questionCount} soal latihan.</p>
          <div className="tiket-bawah flex flex-col gap-3 bg-soft px-5 pb-6 pt-6">
            <ExamContentNotice state={contentState} />
            {notice ? <p role="alert" className="font-medium text-wrong">{notice}</p> : null}
            <Button size="lg" onClick={() => router.push(`${basePath}/materi`)}>Baca materi dulu</Button>
            <Button size="lg" variant="secondary" disabled={!contentState.content} onClick={start}>Langsung latihan</Button>
            <p className="mt-1 text-sm text-ink/75">Stempel tetap kamu dapat walau materinya dilewati.</p>
          </div>
        </section>
        <div className="flex min-w-0 flex-col gap-8">
          {showStory ? (
            <div className="flex max-w-[60ch] flex-col gap-5">
              <StoryLineView line={showStory.opening} furigana={furigana} />
              <ul className="flex flex-wrap gap-x-8 gap-y-3">
                {storySpeakers.map((speaker) => (
                  <li key={speaker} className="flex items-center gap-3">
                    <SpeakerPortrait id={speaker} />
                    <span className="leading-tight"><span className="block font-bold">{PEMERAN[speaker].name}</span><span className="text-sm text-ink/75">{PEMERAN[speaker].role}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <section aria-labelledby="isi-level" className="panel">
            <h2 id="isi-level" className="font-judul text-xl">Isi level ini</h2>
            <ol className="relative mt-3">
              <span aria-hidden className="absolute bottom-6 left-[1.0625rem] top-6 w-2.5 bg-action" />
              {lesson.cards.map((card, index) => (
                <li key={card.id} className="relative flex min-h-12 items-center gap-4 py-1.5">
                  <span aria-hidden className={`mx-2 h-7 w-7 shrink-0 rounded-full border-[5px] border-action ${index <= reachedCard ? "bg-action" : "bg-surface"}`} />
                  <span className="min-w-0 break-words"><Furigana text={card.title} enabled={furigana} /></span>
                </li>
              ))}
              <li className="relative flex min-h-12 items-center gap-4 py-1.5">
                <span aria-hidden lang="ja" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[5px] border-action bg-surface font-display font-extrabold leading-none">練</span>
                <span className="font-bold">{questionCount} soal latihan</span>
              </li>
            </ol>
          </section>
        </div>
      </div>
      {story && earnedAt ? <StampBook story={story} earnedAt={earnedAt} furigana={furigana} /> : null}
    </div>
  );
}
