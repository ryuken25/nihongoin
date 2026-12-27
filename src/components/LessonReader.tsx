"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { LessonCardBody } from "@/components/LessonCard";
import { Lulu } from "@/components/Lulu";
import { useGuest } from "@/components/GuestProvider";
import type { LessonLevel } from "@/content/lesson-schema";
import { setLessonCardPosition } from "@/lib/lesson-progress";
import { makePlannedSession } from "@/lib/planned-session";

export function LessonReader({ lesson }: { lesson: LessonLevel }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const contentState = useExamContent(lesson.exam);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousIndex = useRef<number | null>(null);
  const savedIndex = state.lessonProgress[lesson.id]?.cardIndex ?? 0;
  const cardIndex = Math.max(0, Math.min(savedIndex, lesson.cards.length - 1));
  const card = lesson.cards[cardIndex]!;
  const basePath = `/belajar/${lesson.exam}/${lesson.chapterId}/${lesson.levelId}`;

  useEffect(() => {
    if (previousIndex.current !== null && previousIndex.current !== cardIndex) {
      headingRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    previousIndex.current = cardIndex;
  }, [cardIndex]);

  function goTo(index: number) {
    const now = new Date().toISOString();
    updateGuest((current) => setLessonCardPosition(current, lesson.id, index, lesson.cards.length, now));
  }

  function start() {
    const session = makePlannedSession(state, contentState.content?.questions ?? [], "level", lesson.id, lesson.exam);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft" && cardIndex > 0) {
        event.preventDefault();
        goTo(cardIndex - 1);
      } else if (event.key === "ArrowRight" && cardIndex < lesson.cards.length - 1) {
        event.preventDefault();
        goTo(cardIndex + 1);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" className="-ml-4" onClick={() => router.push(basePath)}>Keluar dari materi</Button>
        <p className="text-sm text-ink/70">Kartu {cardIndex + 1} dari {lesson.cards.length}</p>
      </div>
      <ol aria-label="Posisi kartu materi" className="flex items-center gap-2 xl:hidden">
        {lesson.cards.map((item, index) => (
          <li key={item.id} aria-current={index === cardIndex ? "step" : undefined}>
            <span aria-hidden className={`block h-2.5 w-2.5 rounded-full border-2 ${index === cardIndex ? "border-action bg-action" : "border-line bg-surface"}`} />
            <span className="sr-only">Kartu {index + 1}{index === cardIndex ? ", sedang dibaca" : ""}</span>
          </li>
        ))}
      </ol>
      <div className="grid min-w-0 xl:grid-cols-[17rem_minmax(0,1fr)] xl:items-start xl:gap-10">
      <nav aria-label="Daftar kartu materi" className="sticky top-8 hidden xl:block">
        <ol className="relative">
          <span aria-hidden className="absolute bottom-7 left-[1.375rem] top-7 w-2 bg-action" />
          {lesson.cards.map((item, index) => (
            <li key={item.id}>
              <button type="button" aria-current={index === cardIndex ? "step" : undefined} onClick={() => goTo(index)} className={`relative flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${index === cardIndex ? "bg-soft font-bold" : "text-ink/75"}`}>
                <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-4 border-action text-sm font-bold ${index <= cardIndex ? "bg-action text-action-contrast" : "bg-surface text-ink"}`}>{index + 1}</span>
                <span className="min-w-0 break-words"><Furigana text={item.title} enabled={false} /></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex min-w-0 flex-col gap-5">
      <article key={card.id} aria-labelledby="judul-kartu" className="min-w-0 rounded-lg border-2 border-line bg-surface p-4 sm:p-5 lg:p-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h1 id="judul-kartu" ref={headingRef} tabIndex={-1} className="min-w-0 font-display text-2xl font-extrabold focus:outline-none lg:text-3xl"><Furigana text={card.title} enabled={state.settings.furigana} /></h1>
          <Lulu scene="belajar" className="h-16 w-16 shrink-0" />
        </div>
        <LessonCardBody key={card.id} card={card} furigana={state.settings.furigana} />
      </article>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={cardIndex === 0} onClick={() => goTo(cardIndex - 1)}><ArrowLeft aria-hidden size={19} />Kembali</Button>
        {cardIndex < lesson.cards.length - 1 ? (
          <Button onClick={() => goTo(cardIndex + 1)}>Lanjut<ArrowRight aria-hidden size={19} /></Button>
        ) : (
          <Button disabled={!contentState.content} onClick={start}>Mulai latihan<ArrowRight aria-hidden size={19} /></Button>
        )}
      </div>
      <ExamContentNotice state={contentState} />
      <Button variant="ghost" className="self-center px-2" disabled={!contentState.content} onClick={start}>Lewati, langsung latihan</Button>
      </div>
      </div>
    </div>
  );
}
