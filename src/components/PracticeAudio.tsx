"use client";

import { Volume2 } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/Button";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { AudioSegment } from "@/content/schema";

export function PracticeAudio({ segments }: { segments: AudioSegment[] }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(0);
  const audioSrc = segments.find((segment) => segment.audioSrc)?.audioSrc;
  const speakers = [...new Set(segments.map((segment) => segment.speaker))];
  const placeholder = process.env.NODE_ENV !== "production" && audioSrc?.startsWith("/media/dev/");

  async function play() {
    if (!audioRef.current || plays >= 2) return;
    audioRef.current.currentTime = 0;
    setPlays((value) => value + 1);
    await audioRef.current.play().catch(() => undefined);
  }

  return (
    <div className="rounded-[10px] border border-line bg-surface p-4">
      <div className="flex flex-wrap gap-3">
        {speakers.map((speaker) => {
          const person = PEMERAN[speaker];
          return <div key={speaker} className="flex items-center gap-2"><SpeakerPortrait id={speaker} /><div><p className="text-sm font-medium">{person.name}</p><p className="text-xs text-ink/65">{person.role}</p></div></div>;
        })}
      </div>
      {audioSrc ? <audio ref={audioRef} src={audioSrc} preload="auto" className="hidden" aria-hidden="true" /> : null}
      <Button variant="secondary" className="mt-3" disabled={!audioSrc || plays >= 2} onClick={() => void play()}><Volume2 aria-hidden size={19} />{plays >= 2 ? "Batas putar tercapai" : "Putar audio"}<span className="text-xs">({plays}/2)</span></Button>
      {placeholder ? <p className="mt-2 text-sm font-medium text-wrong">Placeholder audio development. Isi suara bukan rekaman soal final.</p> : null}
    </div>
  );
}
