"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/Button";
import { useAccount } from "@/components/AccountProvider";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, JFT_LEVEL_THRESHOLDS, passCriteria, scoringSections, timedSections } from "@/config/exams";
import type { ExamId } from "@/config/exams";
import type { MockHistoryEntry } from "@/lib/guest";

export function ExamInfoPage({ simulationAvailable, availableExams }: { simulationAvailable: boolean; availableExams: Record<ExamId, boolean> }) {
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
  return (
    <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
      <header><h1 className="mt-1 font-display text-3xl font-extrabold">Simulasi dan format ujian</h1></header>
      <div className="grid min-w-0 gap-6 xl:grid-cols-2 xl:items-start xl:gap-10">
      <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
      <section className="relative overflow-hidden rounded-lg border-2 border-action bg-surface p-5 pl-8">
        <span aria-hidden className="absolute inset-y-0 left-0 w-3 bg-action" />
        <h2 className="font-display text-2xl font-extrabold">Simulasi mini</h2>
        <p className="mt-2 text-sm text-ink/70">12 soal contoh yang terpisah dari soal latihan. {exam === "jft" ? "Satu waktu total dipakai untuk semua bagian." : "Waktu berjalan per blok."} Jawaban tersimpan setiap kali kamu memilih.</p>
        {!contentAvailable ? <p role="status" className="mt-3 inline-flex rounded-lg border border-line px-3 py-2 text-sm font-medium">Masih disiapkan</p> : !simulationAvailable ? <p role="status" className="mt-3 text-sm font-medium">Simulasi belum tersedia saat ini.</p> : <>
          <p className="mt-3 text-xs font-medium text-ink/70">Soal contoh untuk latihan, bukan soal resmi.</p>
          <Button className="mt-4" onClick={() => router.push("/ujian/simulasi")}>Mulai simulasi mini <ArrowRight aria-hidden size={18} /></Button>
        </>}
      </section>
      <section aria-labelledby="riwayat-simulasi">
        <h2 id="riwayat-simulasi" className="flex items-center gap-2 font-display text-xl font-bold">Riwayat simulasi</h2>
        {historyLoading ? <p className="mt-2 text-sm text-ink/70">Memuat riwayat…</p> : historyError ? <p role="alert" className="mt-2 text-sm text-wrong">Riwayat akun belum bisa dimuat.</p> : history.length === 0 ? <p className="mt-2 text-sm text-ink/70">Belum ada simulasi yang dikumpulkan.</p> : <div className="mt-3 divide-y divide-line rounded-lg border-2 border-line bg-surface px-4">{[...history].reverse().map((entry) => <article key={entry.id} className="py-4"><p className="font-medium">{EXAM_INFO[entry.exam].name}</p><p className="mt-1 text-sm text-ink/70">{entry.correct} dari {entry.total} benar ({entry.percentage ?? Math.round((entry.correct / entry.total) * 100)}%)</p><p className="mt-1 text-xs text-ink/70">{new Date(entry.completedAt).toLocaleString("id-ID")}</p></article>)}</div>}
        <p className="mt-2 text-xs text-ink/70">{user ? "Riwayat akun hanya memuat simulasi yang sudah dikumpulkan." : "Riwayat tamu ini hanya tersimpan di perangkatmu."}</p>
      </section>
      </div>
      <section aria-labelledby="format-ujian" className="min-w-0"><h2 id="format-ujian" className="flex items-center gap-2 font-display text-xl font-bold">Info format ujian asli</h2><p className="mt-2 text-sm text-ink/70">{info.scoreNote}</p>
        {exam === "jft" ? <div className="mt-4 rounded-lg border-2 border-line bg-surface p-4 text-sm text-ink/75"><p>Total 60 menit untuk semua bagian, tanpa batas waktu per bagian.</p><p className="mt-2">Di dalam satu bagian kamu boleh kembali dan mengubah jawaban, kecuali bagian mendengar yang berjalan berurutan. Pindah bagian tidak bisa balik dan audio maksimal diputar 2 kali.</p></div> : <div className="mt-4 overflow-x-auto rounded-lg border-2 border-line bg-surface"><table className="w-full min-w-72 border-collapse text-left text-sm"><caption className="bg-action p-3 text-left font-display text-base font-bold text-action-contrast">Blok waktu</caption><thead><tr className="border-b-2 border-line"><th className="p-3">Bagian</th><th className="p-3">Menit</th></tr></thead><tbody>{timedSections[exam].map((section) => <tr key={section.id} className="border-b border-line last:border-0"><th className="p-3 font-normal">{section.label}</th><td className="p-3 font-display text-base font-bold tabular-nums">{section.minutes}</td></tr>)}</tbody></table></div>}
        <div className="mt-4 overflow-x-auto rounded-lg border-2 border-line bg-surface"><table className="w-full min-w-72 border-collapse text-left text-sm"><caption className="bg-action p-3 text-left font-display text-base font-bold text-action-contrast">Kelompok nilai</caption><thead><tr className="border-b-2 border-line"><th className="p-3">Kelompok</th><th className="p-3">Skala</th></tr></thead><tbody>{scoringSections[exam].map((section) => <tr key={section.id} className="border-b border-line last:border-0"><th className="p-3 font-normal">{section.label}</th><td className="p-3 font-display text-base font-bold tabular-nums">{section.minPossibleScore ?? 0} sampai {section.maxScore}</td></tr>)}</tbody></table></div>
        {pass ? <p className="mt-3 text-sm text-ink/70">Syarat asli total {pass.passScore} dari {pass.totalMax}, dengan batas minimum pada tiap kelompok nilai.</p> : null}
        {exam === "jft" ? <p className="mt-3 text-sm text-ink/70">Ambang skala asli: {JFT_LEVEL_THRESHOLDS.map((item) => `${item.level} ${item.minScore}`).join(", ")}.</p> : null}
      </section>
      </div>
    </div>
  );
}
