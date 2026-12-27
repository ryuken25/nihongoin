"use client";

import { Button } from "@/components/Button";
import { examContentLoadingLabel, type ExamContentValue } from "@/components/ExamContentProvider";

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
