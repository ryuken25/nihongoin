"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { Lulu } from "@/components/Lulu";
import { PlaceHeader } from "@/components/PlaceHeader";
import { StationNumber } from "@/components/StationSign";
import { TrainLoading } from "@/components/TrainLoading";
import { useAccount } from "@/components/AccountProvider";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, JFT_LEVEL_THRESHOLDS, passCriteria, scoringSections, timedSections } from "@/config/exams";
import type { ExamId } from "@/config/exams";
import { tryoutMinutes, tryoutQuestionCount } from "@/config/tryout";
import { cn } from "@/lib/cn";
import type { MockHistoryEntry } from "@/lib/guest";

export function ExamInfoPage({ simulationAvailable, availableExams, tryoutExams }: { simulationAvailable: boolean; availableExams: Record<ExamId, boolean>; tryoutExams: Record<ExamId, boolean> }) {
  const router = useRouter();
  const { state } = useGuest();
  const { user } = useAccount();
  const [serverResult, setServerResult] = useState<{
    userId: string;
    history: MockHistoryEntry[];
    loading: boolean;
    error: boolean;
  } | null>(null);
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void fetch("/api/mock/history", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Riwayat gagal dimuat");
        const body = await response.json() as { history: MockHistoryEntry[] };
        if (!controller.signal.aborted) {
          setServerResult({ userId, history: body.history, loading: true, error: false });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof DOMException && error.name === "AbortError")) {
          setServerResult({ userId, history: [], loading: false, error: true });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setServerResult((current) => current?.userId === userId ? { ...current, loading: false } : current);
        }
      });
    return () => controller.abort();
  }, [userId]);
  const exam = state.onboarding.exam;
  const info = EXAM_INFO[exam];
  const pass = passCriteria[exam];
  const contentAvailable = availableExams[exam];
  const currentServerResult = serverResult?.userId === userId ? serverResult : null;
  const historyLoading = Boolean(userId) && (currentServerResult === null || currentServerResult.loading);
  const historyError = currentServerResult?.error ?? false;
  const history = user ? currentServerResult?.history ?? [] : state.mockHistory;
  const blocks = timedSections[exam];
  const totalMinutes = blocks.reduce((sum, block) => sum + (block.minutes ?? 0), 0);
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PlaceHeader place="balai" title="Try out dan format ujian" />
      <div className="grid min-w-0 gap-6 xl:grid-cols-2 xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Kartu peserta seperti yang dibawa ke ruang ujian di Jepang. Kertasnya tetap putih di tema gelap. */}
          <section aria-labelledby="tryout-penuh" data-theme="light" data-dunia={state.settings.world} className="warna-terang overflow-hidden rounded-xl border-2 border-[#16202c] bg-white text-[#16202c]">
            <div className="flex items-end justify-between gap-3 border-b-2 border-[#16202c] px-4 py-3 sm:px-5">
              <h2 id="tryout-penuh" className="font-judul text-2xl leading-tight">Try out {info.shortName}</h2>
              <span lang="ja" aria-hidden className="shrink-0 font-display text-lg font-extrabold tracking-[0.2em]">受験票</span>
            </div>
            <div className="flex items-stretch">
              <dl className="min-w-0 flex-1 divide-y divide-[#16202c]/25">
                <SlipRow name="Ujian">{info.name}</SlipRow>
                <SlipRow name="Soal">{tryoutQuestionCount(exam)} soal, buatan kami sendiri</SlipRow>
                <SlipRow name="Waktu">{tryoutMinutes(exam)} menit, {exam === "jft" ? "untuk semua bagian" : `${blocks.length} sesi`}</SlipRow>
              </dl>
              <div className="flex w-26 shrink-0 items-center justify-center border-l-2 border-[#16202c] p-2 sm:w-36 sm:p-3">
                <span className="flex aspect-[3/4] w-full items-end justify-center overflow-hidden border border-[#16202c]/50 bg-[#bfe3f2]"><Lulu scene="belajar" className="h-auto w-full" /></span>
              </div>
            </div>
            <div className="border-t-2 border-[#16202c] px-4 py-4 sm:px-5">
              {!tryoutExams[exam] ? <p role="status" className="font-medium">Masih disiapkan</p> : !simulationAvailable ? <p role="status" className="font-medium">Simulasi belum tersedia saat ini.</p> : <>
                <p className="text-sm">Susunan soal dan waktunya mengikuti ujian asli. Siapkan waktu tanpa gangguan.</p>
                <Button size="lg" className="mt-3 w-full sm:w-auto" onClick={() => router.push("/ujian/simulasi?jenis=penuh&mulai=1")}>Mulai try out</Button>
              </>}
            </div>
          </section>

          <section aria-labelledby="simulasi-mini" className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h2 id="simulasi-mini" className="font-judul text-xl">Simulasi mini</h2>
              <p className="text-ink/75">{info.mockQuestionCount} soal, kalau waktumu cuma sebentar.</p>
            </div>
            {!contentAvailable ? <p role="status" className="font-medium">Masih disiapkan</p> : !simulationAvailable ? null : <Button variant="secondary" onClick={() => router.push("/ujian/simulasi?mulai=1")}>Mulai simulasi mini</Button>}
          </section>

          <section aria-labelledby="riwayat-simulasi" className="panel min-w-0">
            <h2 id="riwayat-simulasi" className="font-judul text-2xl">Riwayat nilai</h2>
            {historyLoading ? <TrainLoading label="Memuat riwayat" className="!mx-0 !px-0 !py-4" /> : historyError ? <p role="alert" className="mt-2 text-wrong">Riwayat akun belum bisa dimuat.</p> : history.length === 0 ? (
              <div className="mt-4">
                <MarkRow total={info.mockQuestionCount} filled={0} />
                <p className="mt-3 text-ink/75">Belum ada hasil. Selesaikan satu try out atau simulasi, nilainya muncul di sini.</p>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {[...history].reverse().map((entry) => (
                  <li key={entry.id} data-line={entry.exam} className="flex items-start gap-4 py-4">
                    <StationNumber line={EXAM_INFO[entry.exam].shortName} />
                    <div className="min-w-0 flex-1">
                      {entry.estimate ? <p className="font-display text-xl font-extrabold leading-snug tabular-nums">Try out, kira-kira {entry.estimate.total} dari {entry.estimate.max}</p> : null}
                      <p className={entry.estimate ? "text-ink/75" : "font-display text-lg font-extrabold leading-snug"}>{entry.correct} dari {entry.total} benar ({entry.percentage ?? Math.round((entry.correct / entry.total) * 100)}%)</p>
                      {entry.total <= 24 ? <MarkRow className="mt-2" total={entry.total} filled={entry.correct} /> : null}
                      <p className="mt-2 text-sm text-ink/75">{EXAM_INFO[entry.exam].name}, {new Date(entry.completedAt).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {user || history.length > 0 ? <p className="mt-2 text-sm text-ink/75">{user ? "Riwayat akun hanya memuat simulasi yang sudah dikumpulkan." : "Riwayat tamu ini hanya tersimpan di perangkatmu."}</p> : null}
          </section>
        </div>

        <section aria-labelledby="format-ujian" className="panel min-w-0">
          <h2 id="format-ujian" className="font-judul text-2xl">Format {info.name} yang asli</h2>
          <h3 className="mt-5 font-display text-lg font-bold">Urutan bagian</h3>
          <p className="mt-1 text-ink/75">{exam === "jft" ? "Total 60 menit untuk semua bagian, tanpa batas waktu per bagian." : `Total ${totalMinutes} menit.`}</p>
          <ol className="mt-4">
            {blocks.map((block, index) => (
              <li key={block.id} className="relative flex gap-4" style={{ minHeight: `${3.75 + (block.minutes ?? 0) * 0.045}rem` }}>
                <span aria-hidden className="absolute bottom-0 left-[1.125rem] top-6 w-3 bg-action" />
                <StationNumber line={String(index + 1)} className="relative" />
                <p className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 self-start">
                  <span className="min-w-0 break-words font-medium">{block.label}</span>
                  {block.minutes ? <span className="shrink-0 font-display text-lg font-extrabold tabular-nums">{block.minutes} menit</span> : null}
                </p>
              </li>
            ))}
            <li className="flex items-center gap-4"><span aria-hidden className="ml-1.5 h-3 w-9 bg-action" /><span className="text-sm text-ink/75">Selesai</span></li>
          </ol>
          {exam === "jft" ? <p className="mt-4 text-ink/75">Di dalam satu bagian kamu boleh kembali dan mengubah jawaban, kecuali bagian mendengar yang berjalan berurutan. Pindah bagian tidak bisa balik dan audio maksimal diputar 2 kali.</p> : null}

          <h3 className="mt-9 font-display text-lg font-bold">Nilai</h3>
          <p className="mt-1 text-ink/75">{pass ? `Lulus kalau totalnya minimal ${pass.passScore} dari ${pass.totalMax} dan tiap kelompok mencapai batas minimumnya.` : "Nilainya satu skala. Tanda di garis menunjukkan nilai awal tiap level."}</p>
          <ul className="mt-5 flex flex-col gap-6">
            {scoringSections[exam].map((section) => {
              const low = section.minPossibleScore ?? 0;
              const marks = exam === "jft" ? JFT_LEVEL_THRESHOLDS.map((item) => ({ score: item.minScore, name: item.level })) : section.minPassScore ? [{ score: section.minPassScore, name: "" }] : [];
              return (
                <li key={section.id}>
                  <p className="flex items-baseline justify-between gap-3"><span className="font-medium">{section.label}</span><span className="shrink-0 font-display font-extrabold tabular-nums">{low} sampai {section.maxScore}</span></p>
                  <ScoreRuler low={low} high={section.maxScore} marks={marks} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function SlipRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="px-4 py-2.5 sm:flex sm:gap-3 sm:px-5 sm:py-3">
      <dt className="shrink-0 text-sm sm:w-14 sm:leading-6">{name}</dt>
      <dd className="min-w-0 break-words font-bold">{children}</dd>
    </div>
  );
}

/** Baris bulatan lembar jawaban. Yang dihitamkan sebanyak jawaban benar. */
function MarkRow({ total, filled, className }: { total: number; filled: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex flex-wrap gap-1.5", className)}>
      {Array.from({ length: total }, (_, index) => <span key={index} className={cn("h-5 w-3 rounded-full border-2", index < filled ? "border-action bg-action" : "border-ink/40")} />)}
    </span>
  );
}

/** Garis skala dengan tanda di nilai yang perlu dicapai. */
function ScoreRuler({ low, high, marks }: { low: number; high: number; marks: Array<{ score: number; name: string }> }) {
  const place = (score: number) => `${((score - low) / (high - low)) * 100}%`;
  const first = marks[0];
  return (
    <div className="mt-2">
      <div className="relative h-2.5 bg-line">
        {first ? <span aria-hidden className="absolute inset-y-0 right-0 bg-action" style={{ left: place(first.score) }} /> : null}
        {marks.map((mark) => <span key={mark.score} aria-hidden className="absolute -bottom-1.5 -top-1.5 w-1 -translate-x-1/2 bg-ink" style={{ left: place(mark.score) }} />)}
      </div>
      <div className={cn("relative mt-2.5 text-sm leading-tight text-ink/75", first?.name ? "h-10" : "h-5")}>
        {marks.map((mark, index) => mark.name
          ? <span key={mark.score} className={cn("absolute text-center", index === marks.length - 1 ? "-translate-x-1" : "-translate-x-1/2")} style={{ left: place(mark.score) }}><strong className="block text-ink">{mark.name}</strong> <span className="tabular-nums">{mark.score}</span></span>
          : <span key={mark.score} className="absolute whitespace-nowrap" style={{ left: `calc(${place(mark.score)} - 2px)` }}>minimal {mark.score}</span>)}
      </div>
    </div>
  );
}
