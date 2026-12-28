"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { LessonCardBody } from "@/components/LessonCard";
import { Lulu } from "@/components/Lulu";
import { SessionProgressTrack } from "@/components/SessionProgressTrack";
import { useGuest } from "@/components/GuestProvider";
import type { LessonLevel } from "@/content/lesson-schema";
import { cn } from "@/lib/cn";
import { setLessonCardPosition } from "@/lib/lesson-progress";
import { makePlannedSession } from "@/lib/planned-session";

const textButton = "min-h-11 font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50";

/** Papan arah peron. Yang mundur lancip ke kiri, yang maju lancip ke kanan. */
function DirectionButton({ direction, disabled = false, className, onClick, children }: { direction: "back" | "forward"; disabled?: boolean; className?: string; onClick: () => void; children: ReactNode }) {
  const forward = direction === "forward";
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={cn("group min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50", className)}>
      <span className={cn("flex min-h-12 items-center justify-center px-6 text-center font-display text-lg font-extrabold transition-transform duration-100 motion-reduce:transition-none", forward ? "papan-maju bg-action text-action-contrast group-enabled:group-active:translate-x-1" : "sign-left bg-line text-ink group-enabled:group-active:-translate-x-1")}>{children}</span>
    </button>
  );
}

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
      if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]")) return;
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

  const lastCard = cardIndex === lesson.cards.length - 1;

  return (
    <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <button type="button" className={textButton} onClick={() => router.push(basePath)}>Keluar dari materi</button>
        <p className="hidden font-medium text-ink/75 xl:block">Kartu {cardIndex + 1} dari {lesson.cards.length}</p>
      </div>
      <SessionProgressTrack className="xl:hidden" value={cardIndex} max={lesson.cards.length} currentIndex={cardIndex} label={`Kartu ${cardIndex + 1} dari ${lesson.cards.length}`} ariaLabel="Posisi kartu materi" />
      <div className="grid min-w-0 xl:grid-cols-[17rem_minmax(0,1fr)] xl:items-start xl:gap-12">
        <nav aria-label="Daftar kartu materi" className="sticky top-8 hidden xl:block">
          <ol className="relative">
            <span aria-hidden className="absolute bottom-7 left-[1.3125rem] top-7 w-2.5 bg-action" />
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
        <div className="flex min-w-0 max-w-3xl flex-col gap-6">
          <article key={card.id} aria-labelledby="judul-kartu" className="min-w-0">
            {/* Judul berdiri di tepi peron bersama Lulu. */}
            <div className="mb-6 flex items-end justify-between gap-3 border-b-[6px] border-action">
              <h1 id="judul-kartu" ref={headingRef} tabIndex={-1} className="min-w-0 break-words pb-3 font-display text-2xl font-extrabold focus:outline-none lg:text-3xl"><Furigana text={card.title} enabled={state.settings.furigana} /></h1>
              <Lulu scene="belajar" className="-mb-1 h-20 w-20 shrink-0 object-bottom lg:h-24 lg:w-24" />
            </div>
            <LessonCardBody key={card.id} card={card} furigana={state.settings.furigana} />
          </article>
          <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 -mx-4 grid grid-cols-[2fr_3fr] gap-3 border-t-2 border-line bg-paper px-4 py-3 sm:mx-0 sm:px-0 lg:static lg:border-t-0 lg:py-0 pendek:static">
            <DirectionButton direction="back" disabled={cardIndex === 0} onClick={() => goTo(cardIndex - 1)}>Kembali</DirectionButton>
            {lastCard
              ? <DirectionButton direction="forward" disabled={!contentState.content} onClick={start}>Mulai latihan</DirectionButton>
              : <DirectionButton direction="forward" onClick={() => goTo(cardIndex + 1)}>Lanjut</DirectionButton>}
          </div>
          <ExamContentNotice state={contentState} />
          {lastCard ? null : <button type="button" className={cn(textButton, "self-center")} disabled={!contentState.content} onClick={start}>Lewati, langsung latihan</button>}
        </div>
      </div>
    </div>
  );
}
