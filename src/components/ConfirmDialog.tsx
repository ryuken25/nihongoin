"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Pertanyaan sebelum langkah yang tidak bisa dibatalkan. Tombol dengan autoFocus menjadi pilihan aman. */
export function ConfirmDialog({ id, title, children, actions, onCancel }: {
  id: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    const panel = panelRef.current;
    if (panel && !panel.contains(opener)) panel.querySelector<HTMLElement>("button")?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected && !panel?.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-overlay p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center">
      <section
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={id}
        className="w-full max-w-md rounded-lg border-2 border-line bg-surface p-5"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onCancel();
            return;
          }
          if (event.key !== "Tab") return;
          const buttons = [...(panelRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]") ?? [])];
          const first = buttons[0];
          const last = buttons.at(-1);
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <h2 id={id} className="font-display text-xl font-bold">{title}</h2>
        {children}
        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>
      </section>
    </div>
  );
}
