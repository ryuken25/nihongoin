"use client";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/Button";
import { QUESTION_TYPE_META } from "@/config/exams";
import { cn } from "@/lib/cn";
import type { PublicMockSession } from "@/lib/mock/types";

/** Lembar jawaban satu sesi, dikelompokkan per 問題 seperti lembar jawaban JLPT. */
export function TryoutSheet({ view, busy, onGo, onClose }: {
  view: PublicMockSession;
  busy: boolean;
  onGo: (questionIndex: number) => void;
  onClose: () => void;
}) {
  const section = view.sections[view.activeSectionIndex];
  if (!section?.parts) return null;
  const byIndex = new Map(view.questions.map((question) => [question.questionIndex, question]));
  const answered = [...byIndex.values()].filter((question) => view.answers[question.id] !== undefined).length;
  return (
    <ConfirmDialog id="lembar-jawaban" title="Lembar jawaban" onCancel={onClose} actions={<Button onClick={onClose}>Tutup</Button>}>
      <p className="mt-1 text-ink/75">{answered} dari {section.questionCount} terisi. Ketuk nomor untuk pindah.</p>
      <div className="-mx-1 mt-4 flex max-h-[55dvh] flex-col gap-4 overflow-y-auto px-1 pb-1">
        {section.parts.map((part) => (
          <section key={part.number} aria-label={`問題${part.number}, ${QUESTION_TYPE_META[part.type].label}`}>
            <h3 className="flex items-baseline gap-2"><span lang="ja" className="font-display font-extrabold">問題{part.number}</span><span className="text-sm text-ink/75">{QUESTION_TYPE_META[part.type].label}</span></h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {Array.from({ length: part.count }, (_, offset) => {
                const index = part.firstQuestionIndex + offset;
                const item = byIndex.get(index);
                const filled = item !== undefined && view.answers[item.id] !== undefined;
                const marked = item !== undefined && view.markedQuestionIds.includes(item.id);
                const current = index === view.currentQuestionIndex;
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={busy || !item}
                    aria-current={current ? "true" : undefined}
                    aria-label={`Soal ${index - section.firstQuestionIndex + 1}, ${filled ? "terisi" : "kosong"}${marked ? ", ditandai" : ""}`}
                    onClick={() => onGo(index)}
                    className={cn(
                      "relative flex h-11 w-11 items-center justify-center rounded-full border-2 font-display font-extrabold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                      filled ? "border-ink bg-ink text-surface" : "border-ink/60 bg-surface text-ink",
                      current && "outline-3 outline-offset-2 outline-action",
                    )}
                  >
                    {index - section.firstQuestionIndex + 1}
                    {marked ? <svg aria-hidden viewBox="0 0 12 18" className="absolute -right-0.5 -top-1.5 h-5 text-ink"><path d="M1.5 1.5h9v14L6 12l-4.5 3.5z" fill="var(--c-accent)" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" /></svg> : null}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </ConfirmDialog>
  );
}
