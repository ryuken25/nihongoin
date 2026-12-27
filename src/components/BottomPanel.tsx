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
      if (event.key === "Tab") {
        const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), summary, a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable || focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === panelRef.current || document.activeElement === first)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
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

  const header =
    title || onClose ? (
      <div className="mb-3 flex items-start justify-between gap-3">
        {title ? (
          <h2 id={titleId} className="pt-2 font-display text-lg font-bold text-ink">
            {title}
          </h2>
        ) : (
          <span />
        )}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
          >
            <X aria-hidden size={20} />
          </button>
        ) : null}
      </div>
    ) : null;

  if (inline) {
    return (
      <section
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "w-full rounded-[10px] border border-line bg-surface p-4",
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
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      {onClose ? (
        <button
          type="button"
          aria-label="Tutup panel"
          data-panel-overlay
          tabIndex={-1}
          onClick={onClose}
          className="absolute inset-0 bg-overlay"
        />
      ) : (
        <div aria-hidden data-panel-overlay className="absolute inset-0 bg-overlay" />
      )}
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "bottom-panel-rise relative flex max-h-[75dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[10px] border border-b-0 border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink focus:outline-none",
          className,
        )}
      >
        {header}
        <div data-panel-scroll className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="shrink-0 border-t border-line pt-3">{footer}</div> : null}
      </section>
    </div>
  );
}
