import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Tiga batang kecil yang bergerak selama suara terdengar. */
export function VoiceBars() {
  return <span aria-hidden className="voice-bars flex h-5 items-center gap-[3px]"><span /><span /><span /></span>;
}

/** Corong pengeras suara peron. `off` mencoretnya. */
export function SpeakerMark({ off = false, className }: { off?: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("h-5 w-5 shrink-0", className)} fill="none">
      <path d="M2.5 8.5h4.2L13 3.4v17.2l-6.3-5.1H2.5z" fill="currentColor" />
      {off
        ? <path d="m16.5 9 5.5 6m0-6-5.5 6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
        : <path d="M16.4 8.6c1.8 2 1.8 4.8 0 6.8M19.3 5.6c3.5 3.7 3.5 9.1 0 12.8" stroke="currentColor" strokeWidth="2.4" />}
    </svg>
  );
}

/** Tombol dengar: lambang bulat di kiri, namanya di kanan, sebentuk dengan tombol ganti ujian. */
export function VoiceButton({ speaking, children, onClick, className }: { speaking: boolean; children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("group inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-full border-2 border-action bg-surface pr-4 text-left font-bold text-action hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action", className)}
    >
      <span className="-my-0.5 -ml-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-action text-action-contrast">{speaking ? <VoiceBars /> : <SpeakerMark />}</span>
      {children}
    </button>
  );
}
