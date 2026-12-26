"use client";

import { Bookmark, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { useGuest } from "@/components/GuestProvider";
import type { Question } from "@/content/schema";
import type { DailyTarget } from "@/lib/guest";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { formatReviewDue, toLocalDateKey } from "@/lib/review";

export function ProfilePage({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const { state, updateGuest, resetGuest } = useGuest();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const activities = Object.values(state.activity);
  const answered = activities.reduce((sum, day) => sum + day.answered, 0);
  const correct = activities.reduce((sum, day) => sum + day.correct, 0);
  const percentage = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const reviewQuestions = questions.filter((question) => state.reviews[question.id]);
  const savedQuestions = questions.filter((question) => state.savedQuestions.includes(question.id));

  function startReview() {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam: "n5",
      count: 20,
      questionIds: reviewQuestions.map((question) => question.id),
      seed,
      todayKey: toLocalDateKey(new Date()),
      reviews: state.reviews,
      lastAnsweredAt: state.lastAnsweredAt,
    });
    const session = makeActiveSession(selected, "n5", false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam: "n5" }, activeSession: session }));
    router.push("/latihan/sesi");
  }

  return (
    <div className="flex min-w-0 flex-col gap-7">
      <header><h1 className="font-display text-3xl font-bold">Progres dan pengaturan</h1><p className="mt-2 text-ink/70">Data tamu tersimpan di perangkat ini.</p></header>
      <section aria-labelledby="total-progres" className="rounded-[10px] border border-line bg-surface p-4"><h2 id="total-progres" className="font-display text-xl font-bold">Progres latihan</h2><div className="mt-3 grid grid-cols-3 gap-2 text-center"><div><strong className="block text-2xl">{answered}</strong><span className="text-xs text-ink/70">Dijawab</span></div><div><strong className="block text-2xl">{correct}</strong><span className="text-xs text-ink/70">Benar</span></div><div><strong className="block text-2xl">{percentage}%</strong><span className="text-xs text-ink/70">Persentase</span></div></div><p className="mt-3 text-sm text-ink/70">Angka ini hanya hasil latihan, bukan nilai resmi.</p></section>
      <section aria-labelledby="soal-salah"><div className="flex items-center gap-2"><RotateCcw aria-hidden className="text-action" /><h2 id="soal-salah" className="font-display text-xl font-bold">Soal salah dan ulangan</h2></div>{reviewQuestions.length === 0 ? <div className="mt-3 text-sm text-ink/70"><Lulu scene="kosong" /><p>Belum ada soal yang perlu diulang.</p></div> : <><ul className="mt-3 flex flex-col gap-2">{reviewQuestions.map((question) => { const review = state.reviews[question.id]; return <li key={question.id} className="rounded-[10px] border border-line bg-surface p-3"><p lang="ja" className="break-words"><Furigana text={question.prompt} enabled={state.settings.furigana} /></p>{review ? <p className="mt-2 text-sm text-ink/70">{formatReviewDue(review.dueDate)}. Jadwal berikutnya {review.stage + 1} dari 5.</p> : null}</li>; })}</ul><Button variant="secondary" className="mt-3" onClick={startReview}>Latih ulang soal salah</Button></>}</section>
      <section aria-labelledby="soal-tersimpan"><div className="flex items-center gap-2"><Bookmark aria-hidden className="text-action" /><h2 id="soal-tersimpan" className="font-display text-xl font-bold">Soal tersimpan</h2></div>{savedQuestions.length === 0 ? <p className="mt-3 text-sm text-ink/70">Belum ada soal tersimpan. Gunakan tombol Simpan saat latihan.</p> : <ul className="mt-3 flex flex-col gap-2">{savedQuestions.map((question) => <li key={question.id} className="rounded-[10px] border border-line bg-surface p-3"><p lang="ja"><Furigana text={question.prompt} enabled={state.settings.furigana} /></p><Button variant="ghost" className="mt-1 px-0" onClick={() => updateGuest((current) => ({ ...current, savedQuestions: current.savedQuestions.filter((id) => id !== question.id) }))}>Hapus dari simpanan</Button></li>)}</ul>}</section>
      <section aria-labelledby="target-harian"><h2 id="target-harian" className="font-display text-xl font-bold">Target harian</h2><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{([5, 10, 15, 20] as DailyTarget[]).map((target) => <button key={target} type="button" aria-pressed={state.onboarding.targetMinutes === target} onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, targetMinutes: target } }))} className={`min-h-11 rounded-[10px] border px-3 ${state.onboarding.targetMinutes === target ? "border-action bg-action text-action-contrast" : "border-line bg-surface"}`}>{target} menit</button>)}</div></section>
      <section aria-labelledby="tampilan" className="flex flex-col gap-4"><h2 id="tampilan" className="font-display text-xl font-bold">Tampilan</h2><label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={state.settings.furigana} onChange={(event) => updateGuest((current) => ({ ...current, settings: { ...current.settings, furigana: event.target.checked } }))} className="h-5 w-5 accent-[var(--c-action)]" />Tampilkan furigana</label><div><p className="mb-2 font-medium">Tema</p><div className="flex gap-2">{(["light", "dark"] as const).map((theme) => <Button key={theme} variant={state.settings.theme === theme ? "primary" : "secondary"} aria-pressed={state.settings.theme === theme} onClick={() => updateGuest((current) => ({ ...current, settings: { ...current.settings, theme } }))}>{theme === "light" ? "Terang" : "Gelap"}</Button>)}</div></div></section>
      <section className="border-t border-line pt-5"><p className="text-sm text-ink/70">{state.reports.length} laporan soal tersimpan lokal sampai database tersedia.</p>{confirmDelete ? <div className="mt-3 rounded-[10px] border border-wrong bg-surface p-4"><h2 className="font-display text-lg font-bold">Hapus semua data tamu?</h2><p className="mt-1 text-sm text-ink/70">Onboarding, progres, ulangan, simpanan, dan laporan akan dihapus.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={async () => { await resetGuest(); router.push("/"); }}><Trash2 aria-hidden size={18} />Ya, hapus data</Button><Button variant="secondary" onClick={() => setConfirmDelete(false)}>Batal</Button></div></div> : <Button variant="ghost" className="mt-3 px-0 text-wrong" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden size={18} />Hapus semua data</Button>}</section>
    </div>
  );
}
