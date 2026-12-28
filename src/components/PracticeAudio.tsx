"use client";

import { Volume2 } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/Button";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { VoiceBars } from "@/components/VoiceBars";
import { PEMERAN } from "@/config/pemeran";
import type { AudioSegment } from "@/content/schema";

/** Tombol putar soal mendengar. Menonjol sebelum diputar, karena soalnya baru bisa dijawab sesudah didengar. */
export function PlayButton({ plays, limit, playing, disabled = false, onPlay }: {
  plays: number;
  limit: number | null;
  playing: boolean;
  disabled?: boolean;
  onPlay: () => void;
}) {
  const left = limit === null ? null : Math.max(limit - plays, 0);
  return (
    <>
      <Button variant={plays === 0 ? "primary" : "secondary"} className="mt-3 w-full sm:w-auto sm:min-w-56" disabled={disabled || left === 0} onClick={onPlay}>
        {playing ? <VoiceBars /> : <Volume2 aria-hidden size={19} />}{left === 0 ? "Batas putar tercapai" : plays === 0 ? "Putar audio" : "Putar lagi"}
      </Button>
      {limit !== null ? <p data-play-count={plays} className="mt-2 text-sm text-ink/70">{plays === 0 ? `Bisa diputar ${limit} kali.` : left === 0 ? "Jatah putarnya sudah habis." : `Sisa ${left} kali putar.`}</p> : null}
    </>
  );
}

export function PracticeAudio({ segments, framed = true, playLimit = 2 }: { segments: AudioSegment[]; framed?: boolean; playLimit?: number | null }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audioSrc = segments.find((segment) => segment.audioSrc)?.audioSrc;
  const limitReached = playLimit !== null && plays >= playLimit;
  const speakers = [...new Set(segments.map((segment) => segment.speaker))];

  async function play() {
    if (!audioRef.current || limitReached) return;
    audioRef.current.currentTime = 0;
    setPlays((value) => value + 1);
    await audioRef.current.play().catch(() => undefined);
  }

  if (!audioSrc) return null;

  return (
    <div className={framed ? "rounded-[10px] border border-line bg-surface p-4" : undefined}>
      <div className="flex flex-wrap gap-3">
        {speakers.map((speaker) => {
          const person = PEMERAN[speaker];
          return <div key={speaker} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><p className="text-sm font-medium">{person.name}</p></div>;
        })}
      </div>
      <audio ref={audioRef} src={audioSrc} preload="none" className="hidden" aria-hidden="true" onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <PlayButton plays={plays} limit={playLimit} playing={playing} onPlay={() => void play()} />
    </div>
  );
}

/** Tombol suara kecil di samping satu kata materi. Boleh diputar berulang. */
export function WordAudio({ audioSrc, label }: { audioSrc?: string; label: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  if (!audioSrc) return null;

  async function play() {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    await audioRef.current.play().catch(() => undefined);
  }

  return (
    <>
      <audio ref={audioRef} src={audioSrc} preload="none" className="hidden" aria-hidden="true" />
      <button type="button" aria-label={label} onClick={() => void play()} className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><Volume2 aria-hidden size={21} /></button>
    </>
  );
}
