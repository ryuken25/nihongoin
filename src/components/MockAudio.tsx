"use client";

import { Volume2 } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/Button";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { PublicMockQuestion } from "@/lib/mock/types";

export function MockAudio({ question, plays, maxPlays, disabled, onPlay }: {
  question: PublicMockQuestion;
  plays: number;
  maxPlays: number;
  disabled: boolean;
  onPlay: () => Promise<boolean>;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  if (!question.audio) return null;
  const { speakers, audioSrc } = question.audio;
  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="flex flex-wrap gap-3">{speakers.map((speaker, index) => <div key={`${speaker}-${index}`} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><div><p className="text-sm font-medium">{PEMERAN[speaker].name}</p><p className="text-xs text-ink/65">{PEMERAN[speaker].role}</p></div></div>)}</div>
      {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="none" className="hidden" aria-hidden="true" /> : null}
      <Button variant="secondary" className="mt-3" disabled={disabled || !audioSrc || plays >= maxPlays} onClick={() => {
        void onPlay().then((allowed) => {
          if (allowed && audioRef.current) {
            audioRef.current.currentTime = 0;
            void audioRef.current.play().catch(() => undefined);
          }
        });
      }}><Volume2 aria-hidden size={19} />{plays >= maxPlays ? "Batas putar tercapai" : "Putar audio"}<span className="text-xs">({plays}/{maxPlays})</span></Button>
      <p className="mt-2 text-sm font-medium text-wrong">Placeholder audio development. Isi suara bukan rekaman soal final.</p>
    </div>
  );
}
