"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { StationNumber } from "@/components/StationSign";
import { cn } from "@/lib/cn";

export interface LineStop {
  id: string;
  /** Huruf di dalam lambang stasiun, paling banyak tiga huruf. */
  badge: string;
  name: string;
  note?: string;
  /** Nama Jepang di papan stasiun. */
  japanese?: string;
  /** Warna jalur kalau pemberhentian ini punya jalur sendiri. */
  line?: string;
  /** Mulai jalur baru, jadi rel dari pemberhentian sebelumnya putus di sini. */
  newLine?: boolean;
}

/** Tombol yang membuka peta jalur. Dipakai sebagai pengganti dropdown bawaan browser. */
export function LinePicker({ label, title, stops, value, onChange, disabled = false, className, children }: {
  label: string;
  title: string;
  stops: LineStop[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const current = stops.find((stop) => stop.id === value) ?? stops[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[aria-current]")?.focus();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${label}, sekarang ${current?.name ?? ""}`}
        data-value={value}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={cn("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action", className)}
      >
        {children}
      </button>
      {open ? (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          className="line-picker m-0 mx-auto mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain border-t-[10px] border-action bg-surface p-0 text-ink sm:my-auto sm:max-w-md sm:rounded-md sm:border-2 sm:border-t-[10px]"
        >
          <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id={titleId} className="font-display text-2xl font-extrabold leading-tight">{title}</h2>
              <button type="button" onClick={() => dialogRef.current?.close()} className="-mr-2 -mt-1.5 min-h-11 shrink-0 px-2 font-bold text-action underline underline-offset-4">Tutup</button>
            </div>
            <ol className="mt-3">
              {stops.map((stop, index) => {
                const here = stop.id === value;
                const following = stops[index + 1];
                return (
                  <li key={stop.id} data-line={stop.line} className={cn("relative", stop.newLine && index > 0 && "mt-3 border-t-2 border-dashed border-line pt-3")}>
                    {following && !following.newLine ? <span aria-hidden className="pointer-events-none absolute -bottom-8 left-[1.6875rem] top-8 z-10 w-2.5 bg-action" /> : null}
                    <button
                      type="button"
                      aria-current={here ? "true" : undefined}
                      data-stop={stop.id}
                      onClick={() => {
                        onChange(stop.id);
                        dialogRef.current?.close();
                      }}
                      className={cn("relative flex min-h-16 w-full items-center gap-4 rounded-md px-2 py-1.5 text-left hover:bg-soft/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action", here && "bg-soft hover:bg-soft")}
                    >
                      <StationNumber line={stop.badge} className="relative z-20" />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-display text-lg font-extrabold leading-snug">{stop.name}</span>
                        {stop.note ? <span className="block text-sm text-ink/75">{stop.note}</span> : null}
                        {stop.japanese ? <span lang="ja" className="block text-sm text-ink/75">{stop.japanese}</span> : null}
                      </span>
                      {here ? <TrainMark className="h-7 w-10 shrink-0 text-action" /> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** Kereta kecil dari samping, penanda posisi kamu di jalur. */
export function TrainMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 28" className={className}>
      <path d="M2 5h25c6 0 11 6 11 13v4H2z" fill="currentColor" />
      <path d="M6 9h6v6H6zM15 9h6v6h-6zM24 9h3.4c2.6 0 4.8 2.4 5.9 6H24z" fill="var(--c-surface)" />
      <path d="M0 25h40" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}
