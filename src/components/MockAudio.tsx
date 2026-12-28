"use client";

import { useRef, useState } from "react";

import { PlayButton } from "@/components/PracticeAudio";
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
  const [playing, setPlaying] = useState(false);
  if (!question.audio?.audioSrc) return null;
  const { speakers, audioSrc } = question.audio;
  return (
    <div className="border-b-2 border-line pb-5">
      <div className="flex flex-wrap gap-3">{[...new Set(speakers)].map((speaker) => <div key={speaker} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><p className="font-bold">{PEMERAN[speaker].name}</p></div>)}</div>
      <audio ref={audioRef} src={audioSrc} preload="none" className="hidden" aria-hidden="true" onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <PlayButton plays={plays} limit={maxPlays} playing={playing} disabled={disabled} onPlay={() => {
        void onPlay().then((allowed) => {
          if (allowed && audioRef.current) {
            audioRef.current.currentTime = 0;
            void audioRef.current.play().catch(() => undefined);
          }
        });
      }} />
    </div>
  );
}
