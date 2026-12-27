"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useEffectEvent } from "react";

import { Button } from "@/components/Button";
import { canAutoplay, useVoice } from "@/components/useVoice";
import { VoiceBars } from "@/components/VoiceBars";
import { questionVoiceUrl } from "@/config/voice";
import { choiceAt } from "@/lib/question-voice";

/** Tombol dengar. Dengan `marks`, pilihan yang sedang dibaca dilaporkan lewat `onChoice`. */
export function QuestionVoice({
  file,
  label,
  marks,
  onChoice,
  auto = false,
  autoDelay = 350,
}: {
  file: string;
  label: string;
  marks?: ReadonlyArray<readonly [number, number]>;
  onChoice?: (index: number | null) => void;
  auto?: boolean;
  autoDelay?: number;
}) {
  const { play, stop, playing, failed, element, audioRef } = useVoice();
  const src = questionVoiceUrl(file);
  const speaking = playing === src;
  const report = useEffectEvent((index: number | null) => onChoice?.(index));

  useEffect(() => {
    if (!auto || !canAutoplay()) return;
    const timer = window.setTimeout(() => play(src), autoDelay);
    return () => window.clearTimeout(timer);
  }, [auto, autoDelay, play, src]);

  useEffect(() => {
    if (!speaking || !marks) return;
    let frame = 0;
    let last: number | null = null;
    const follow = () => {
      const next = choiceAt(marks, audioRef.current?.currentTime ?? 0);
      if (next !== last) {
        last = next;
        report(next);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      report(null);
    };
  }, [audioRef, marks, speaking]);

  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      {element}
      <Button variant="secondary" onClick={() => speaking ? stop() : play(src)}>
        {speaking ? <VoiceBars /> : <Volume2 aria-hidden size={19} />}
        {speaking ? "Berhenti" : label}
      </Button>
      {failed ? <p role="status" className="text-sm text-ink/75">Suaranya belum bisa dimuat. Cek internetmu, lalu coba lagi.</p> : null}
    </div>
  );
}

export function AutoReadSwitch({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onToggle}
      className="inline-flex min-h-11 items-center gap-2.5 rounded-lg text-sm font-medium text-ink/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
    >
      <span aria-hidden className={`flex h-6 w-10 shrink-0 items-center rounded-full border-2 px-0.5 ${enabled ? "justify-end border-action bg-action" : "justify-start border-ink/60 bg-surface"}`}>
        <span className={`h-4 w-4 rounded-full ${enabled ? "bg-action-contrast" : "bg-ink/60"}`} />
      </span>
      Bacakan otomatis
    </button>
  );
}
