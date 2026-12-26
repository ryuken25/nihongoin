"use client";

import { ArrowRight, Clock3, History } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/Button";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, JFT_LEVEL_THRESHOLDS, passCriteria, scoringSections, timedSections } from "@/config/exams";

export function ExamInfoPage({ simulationAvailable }: { simulationAvailable: boolean }) {
  const router = useRouter();
  const { state } = useGuest();
  const exam = state.onboarding.exam;
  const info = EXAM_INFO[exam];
  const pass = passCriteria[exam];
  const supported = exam === "n5" || exam === "jft";
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header><p className="text-sm font-medium text-action">{info.name}</p><h1 className="mt-1 font-display text-3xl font-bold">Simulasi dan format ujian</h1></header>
      <section className="rounded-[10px] border border-line bg-surface p-4">
        <h2 className="font-display text-xl font-bold">Simulasi mini</h2>
        <p className="mt-2 text-sm text-ink/70">12 soal contoh yang terpisah dari soal latihan. Waktu berjalan per blok dan jawaban tersimpan di server.</p>
        {!simulationAvailable ? <p role="status" className="mt-3 text-sm font-medium">Simulasi belum tersedia karena penyimpanan server belum terhubung.</p> : !supported ? <p className="mt-3 inline-flex rounded-[10px] border border-line px-3 py-2 text-sm font-medium">Masih disiapkan</p> : <>
          <p className="mt-3 text-xs font-medium text-ink/60">Soal contoh berstatus draft untuk development.</p>
          <Button className="mt-4" onClick={() => router.push("/ujian/simulasi")}>Mulai simulasi mini <ArrowRight aria-hidden size={18} /></Button>
        </>}
      </section>
      <section className="rounded-[10px] border border-line bg-surface p-4"><h2 className="font-display text-xl font-bold">Simulasi penuh</h2><p className="mt-2 text-sm text-ink/70">Masih disiapkan.</p></section>
      <section aria-labelledby="riwayat-simulasi">
        <h2 id="riwayat-simulasi" className="flex items-center gap-2 font-display text-xl font-bold"><History aria-hidden /> Riwayat simulasi</h2>
        {state.mockHistory.length === 0 ? <p className="mt-2 text-sm text-ink/70">Belum ada simulasi yang dikerjakan.</p> : <div className="mt-3 divide-y divide-line rounded-[10px] border border-line bg-surface px-4">{[...state.mockHistory].reverse().map((entry) => <article key={entry.id} className="py-4"><p className="font-medium">{EXAM_INFO[entry.exam].name}</p><p className="mt-1 text-sm text-ink/70">{entry.correct} dari {entry.total} benar ({entry.percentage ?? Math.round((entry.correct / entry.total) * 100)}%)</p><p className="mt-1 text-xs text-ink/60">{new Date(entry.completedAt).toLocaleString("id-ID")}</p></article>)}</div>}
        <p className="mt-2 text-xs text-ink/60">Riwayat ini hanya tersimpan di perangkatmu.</p>
      </section>
      <section aria-labelledby="format-ujian" className="min-w-0"><h2 id="format-ujian" className="flex items-center gap-2 font-display text-xl font-bold"><Clock3 aria-hidden /> Info format ujian asli</h2><p className="mt-2 text-sm text-ink/70">{info.scoreNote}</p>
        <div className="mt-4 overflow-x-auto rounded-[10px] border border-line bg-surface"><table className="w-full min-w-72 border-collapse text-left text-sm"><caption className="p-3 text-left font-medium">Blok waktu</caption><thead><tr className="border-y border-line"><th className="p-3">Bagian</th><th className="p-3">Menit</th></tr></thead><tbody>{timedSections[exam].map((section) => <tr key={section.id} className="border-b border-line last:border-0"><th className="p-3 font-normal">{section.label}</th><td className="p-3">{section.minutes}</td></tr>)}</tbody></table></div>
        {exam === "jft" ? <div className="mt-3 rounded-[10px] border border-line bg-surface p-4 text-sm text-ink/75"><p>Empat bagian berjalan berurutan dengan total 60 menit. Pembagian 15 menit per bagian adalah alokasi simulasi di app.</p><p className="mt-2">Tidak bisa kembali ke bagian sebelumnya. Di bagian mendengar, tidak bisa mundur atau lompat dan audio maksimal diputar 2 kali.</p></div> : null}
        <div className="mt-4 overflow-x-auto rounded-[10px] border border-line bg-surface"><table className="w-full min-w-72 border-collapse text-left text-sm"><caption className="p-3 text-left font-medium">Kelompok nilai</caption><thead><tr className="border-y border-line"><th className="p-3">Kelompok</th><th className="p-3">Skala</th></tr></thead><tbody>{scoringSections[exam].map((section) => <tr key={section.id} className="border-b border-line last:border-0"><th className="p-3 font-normal">{section.label}</th><td className="p-3">{section.minPossibleScore ?? 0}–{section.maxScore}</td></tr>)}</tbody></table></div>
        {pass ? <p className="mt-3 text-sm text-ink/70">Syarat asli total {pass.passScore} dari {pass.totalMax}, dengan batas minimum pada tiap kelompok nilai.</p> : null}
        {exam === "jft" ? <p className="mt-3 text-sm text-ink/70">Ambang skala asli: {JFT_LEVEL_THRESHOLDS.map((item) => `${item.level} ${item.minScore}`).join(", ")}.</p> : null}
      </section>
    </div>
  );
}
