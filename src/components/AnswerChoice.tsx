"use client";

import { Check, X } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type AnswerChoiceStatus = "correct" | "wrong";

interface AnswerChoiceProps {
  marker: string;
  children: ReactNode;
  selected?: boolean;
  status?: AnswerChoiceStatus;
  disabled?: boolean;
  onSelect?: () => void;
  className?: string;
}

export function AnswerChoice({
  marker,
  children,
  selected = false,
  status,
  disabled = false,
  onSelect,
  className,
}: AnswerChoiceProps) {
  const filled = selected || status === "correct" || status === "wrong";
  const bubbleColor =
    status === "correct"
      ? "border-correct bg-correct text-surface"
      : status === "wrong"
        ? "border-wrong bg-wrong text-surface"
        : selected
          ? "border-ink bg-surface text-ink"
          : "border-ink bg-surface text-ink";

  const statusLabel =
    status === "correct" ? (
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-correct">
        <Check aria-hidden size={16} strokeWidth={2.5} />
        Benar
      </span>
    ) : status === "wrong" ? (
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-wrong">
        <X aria-hidden size={16} strokeWidth={2.5} />
        Salah
      </span>
    ) : null;

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-[10px] border border-line bg-surface px-3 py-2 text-left text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-60",
        status === "correct" && "border-correct",
        status === "wrong" && "border-wrong",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
          bubbleColor,
        )}
      >
        {status === "correct" ? (
          <Check size={16} strokeWidth={3} />
        ) : status === "wrong" ? (
          <X size={16} strokeWidth={3} />
        ) : (
          <>
            <span
              className={cn(
                "absolute inset-[3px] rounded-full bg-ink",
                filled ? "answer-bubble-fill" : "hidden",
              )}
            />
            <span
              className={cn(
                "relative z-10",
                selected ? "text-surface" : "text-ink",
              )}
            >
              {marker}
            </span>
          </>
        )}
      </span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {statusLabel}
    </button>
  );
}
