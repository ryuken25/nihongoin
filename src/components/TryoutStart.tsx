"use client";

import { useRef, useState } from "react";

import { BackSign } from "@/components/BackSign";
import { Button } from "@/components/Button";
import { PlaceHeader } from "@/components/PlaceHeader";
import { VoiceButton } from "@/components/VoiceBars";
import { EXAM_INFO, timedSections, type ExamId } from "@/config/exams";
import { tryoutMinutes, tryoutQuestionCount, tryoutSectionCount } from "@/config/tryout";

/** Lama sesi digambar sebagai panjang rel, jadi sesi yang panjang kelihatan panjang. */
export function TryoutRoute({ exam }: { exam: ExamId }) {
  return (
    <ol className="relative mt-3">
      {timedSections[exam].map((section, index) => (
        <li key={section.id} className="relative flex gap-4" style={{ minHeight: `${4 + (section.minutes ?? 15) * 0.03}rem` }}>
          <span aria-hidden className="absolute bottom-0 left-[1.0625rem] top-5 w-2.5 bg-action" />
          <span aria-hidden className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[5px] border-action bg-surface font-display font-extrabold leading-none">{index + 1}</span>
          <span className="min-w-0 flex-1 pt-0.5">
            <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 break-words font-bold">{section.label}</span>{section.minutes ? <span className="shrink-0 font-display font-extrabold tabular-nums">{section.minutes} menit</span> : null}</span>
            <span className="block text-sm text-ink/75">{tryoutSectionCount(exam, section.id)} soal</span>
          </span>
        </li>
      ))}
      <li className="flex items-center gap-4"><span aria-hidden className="ml-1 h-3 w-9 bg-action" /><span className="text-sm text-ink/75">Selesai, nilainya langsung keluar</span></li>
    </ol>
  );
}

export function TryoutStart({ exam, available, busy, error, onStart }: {
  exam: ExamId;
  available: boolean;
  busy: boolean;
  error: string | null;
  onStart: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [testing, setTesting] = useState(false);
  const jft = exam === "jft";
  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <PlaceHeader place="balai" title={`Try out ${EXAM_INFO[exam].name}`}>{tryoutQuestionCount(exam)} soal, {tryoutMinutes(exam)} menit</PlaceHeader>
      <div className="panel grid gap-7 sm:grid-cols-2 sm:gap-10">
        <section aria-labelledby="urutan-tryout">
          <h2 id="urutan-tryout" className="font-judul text-xl">Urutan sesi</h2>
          <TryoutRoute exam={exam} />
        </section>
        <section aria-labelledby="aturan-tryout">
          <h2 id="aturan-tryout" className="font-judul text-xl">Aturan mainnya</h2>
          <ul className="mt-3 flex flex-col gap-3 text-ink/85">
            <li className="font-bold text-ink">Waktu tetap berjalan walaupun halaman ini ditutup.</li>
            {jft ? <>
              <li>Satu waktu dipakai untuk semua bagian. Kalau habis, try out langsung dikumpulkan.</li>
              <li>Bagian yang sudah selesai tidak bisa dibuka lagi.</li>
              <li>Di bagian mendengar, audio bisa diputar 2 kali dan soalnya tidak bisa diulang.</li>
            </> : <>
              <li>Tiap sesi punya waktu sendiri. Kalau habis, kamu langsung pindah ke sesi berikutnya.</li>
              <li>Di sesi tertulis kamu bebas lompat soal lewat lembar jawaban.</li>
              <li>Di sesi mendengar, suara jalan sendiri dan cuma diputar sekali.</li>
            </>}
            <li>Kunci dan pembahasan dibuka setelah selesai.</li>
          </ul>
          <audio ref={audioRef} src="/media/n5/n5-lqr-001.mp3" preload="none" className="hidden" aria-hidden="true" onPlaying={() => setTesting(true)} onPause={() => setTesting(false)} onEnded={() => setTesting(false)} />
          <VoiceButton speaking={testing} className="mt-5" onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            audio.currentTime = 0;
            void audio.play().catch(() => undefined);
          }}>Tes suara dulu</VoiceButton>
        </section>
      </div>
      {error ? <p role="alert" className="font-medium text-wrong">{error}</p> : null}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
        {available
          ? <Button size="lg" className="sm:min-w-56" disabled={busy} onClick={onStart}>{busy ? "Menyiapkan soal…" : "Mulai try out"}</Button>
          : <p role="status" className="font-bold">Masih disiapkan</p>}
        <BackSign href="/ujian">Kembali ke Ujian</BackSign>
      </div>
    </div>
  );
}
