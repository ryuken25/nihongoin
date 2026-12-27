"use client";

import { X } from "lucide-react";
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
    panelRef.current?.focus();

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

    const reportHeight = () => onHeightChange?.(panel.getBoundingClientRect().height);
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
      className="press-light inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border-2 border-line bg-paper text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
    >
      <X aria-hidden size={20} />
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
          "w-full rounded-lg border-2 border-line bg-surface p-4",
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
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center">
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "bottom-panel-rise pointer-events-auto relative flex max-h-[55dvh] w-full max-w-[40rem] flex-col overflow-hidden rounded-t-lg border-2 border-b-0 border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink focus:outline-none sm:max-h-[65dvh]",
          className,
        )}
      >
        {header}
        <div data-panel-scroll className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="shrink-0 border-t-2 border-line pt-3">{footer}</div> : null}
      </section>
    </div>
  );
}
