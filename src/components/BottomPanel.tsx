"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

interface BottomPanelProps {
  open: boolean;
  onClose?: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  inline?: boolean;
  className?: string;
  onHeightChange?: (height: number) => void;
  /** Di layar lebar panel ikut tata letak halaman, bukan menempel di bawah layar. */
  dock?: "side" | "below";
  /** Warna pita di tepi atas panel. */
  tone?: "correct" | "wrong";
}

export function BottomPanel({
  open,
  onClose,
  title,
  children,
  footer,
  inline = false,
  className,
  onHeightChange,
  dock,
  tone,
}: BottomPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open || inline) {
      return;
    }

    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    panelRef.current?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previous?.focus();
    };
  }, [open, inline, onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || inline || !panel) {
      onHeightChange?.(0);
      return;
    }

    const reportHeight = () => {
      const floating = panel.parentElement && getComputedStyle(panel.parentElement).position === "fixed";
      onHeightChange?.(floating ? panel.getBoundingClientRect().height : 0);
    };
    reportHeight();
    const observer = new ResizeObserver(reportHeight);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      onHeightChange?.(0);
    };
  }, [inline, onHeightChange, open]);

  if (!open) {
    return null;
  }

  const closeButton = onClose ? (
    <button
      type="button"
      onClick={onClose}
      aria-label="Tutup panel"
      className="-mr-2 -mt-1.5 min-h-11 shrink-0 px-2 font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
    >
      Tutup
    </button>
  ) : null;
  const header = inline ? (
    title || onClose ? (
      <div className="mb-3 flex items-start justify-between gap-3">
        {title ? (
          <h2 id={titleId} className="pt-2 font-display text-lg font-extrabold text-ink">
            {title}
          </h2>
        ) : (
          <span />
        )}
        {closeButton}
      </div>
    ) : null
  ) : onClose ? (
    <div className="mb-3 flex items-start justify-between gap-3">
      {title ? <h2 id={titleId} className="sr-only">{title}</h2> : <span />}
      {closeButton}
    </div>
  ) : title ? (
    <h2 id={titleId} className="sr-only">{title}</h2>
  ) : null;

  if (inline) {
    return (
      <section
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "w-full border-t-[10px] border-action bg-surface pt-4",
          className,
        )}
      >
        {header}
        <div className="min-w-0">{children}</div>
        {footer ? <div className="mt-4">{footer}</div> : null}
      </section>
    );
  }

  return (
    <div className={cn("pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center", dock && "lg:z-auto lg:block lg:min-w-0", dock === "below" && "lg:static", dock === "side" && "lg:sticky lg:top-6")}>
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "bottom-panel-rise pointer-events-auto relative flex max-h-[55dvh] w-full max-w-[40rem] flex-col overflow-hidden border-x-line border-b-line border-t-[10px] bg-surface p-4 sm:border-x-2 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink focus:outline-none sm:max-h-[65dvh]",
          tone === "correct" ? "border-t-correct" : tone === "wrong" ? "border-t-wrong" : "border-t-action",
          dock && "lg:max-w-none lg:border-b-2 lg:p-5",
          dock === "side" && "lg:max-h-[calc(100dvh-12.5rem)]",
          dock === "below" && "lg:max-h-none lg:overflow-visible",
          className,
        )}
      >
        {header}
        <div data-panel-scroll className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className={cn("shrink-0 border-t-2 border-line pt-3", dock === "below" && "lg:sticky lg:bottom-0 lg:-mx-5 lg:-mb-5 lg:bg-surface lg:px-5 lg:pb-5")}>{footer}</div> : null}
      </section>
    </div>
  );
}
