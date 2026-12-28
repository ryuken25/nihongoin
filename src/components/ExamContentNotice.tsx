"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/Button";
import { examContentLoadingLabel, type ExamContentValue } from "@/components/ExamContentProvider";
import { Lulu } from "@/components/Lulu";

export function ExamContentNotice({ state, className = "" }: {
  state: ExamContentValue;
  className?: string;
}) {
  if (state.content) return null;
  return (
    <div className={`rounded-[10px] border border-line bg-surface p-4 text-sm ${className}`}>
      {state.loading ? <p role="status">{examContentLoadingLabel(state.exam)}</p> : null}
      {state.error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-wrong">{state.error}</p>
          <Button variant="secondary" onClick={state.retry}>Coba lagi</Button>
        </div>
      ) : null}
    </div>
  );
}

/** Satu layar penuh selama soal dimuat. Judul halaman tetap ada, jadi isinya tidak melompat. */
export function ExamContentScreen({ state, children }: { state: ExamContentValue; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header>{children}</header>
      {state.error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <Lulu scene="offline" className="h-36 w-36" />
          <h2 className="font-display text-xl font-bold">Soalnya belum sampai</h2>
          <p className="text-ink/75">{state.error}</p>
          <Button size="lg" onClick={state.retry}>Coba lagi</Button>
        </div>
      ) : (
        <div role="status">
          <p className="text-ink/75">{examContentLoadingLabel(state.exam)}</p>
          <div aria-hidden className="relative mt-5 flex flex-col gap-10">
            <span className="absolute bottom-5 left-[1.125rem] top-5 w-3 bg-line" />
            {["w-40", "w-56", "w-48", "w-36"].map((width) => (
              <span key={width} className="relative flex items-center gap-4">
                <span className="h-12 w-12 shrink-0 rounded-full border-4 border-line bg-paper" />
                <span className={`h-4 rounded-full bg-soft ${width}`} />
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
