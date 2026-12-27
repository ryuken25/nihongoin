"use client";

import { useEffect } from "react";

/**
 * Kunci keyboard untuk layar soal. Angka memilih jawaban di dalam [data-answer-choices],
 * Enter menekan tombol utama yang bertanda [data-enter-action].
 */
export function useSessionKeys(): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;

      if (/^[1-9]$/.test(event.key)) {
        const choices = document.querySelectorAll<HTMLButtonElement>("[data-answer-choices] > button");
        const choice = choices[Number(event.key) - 1];
        if (!choice || choice.disabled) return;
        event.preventDefault();
        choice.focus({ preventScroll: true });
        choice.click();
        return;
      }

      if (event.key !== "Enter") return;
      const control = target?.closest<HTMLElement>("button, a, summary");
      const chosen = control?.matches('[data-answer-choices] > [aria-pressed="true"]') ?? false;
      if (control && !chosen) return;
      const action = document.querySelector<HTMLButtonElement>("[data-enter-action]:not(:disabled)");
      if (!action) return;
      event.preventDefault();
      action.click();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** Petunjuk kunci, hanya tampil di layar lebar dengan mouse atau trackpad. */
export function KeyHint({ keys, children }: { keys: readonly string[]; children: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-ink/75">
      <span className="flex gap-1">{keys.map((key) => <kbd key={key} className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-md border-2 border-line bg-surface px-1.5 font-display text-xs font-bold text-ink">{key}</kbd>)}</span>
      {children}
    </p>
  );
}
