import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

interface GenkouyoushiProps {
  children: ReactNode;
  className?: string;
}

export function Genkouyoushi({ children, className }: GenkouyoushiProps) {
  return (
    <div
      data-genkouyoushi
      className={cn(
        "relative isolate overflow-hidden rounded-[10px] border border-line bg-surface",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full text-line opacity-60"
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
      >
        <path
          d="M50 0V160M100 0V160M150 0V160M200 0V160M250 0V160M300 0V160M350 0V160M0 40H400M0 80H400M0 120H400"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
