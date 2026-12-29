"use client";

import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { Lulu } from "@/components/Lulu";
import { PlaceArt, type Place } from "@/components/TownArt";
import { cn } from "@/lib/cn";

export interface Stop {
  id: string;
  place: Place;
  name: ReactNode;
  note: string;
  /** Lampunya menyala. */
  lit: boolean;
  /** Tempat berikutnya. Lulu menunggu di sini. */
  next?: boolean;
  stamp?: ReactNode;
  href?: string;
  onOpen?: () => void;
  disabled?: boolean;
}

/** Satu ruas jalan: deretan bangunan di atas rel, tiap bangunan satu stasiun. */
export function Street({ title, note, stops, columns, titleId }: { title: ReactNode; note: string; stops: Stop[]; columns: string; titleId: string }) {
  return (
    <section aria-labelledby={titleId}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 bg-surface px-4 pb-3 pt-5 sm:px-6">
        <h2 id={titleId} className="font-judul text-2xl leading-snug">{title}</h2>
        <p className="text-sm text-ink/75">{note}</p>
      </div>
      <ol className={cn("grid", columns)}>
        {stops.map((stop, index) => {
          const wide = stops.length % 2 === 1 && index === stops.length - 1;
          const body = (
            <>
              <PlaceArt place={stop.place} lit={stop.lit || Boolean(stop.next)} className={cn("block w-full", wide ? "aspect-[48/17] md:aspect-[24/17]" : "aspect-[24/17]")} />
              {stop.stamp ? <span aria-hidden className="hanko-terang absolute right-1.5 top-1.5">{stop.stamp}</span> : null}
              <span aria-hidden className="relative block h-3 bg-action">
                {stop.next ? <Lulu scene="sambutan" className="pointer-events-none absolute bottom-full right-0 -mb-0.5 h-20 w-20 sm:h-24 sm:w-24 lg:h-20 lg:w-20 xl:h-24 xl:w-24" /> : null}
                <span className={cn("absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-action", stop.next || stop.lit ? "bg-[var(--lampu)]" : "bg-surface")} />
              </span>
              <span className={cn("flex flex-1 flex-col items-center px-2 pb-3 pt-3.5 text-center", stop.next ? "bg-[var(--lampu)] text-[#33231a]" : "bg-surface")}>
                <span className="font-display text-base font-extrabold leading-snug [overflow-wrap:anywhere]">{stop.name}</span>
                <span className={cn("mt-0.5 text-sm tabular-nums", stop.next ? "" : "text-ink/75")}>{stop.note}</span>
              </span>
            </>
          );
          const style = "petak group relative isolate flex h-full w-full flex-col overflow-hidden focus-visible:z-10 focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-action";
          return (
            <li key={stop.id} className={cn("min-w-0", wide && "col-span-2 md:col-span-1")}>
              {stop.disabled ? <div className={style}>{body}</div>
                : stop.href ? <Link href={stop.href} prefetch={false} className={style}>{body}</Link>
                  : <button type="button" aria-haspopup="dialog" onClick={stop.onOpen} className={style}>{body}</button>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Lembar dari bawah di HP, kotak di tengah di layar lebar. */
export function Sheet({ title, onClose, children, wide = false }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={cn("line-picker m-0 mx-auto mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl bg-surface p-0 text-ink sm:my-auto sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-md")}
    >
      <div className="px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-judul text-2xl leading-snug">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} className="press-light -mt-1 min-h-11 shrink-0 rounded-lg border-2 border-line bg-surface px-4 font-bold">Tutup</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
