"use client";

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
  markDelay?: number;
  /** Sedang dibacakan. */
  speaking?: boolean;
}

export function AnswerChoice({
  marker,
  children,
  selected = false,
  status,
  disabled = false,
  onSelect,
  className,
  markDelay = 0,
  speaking = false,
}: AnswerChoiceProps) {
  const filled = selected || status === "correct" || status === "wrong";
  const toneClass =
    status === "correct"
      ? "border-correct bg-surface"
      : status === "wrong"
        ? "border-wrong bg-surface"
        : selected
          ? "border-action bg-soft"
          : disabled
            ? "border-line bg-transparent"
            : "border-line bg-surface";

  const statusLabel =
    status === "correct" ? (
      <span className="shrink-0 self-center pr-3 text-sm font-bold text-correct">
        Benar
      </span>
    ) : status === "wrong" ? (
      <span className="shrink-0 self-center pr-3 text-sm font-bold text-wrong">
        Salah
      </span>
    ) : null;

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      data-speaking={speaking || undefined}
      data-answer-status={status ?? (selected ? "selected" : "idle")}
      className={cn(
        "press-light flex min-h-13 w-full items-stretch rounded-lg border-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action enabled:hover:border-action disabled:cursor-not-allowed",
        toneClass,
        disabled && !selected && !status ? "text-ink/75" : "text-ink",
        speaking && "choice-speaking",
        className,
      )}
    >
      {/* Sobekan tiket: nomornya dipisah garis perforasi dari isi jawaban. */}
      <span aria-hidden className={cn("flex w-13 shrink-0 items-center justify-center border-r-2 border-dashed", status === "correct" ? "border-correct" : status === "wrong" ? "border-wrong" : selected ? "border-action" : "border-line")}>
      <span
        className={cn(
          "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
          filled
            ? "border-ink bg-ink text-surface"
            : "border-ink bg-surface text-ink",
        )}
      >
        {filled ? (
          <span className="absolute inset-[3px] rounded-full bg-ink answer-bubble-fill" />
        ) : null}
        <span className={cn("relative z-10", filled ? "text-surface" : "text-ink")}>
          {marker}
        </span>
        {status === "correct" ? (
          <svg
            viewBox="0 0 36 36"
            className="pointer-events-none absolute -inset-2 h-11 w-11 overflow-visible text-correct"
            fill="none"
            aria-hidden
            data-pen-mark="circle"
          >
            <path
              d="M18 5 C 9 5 4 11 4 18 C 4 26 10 31 18 31 C 27 31 32 25 32 17 C 32 10 27 4 18 4"
              pathLength={100}
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pen-stroke pen-circle"
              style={{ animationDelay: `${markDelay}ms` }}
            />
          </svg>
        ) : status === "wrong" ? (
          <svg
            viewBox="0 0 36 36"
            className="pointer-events-none absolute -inset-2 h-11 w-11 overflow-visible text-wrong"
            fill="none"
            aria-hidden
            data-pen-mark="slash"
          >
            <path
              d="M6 30 L30 6"
              pathLength={100}
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              className="pen-stroke pen-slash"
              style={{ animationDelay: `${markDelay}ms` }}
            />
          </svg>
        ) : null}
      </span>
      </span>
      <span className="min-w-0 flex-1 self-center break-words px-3 py-2.5">{children}</span>
      {statusLabel}
    </button>
  );
}
