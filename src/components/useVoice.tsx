"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Kalau suara belum juga mulai selama ini, alur tetap jalan tanpa menunggu. */
const START_LIMIT_MS = 2500;

/**
 * Satu pemutar suara untuk satu bagian layar. `playing` berisi alamat suara yang sedang terdengar.
 * `onDone` dipanggil tepat sekali, saat selesai, saat gagal, atau saat suaranya terlalu lama dimuat.
 */
export function useVoice() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const doneRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const settle = useCallback(() => {
    window.clearTimeout(timerRef.current);
    const done = doneRef.current;
    doneRef.current = null;
    done?.();
  }, []);

  const stop = useCallback(() => {
    window.clearTimeout(timerRef.current);
    doneRef.current = null;
    audioRef.current?.pause();
    setPlaying(null);
  }, []);

  const play = useCallback((src: string, onDone?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    document.querySelectorAll("audio").forEach((other) => {
      if (other !== audio) other.pause();
    });
    window.clearTimeout(timerRef.current);
    doneRef.current = onDone ?? null;
    audio.src = src;
    setPlaying(src);
    setFailed(false);
    timerRef.current = window.setTimeout(settle, START_LIMIT_MS);
    audio.play().catch(() => {
      // Ditolak browser atau berkasnya gagal dimuat. Putaran baru tidak boleh ikut dibatalkan.
      if (audio.getAttribute("src") !== src || !audio.paused) return;
      setPlaying(null);
      settle();
    });
  }, [settle]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const element = (
    <audio
      ref={audioRef}
      preload="none"
      className="hidden"
      aria-hidden="true"
      onPlaying={() => window.clearTimeout(timerRef.current)}
      onPause={(event) => {
        if (event.currentTarget.paused) setPlaying(null);
      }}
      onError={() => setFailed(true)}
      onEnded={() => {
        setPlaying(null);
        settle();
      }}
    />
  );

  return { play, stop, playing, failed, element, audioRef };
}

/** Browser menolak suara otomatis sebelum layar pernah disentuh. */
export function canAutoplay(): boolean {
  return typeof navigator !== "undefined" && (navigator.userActivation?.hasBeenActive ?? true);
}
