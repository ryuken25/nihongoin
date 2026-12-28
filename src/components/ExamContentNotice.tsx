"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/Button";
import { examContentLoadingLabel, type ExamContentValue } from "@/components/ExamContentProvider";
import { Lulu } from "@/components/Lulu";
import { TrainLoading } from "@/components/TrainLoading";
import { cn } from "@/lib/cn";

export function ExamContentNotice({ state, className = "", quiet = false }: {
  state: ExamContentValue;
  className?: string;
  /** Untuk bagian kedua dan seterusnya di halaman yang sama, supaya kabar memuat tidak diulang. */
  quiet?: boolean;
}) {
  if (state.content) return null;
  return (
    <div className={className}>
      {state.loading ? quiet ? <EmptyRail widths={["w-48", "w-36"]} /> : <TrainLoading label={examContentLoadingLabel(state.exam)} className="!mx-0 !px-0 !py-4" /> : null}
      {state.error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-wrong">{state.error}</p>
          <Button variant="secondary" onClick={state.retry}>Coba lagi</Button>
        </div>
      ) : null}
    </div>
  );
}

/** Jalur kosong, tempat isi yang belum datang. */
function EmptyRail({ widths }: { widths: string[] }) {
  return (
    <div aria-hidden className="relative flex flex-col gap-8">
      <span className="absolute bottom-5 left-[1.125rem] top-5 w-3 bg-line" />
      {widths.map((width) => (
        <span key={width} className="relative flex items-center gap-4">
          <span className="h-12 w-12 shrink-0 rounded-full border-[5px] border-line bg-paper" />
          <span className={cn("h-4 max-w-[60%] bg-soft", width)} />
        </span>
      ))}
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
          <h2 className="font-display text-2xl font-extrabold">Soalnya belum sampai</h2>
          <p className="text-ink/75">{state.error}</p>
          <Button size="lg" onClick={state.retry}>Coba lagi</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <TrainLoading label={examContentLoadingLabel(state.exam)} className="!mx-0 !px-0 !py-2" />
          <EmptyRail widths={["w-40", "w-56", "w-48"]} />
        </div>
      )}
    </div>
  );
}
