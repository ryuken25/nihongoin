import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Tiket dua bagian. Lubang sobekannya selalu jatuh tepat di garis putus-putus. */
export function TicketStub({ top, children, className }: { top: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="stub-top bg-soft px-5 pb-4 pt-4 sm:px-6">{top}</div>
      <div className="stub-bottom relative bg-soft px-5 pb-5 pt-4 sm:px-6">
        <span aria-hidden className="absolute inset-x-5 -top-px border-t-2 border-dashed border-ink/35" />
        {children}
      </div>
    </div>
  );
}
