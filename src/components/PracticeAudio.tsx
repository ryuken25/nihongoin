"use client";

import { useRef, useState } from "react";

import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { SpeakerMark, VoiceBars } from "@/components/VoiceBars";
import { PEMERAN } from "@/config/pemeran";
import type { AudioSegment } from "@/content/schema";
import { cn } from "@/lib/cn";

/** Tombol putar soal mendengar. Menonjol sebelum diputar, karena soalnya baru bisa dijawab sesudah didengar. */
export function PlayButton({ plays, limit, playing, disabled = false, onPlay }: {
  plays: number;
  limit: number | null;
  playing: boolean;
  disabled?: boolean;
  onPlay: () => void;
}) {
  const left = limit === null ? null : Math.max(limit - plays, 0);
  const fresh = plays === 0;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <button
        type="button"
        disabled={disabled || left === 0}
        onClick={onPlay}
        className={cn(
          "inline-flex min-h-13 max-w-full items-center gap-3 rounded-full border-2 pr-6 text-left font-display text-lg font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed",
          left === 0 ? "border-ink/40 bg-transparent text-ink/75" : fresh ? "border-action bg-action text-action-contrast" : "border-action bg-surface text-action hover:bg-soft",
        )}
      >
        <span className={cn(
          "-my-0.5 -ml-0.5 flex h-13 w-13 shrink-0 items-center justify-center rounded-full border-[5px]",
          left === 0 ? "border-ink/40 text-ink/60" : fresh ? "border-action bg-action-contrast text-action" : "border-action bg-action text-action-contrast",
        )}>
          {playing ? <VoiceBars /> : <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6"><path d={left === 0 ? "M5 5h14v14H5z" : "M6 3.5 21 12 6 20.5z"} fill="currentColor" /></svg>}
        </span>
        {left === 0 ? "Batas putar tercapai" : fresh ? "Putar audio" : "Putar lagi"}
      </button>
      {limit !== null ? (
        <p data-play-count={plays} className="flex items-center gap-2 text-sm text-ink/75">
          {limit <= 5 ? (
            <span aria-hidden className="flex gap-1.5">
              {Array.from({ length: limit }, (_, index) => <span key={index} className={cn("h-3.5 w-3.5 rounded-full border-2", index < plays ? "border-ink/50" : "border-action bg-action")} />)}
            </span>
          ) : null}
          {fresh ? `Bisa diputar ${limit} kali.` : left === 0 ? "Jatah putarnya sudah habis." : `Sisa ${left} kali putar.`}
        </p>
      ) : null}
    </div>
  );
}

export function PracticeAudio({ segments, framed = true, playLimit = 2 }: { segments: AudioSegment[]; framed?: boolean; playLimit?: number | null }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ratio, setRatio] = useState(0);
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
    <div className={framed ? "border-t-[6px] border-action bg-soft p-4" : undefined}>
      <div className="flex flex-wrap gap-x-5 gap-y-3">
        {speakers.map((speaker) => {
          const person = PEMERAN[speaker];
          return <div key={speaker} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><p className="font-medium">{person.name}</p></div>;
        })}
      </div>
      <audio
        ref={audioRef}
        src={audioSrc}
        preload="none"
        className="hidden"
        aria-hidden="true"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          const { currentTime, duration } = event.currentTarget;
          setRatio(duration > 0 ? Math.min(currentTime / duration, 1) : 0);
        }}
      />
      <PlayButton plays={plays} limit={playLimit} playing={playing} onPlay={() => void play()} />
      <TrainTrack ratio={ratio} className="mt-4" />
    </div>
  );
}

/** Kereta berangkat saat suara mulai dan sampai di ujung rel saat suara habis. */
export function TrainTrack({ ratio, className }: { ratio: number; className?: string }) {
  return (
    <div aria-hidden className={cn("relative h-7", className)}>
      <span className="absolute inset-x-0 bottom-0 h-1.5 bg-ink/20" />
      <span className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-action" style={{ scale: `${ratio} 1` }} />
      <span className="absolute bottom-0 h-7 w-10" style={{ left: `calc((100% - 2.5rem) * ${ratio})` }}><AudioTrain /></span>
    </div>
  );
}

function AudioTrain() {
  return (
    <svg viewBox="0 0 40 22" className="absolute bottom-1.5 left-0 h-[1.375rem] w-10 text-action">
      <path d="M2 1h25c6 0 11 7 11 15v5H2z" fill="currentColor" />
      <path d="M6 6h6v6H6zM15 6h6v6h-6zM24 6h3.4c2.6 0 4.8 2.4 5.9 6H24z" fill="var(--c-surface)" />
    </svg>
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
      <button type="button" aria-label={label} onClick={() => void play()} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-action hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><SpeakerMark className="h-6 w-6" /></button>
    </>
  );
}
