import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Lambang nomor stasiun: huruf jalur di atas, nomor di bawah. */
export function StationNumber({ line, number, size = "md", className }: { line: string; number?: string; size?: "md" | "lg"; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 flex-col items-center justify-center rounded-full border-action bg-white font-display font-extrabold leading-none text-[#16202c]", size === "lg" ? "h-16 w-16 border-[7px] text-lg" : "h-12 w-12 border-[5px] text-sm", className)}>
      <span className={number ? (size === "lg" ? "text-sm" : "text-[0.625rem]") : line.length > 2 ? "text-xs" : undefined}>{line}</span>
      {number ? <span className={size === "lg" ? "text-xl" : "text-[0.9375rem]"}>{number}</span> : null}
    </span>
  );
}

/** Papan nama stasiun dengan garis jalur dan stasiun sebelum serta sesudahnya. */
export function StationSign({ children, previous, next, className }: { children: ReactNode; previous?: string; next?: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-md border-2 border-[#16202c] bg-white text-[#16202c]", className)}>
      <div className="px-4 pb-3 pt-4 text-center">{children}</div>
      <div aria-hidden className="relative flex h-3 items-center bg-action"><span className="absolute left-1/2 h-3 w-3 -translate-x-1/2 bg-[#f0b400]" /></div>
      {previous || next ? <div className="flex min-h-9 items-center justify-between gap-3 px-3 text-xs font-bold"><span>{previous ?? ""}</span><span className="text-right">{next ?? ""}</span></div> : null}
    </div>
  );
}
