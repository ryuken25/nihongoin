"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { TrainTrack } from "@/components/PracticeAudio";
import { VoiceBars } from "@/components/VoiceBars";
import { LISTENING_GUIDE, listeningAnswerSeconds, listeningLeadSeconds } from "@/config/tryout";
import { questionVoiceUrl } from "@/config/voice";
import { cn } from "@/lib/cn";
import type { PublicMockQuestion } from "@/lib/mock/types";

type Phase = "gate" | "lead" | "question" | "options" | "answer" | "stuck";

const phaseText: Record<Exclude<Phase, "gate" | "stuck">, string> = {
  lead: "Suara mulai sebentar lagi",
  question: "Dengarkan soalnya",
  options: "Dengarkan pilihannya",
  answer: "Pilih jawabanmu",
};

/** Berkas suara hening sangat pendek. Diputar saat tombol ditekan supaya HP mengizinkan suara berikutnya. */
function silentClip(): string {
  const samples = 800;
  const buffer = new ArrayBuffer(44 + samples);
  const data = new DataView(buffer);
  const write = (offset: number, text: string) => [...text].forEach((char, index) => data.setUint8(offset + index, char.charCodeAt(0)));
  write(0, "RIFF");
  data.setUint32(4, 36 + samples, true);
  write(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, 8000, true);
  data.setUint32(28, 8000, true);
  data.setUint16(32, 1, true);
  data.setUint16(34, 8, true);
  write(36, "data");
  data.setUint32(40, samples, true);
  new Uint8Array(buffer, 44).fill(128);
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

/**
 * Bagian mendengar try out. Seperti rekaman di ruang ujian: suara jalan sendiri,
 * diputar sekali, ada jeda menjawab, lalu lanjut ke soal berikutnya.
 */
export function TryoutListening({ question, plays, selected, disabled, furigana, last, onPlay, onAnswer, onAdvance }: {
  question: PublicMockQuestion;
  plays: number;
  selected: number | null;
  disabled: boolean;
  furigana: boolean;
  last: boolean;
  onPlay: () => Promise<boolean>;
  onAnswer: (choiceIndex: number) => void;
  onAdvance: () => Promise<boolean>;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<Phase>("gate");
  const [left, setLeft] = useState(0);
  const [ratio, setRatio] = useState(0);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [missed, setMissed] = useState(false);
  const latest = useRef({ onPlay, onAdvance, plays });
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    latest.current = { onPlay, onAdvance, plays };
  });

  const partCount = question.part?.count ?? 1;
  const partPosition = question.part?.position ?? 1;
  const { id, type, spokenChoices } = question;
  const audioSrc = question.audio?.audioSrc;
  const spokenFile = spokenChoices?.file;
  const marks = useRef(spokenChoices?.marks);
  useEffect(() => { marks.current = spokenChoices?.marks; });

  // Layar HP jangan mati di tengah suara.
  useEffect(() => {
    if (!started || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    void navigator.wakeLock.request("screen").then((value) => {
      if (closed) void value.release();
      else lock = value;
    }).catch(() => undefined);
    return () => {
      closed = true;
      void lock?.release().catch(() => undefined);
    };
  }, [started]);

  useEffect(() => {
    if (!started) return;
    const audio = audioRef.current;
    if (!audio) return;
    let cancelled = false;
    const cleanups = new Set<() => void>();

    const pause = (ms: number) => new Promise<void>((resolve) => {
      const timer = window.setTimeout(done, ms);
      function done() {
        window.clearTimeout(timer);
        cleanups.delete(done);
        resolve();
      }
      cleanups.add(done);
    });

    const countdown = (seconds: number) => new Promise<void>((resolve) => {
      const end = Date.now() + seconds * 1000;
      setLeft(seconds);
      const timer = window.setInterval(() => {
        const rest = end - Date.now();
        setLeft(Math.max(0, Math.ceil(rest / 1000)));
        if (rest <= 0) done();
      }, 200);
      function done() {
        window.clearInterval(timer);
        cleanups.delete(done);
        if (release.current === done) release.current = null;
        resolve();
      }
      release.current = done;
      cleanups.add(done);
    });

    const playFile = async (src: string, onTime?: (time: number) => void) => {
      // Kalau suara gagal dimuat, tunggu sampai peserta menekan coba lagi.
      for (;;) {
        const played = await new Promise<boolean>((resolve) => {
          const ended = () => finish(true);
          const failed = () => finish(false);
          const progress = () => {
            setRatio(audio.duration > 0 ? Math.min(audio.currentTime / audio.duration, 1) : 0);
            onTime?.(audio.currentTime);
          };
          const stop = () => finish(true);
          function finish(value: boolean) {
            audio!.removeEventListener("ended", ended);
            audio!.removeEventListener("error", failed);
            audio!.removeEventListener("timeupdate", progress);
            cleanups.delete(stop);
            resolve(value);
          }
          audio.addEventListener("ended", ended);
          audio.addEventListener("error", failed);
          audio.addEventListener("timeupdate", progress);
          cleanups.add(stop);
          setRatio(0);
          audio.src = src;
          void audio.play().catch(failed);
        });
        if (played || cancelled) return;
        setPhase("stuck");
        await new Promise<void>((resolve) => {
          const done = () => {
            cleanups.delete(done);
            if (release.current === done) release.current = null;
            resolve();
          };
          release.current = done;
          cleanups.add(done);
        });
        if (cancelled) return;
        setPhase(onTime ? "options" : "question");
      }
    };

    /** Aksi ditolak selama jawaban sedang disimpan atau koneksi putus, jadi diulang sampai masuk. */
    const insist = async (work: () => Promise<boolean>, enough: () => boolean) => {
      while (!cancelled && !enough()) {
        if (await work()) return;
        await pause(600);
      }
    };

    async function run() {
      setSpeaking(null);
      setRatio(0);
      if (latest.current.plays === 0 && audioSrc) {
        setMissed(false);
        setPhase("lead");
        await countdown(listeningLeadSeconds(type, partPosition === 1));
        if (cancelled) return;
        await insist(() => latest.current.onPlay(), () => latest.current.plays > 0);
        if (cancelled) return;
        setPhase("question");
        await playFile(audioSrc);
        if (cancelled) return;
        if (spokenFile) {
          setPhase("options");
          await pause(500);
          if (cancelled) return;
          await playFile(questionVoiceUrl(spokenFile), (time) => {
            const current = [...(marks.current ?? [])].reverse().find(([, start]) => time >= start - 0.05);
            setSpeaking(current ? current[0] : null);
          });
          setSpeaking(null);
        }
      } else {
        setMissed(true);
      }
      if (cancelled) return;
      setPhase("answer");
      await countdown(listeningAnswerSeconds(type));
      await insist(() => latest.current.onAdvance(), () => false);
    }
    void run();

    return () => {
      cancelled = true;
      audio.pause();
      for (const done of [...cleanups]) done();
      release.current = null;
    };
  }, [audioSrc, id, partPosition, spokenFile, started, type]);

  const begin = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.src = silentClip();
      void audio.play().catch(() => undefined);
    }
    setPhase("lead");
    setStarted(true);
  }, []);

  const guide = LISTENING_GUIDE[type];
  const hidden = question.spokenChoices !== undefined;
  const heard = phase === "question" || phase === "options";

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <audio ref={audioRef} preload="auto" className="hidden" aria-hidden="true" />
      {guide && (partPosition === 1 || phase === "gate") ? (
        <div>
          <p lang="ja" className="font-display text-lg font-bold leading-8">{guide.ja}</p>
          <p className="mt-1 text-ink/75">{guide.id}</p>
        </div>
      ) : null}
      {phase === "gate" ? (
        <div className="panel flex flex-col items-start gap-4">
          <p>{partPosition === 1 && question.part?.number === 1
            ? "Pasang earphone atau naikkan volume. Setelah mulai, suara jalan sendiri dan tiap soal cuma diputar sekali."
            : "Bagian mendengar masih berjalan. Lanjutkan dari soal ini."}</p>
          <Button size="lg" data-enter-action onClick={begin}>{plays > 0 ? "Lanjut mendengar" : "Mulai mendengar"}</Button>
        </div>
      ) : (
        <div className="border-t-[6px] border-action bg-soft p-4">
          <div className="flex min-h-12 items-center justify-between gap-4">
            <p role="status" className="flex min-w-0 items-center gap-3 font-display text-lg font-extrabold">
              {heard ? <span className="text-action"><VoiceBars /></span> : null}
              {phase === "stuck" ? "Suaranya belum bisa dimuat" : phaseText[phase]}
            </p>
            {phase === "lead" || phase === "answer" ? <p aria-hidden data-tryout-countdown className="shrink-0 font-display text-3xl font-extrabold tabular-nums">{left}</p> : null}
          </div>
          {phase === "stuck" ? <p className="mt-1 text-ink/75">Cek internetmu. Waktu tetap berjalan.</p> : null}
          {phase === "answer" && missed ? <p className="mt-1 text-ink/75">Suara soal ini sudah diputar sebelum halaman dimuat ulang.</p> : null}
          {phase === "lead" && type === "listening_specific" ? <p className="mt-1 text-ink/75">Baca dulu pilihannya.</p> : null}
          <TrainTrack ratio={phase === "lead" ? 0 : phase === "answer" ? 1 : ratio} className="mt-3" />
          <div className="mt-4 flex flex-wrap gap-3">
            {phase === "lead" ? <Button variant="secondary" onClick={() => release.current?.()}>Putar sekarang</Button> : null}
            {phase === "stuck" ? <Button onClick={() => release.current?.()}>Coba lagi</Button> : null}
            {phase === "answer" ? <Button data-enter-action disabled={disabled} onClick={() => release.current?.()}>{last ? "Selesai" : "Soal berikutnya"}</Button> : null}
            {heard || phase === "stuck" ? <Button variant="ghost" disabled={disabled} onClick={() => void onAdvance()}>{last ? "Akhiri tanpa mendengar sisanya" : "Lewati soal ini"}</Button> : null}
          </div>
        </div>
      )}
      <div data-answer-choices role="group" aria-label="Pilihan jawaban try out" className={hidden ? cn("grid gap-3", question.choices.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2") : "flex flex-col gap-3"}>
        {question.choices.map((choice, index) => (
          <AnswerChoice key={`${id}-${index}`} marker={String(index + 1)} selected={selected === index} speaking={speaking === index} disabled={disabled || phase === "gate"} onSelect={() => onAnswer(index)}>
            {hidden ? <span className="font-medium">Pilihan {index + 1}</span> : <Furigana text={choice.text ?? ""} enabled={furigana} />}
          </AnswerChoice>
        ))}
      </div>
      {hidden && phase !== "gate" ? <p className="text-sm text-ink/75">Seperti di ujian asli, isi pilihannya cuma dibacakan.</p> : null}
      <p className="sr-only">Soal {partPosition} dari {partCount}</p>
    </div>
  );
}
