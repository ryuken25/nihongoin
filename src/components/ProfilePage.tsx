"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { SaveStatus } from "@/components/SaveStatus";
import { HankoStamp } from "@/components/StampBook";
import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import type { DailyTarget } from "@/lib/guest";
import { createId } from "@/lib/id";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { formatReviewDue, toLocalDateKey } from "@/lib/review";
import { changeSavedQuestion } from "@/lib/progress";

export function ProfilePage() {
  const router = useRouter();
  const { state, updateGuest, resetGuest } = useGuest();
  const contentState = useExamContent();
  const { user, capabilities, loading, unreachable, refresh, syncStatus, logout, accountDeleted } = useAccount();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);
  const exam = state.onboarding.exam;
  const questions = contentState.content?.questions ?? [];
  const stories = contentState.content?.stories ?? [];
  const activities = Object.values(state.activity);
  const answered = activities.reduce((sum, day) => sum + day.answered, 0);
  const correct = activities.reduce((sum, day) => sum + day.correct, 0);
  const percentage = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const reviewQuestions = questions.filter((question) => state.reviews[question.id]);
  const savedQuestions = questions.filter((question) => state.savedQuestions.includes(question.id));
  const earnedStories = stories.filter((story) => state.stamps[story.lessonId]);

  function startReview() {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam,
      count: 20,
      questionIds: reviewQuestions.map((question) => question.id),
      seed,
      todayKey: toLocalDateKey(new Date()),
      reviews: state.reviews,
      lastAnsweredAt: state.lastAnsweredAt,
    });
    const session = makeActiveSession(selected, exam, false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  async function signOut(allDevices: boolean) {
    setAccountBusy(true);
    try {
      await logout(allDevices);
      setAccountMessage(allDevices ? "Kamu sudah keluar dari semua perangkat. Progres akun di perangkat ini dihapus; pengaturan tampilan tetap ada." : "Kamu sudah keluar. Progres akun di perangkat ini dihapus; pengaturan tampilan tetap ada.");
    } catch (error) {
      setAccountMessage(error instanceof TypeError ? "Keluar belum berhasil. Cek internetmu, lalu coba lagi." : error instanceof Error ? error.message : "Keluar belum berhasil");
    } finally {
      setAccountBusy(false);
    }
  }

  async function removeAccount() {
    setAccountBusy(true);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      if (!response.ok) throw new Error("Akun belum bisa dihapus");
      accountDeleted();
      setConfirmAccountDelete(false);
      setConfirmation("");
      setAccountMessage("Akun dan semua datanya sudah dihapus. Pengaturan tampilan tetap ada.");
    } catch (error) {
      setAccountMessage(error instanceof TypeError ? "Akun belum bisa dihapus. Cek internetmu, lalu coba lagi." : error instanceof Error ? error.message : "Akun belum bisa dihapus");
    } finally {
      setAccountBusy(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-9">
      <header><h1 className="font-display text-3xl font-extrabold">Progres dan pengaturan</h1><p className="mt-2 text-ink/70">{user ? "Progresmu ikut akun, jadi bisa dibuka di perangkat lain." : "Data tamu tersimpan di perangkat ini."}</p></header>
      <div className="grid min-w-0 gap-9 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-12">
      <div className="flex min-w-0 flex-col gap-9">
      <section aria-labelledby="total-progres" className="rounded-lg bg-soft p-4"><h2 id="total-progres" className="font-display text-xl font-bold">Progres latihan</h2><div className="mt-3 grid grid-cols-3 gap-2 "><div><strong className="block font-display text-3xl font-extrabold tabular-nums">{answered}</strong><span className="text-sm text-ink/70">Dijawab</span></div><div><strong className="block font-display text-3xl font-extrabold tabular-nums">{correct}</strong><span className="text-sm text-ink/70">Benar</span></div><div><strong className="block font-display text-3xl font-extrabold tabular-nums">{percentage}%</strong><span className="text-sm text-ink/70">Persentase</span></div></div><p className="mt-3 text-sm text-ink/70">Angka ini hanya hasil latihan, bukan nilai resmi.</p></section>
      <section aria-labelledby="stempel-aku" className="min-w-0">
        <h2 id="stempel-aku" className="font-display text-xl font-bold">Buku stempel</h2>
        {!contentState.content ? <ExamContentNotice state={contentState} className="mt-3" /> : earnedStories.length === 0 ? <div className="mt-3"><div aria-hidden className="flex flex-wrap gap-3">{contentState.content.stories.map((story, slot) => <span key={story.id} className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-line font-display font-bold text-ink/70">{String(slot + 1).padStart(2, "0")}</span>)}</div><p className="mt-3 text-sm text-ink/70">Belum ada stempel. Selesaikan latihan level untuk mendapatkannya.</p></div> : (
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {earnedStories.map((story) => {
              const earnedAt = state.stamps[story.lessonId]!.earnedAt;
              return (
                <li key={story.id} className="flex min-w-0 items-center gap-4 border-t border-line py-3">
                  <HankoStamp story={story} />
                  <div className="min-w-0">
                    <p className="break-words font-medium"><Furigana text={story.title} enabled={state.settings.furigana} /></p>
                    <p className="mt-1 text-sm text-ink/70">Didapat {new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(earnedAt))}.</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section aria-labelledby="soal-salah"><div className="flex items-center gap-2"><h2 id="soal-salah" className="font-display text-xl font-bold">Soal salah dan ulangan</h2></div>{!contentState.content ? <ExamContentNotice state={contentState} className="mt-3" /> : reviewQuestions.length === 0 ? <div className="mt-3 text-sm text-ink/70"><Lulu scene="kosong" /><p>Belum ada soal yang perlu diulang.</p></div> : <><ul className="mt-3 flex flex-col gap-2">{reviewQuestions.map((question) => { const review = state.reviews[question.id]; return <li key={question.id} className="rounded-lg border-2 border-line bg-surface p-3"><p lang="ja" className="break-words"><Furigana text={question.prompt} enabled={state.settings.furigana} /></p>{review ? <p className="mt-2 text-sm text-ink/70">{formatReviewDue(review.dueDate)}. Ulangan ke-{review.stage + 1} dari 5.</p> : null}</li>; })}</ul><Button variant="secondary" className="mt-3" onClick={startReview}>Latih ulang soal salah</Button></>}</section>
      <section aria-labelledby="soal-tersimpan"><div className="flex items-center gap-2"><h2 id="soal-tersimpan" className="font-display text-xl font-bold">Soal tersimpan</h2></div>{!contentState.content ? <ExamContentNotice state={contentState} className="mt-3" /> : savedQuestions.length === 0 ? <p className="mt-3 text-sm text-ink/70">Belum ada soal tersimpan. Gunakan tombol Simpan saat latihan.</p> : <ul className="mt-3 flex flex-col gap-2">{savedQuestions.map((question) => <li key={question.id} className="rounded-lg border-2 border-line bg-surface p-3"><p lang="ja"><Furigana text={question.prompt} enabled={state.settings.furigana} /></p><Button variant="ghost" className="-ml-4 mt-1" onClick={() => updateGuest((current) => changeSavedQuestion(current, question.id, true, new Date().toISOString(), createId()))}>Hapus dari simpanan</Button></li>)}</ul>}</section>
      </div>
      <div className="flex min-w-0 flex-col gap-9">
      <section aria-labelledby="target-harian"><h2 id="target-harian" className="font-display text-xl font-bold">Target harian</h2><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">{([5, 10, 15, 20] as DailyTarget[]).map((target) => <button key={target} type="button" aria-pressed={state.onboarding.targetMinutes === target} onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, targetMinutes: target } }))} className={`press-light min-h-13 rounded-lg border-2 px-3 font-bold ${state.onboarding.targetMinutes === target ? "border-action bg-action text-action-contrast" : "border-line bg-surface"}`}>{target} menit</button>)}</div></section>
      <section aria-labelledby="tampilan" className="flex flex-col"><h2 id="tampilan" className="font-display text-xl font-bold">Tampilan</h2><label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-b border-line py-1 font-medium">Tampilkan furigana<input type="checkbox" checked={state.settings.furigana} onChange={(event) => updateGuest((current) => ({ ...current, settings: { ...current.settings, furigana: event.target.checked } }))} className="sakelar" /></label><label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-b border-line py-1 font-medium">Tampilkan cerita Raka<input type="checkbox" checked={state.settings.story} onChange={(event) => updateGuest((current) => ({ ...current, settings: { ...current.settings, story: event.target.checked } }))} className="sakelar" /></label><label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-b border-line py-1 font-medium">Suara efek<input type="checkbox" checked={state.settings.sound} onChange={(event) => updateGuest((current) => ({ ...current, settings: { ...current.settings, sound: event.target.checked } }))} className="sakelar" /></label><label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-b border-line py-1 font-medium">Bacakan soal otomatis<input type="checkbox" checked={state.settings.autoRead} onChange={(event) => updateGuest((current) => ({ ...current, settings: { ...current.settings, autoRead: event.target.checked } }))} className="sakelar" /></label><div className="mt-4"><p className="mb-2 font-medium">Tema</p><div className="flex gap-2">{(["light", "dark"] as const).map((theme) => <Button key={theme} variant={state.settings.theme === theme ? "primary" : "secondary"} aria-pressed={state.settings.theme === theme} onClick={() => updateGuest((current) => ({ ...current, settings: { ...current.settings, theme } }))}>{theme === "light" ? "Terang" : "Gelap"}</Button>)}</div></div></section>
      <section aria-labelledby="akun" className="rounded-lg border-2 border-line bg-surface p-4"><h2 id="akun" className="font-display text-xl font-bold">Akun dan penyimpanan</h2>
        <div className="mt-2"><SaveStatus showSaved /></div>
        {loading ? <p className="mt-2 text-sm text-ink/70">Memeriksa akun…</p> : user ? <div className="mt-3 flex flex-col gap-3"><p className="break-words">Masuk sebagai <strong>{user.email ?? "akun Google"}</strong>.</p><p role="status" className="text-sm text-ink/70">{syncStatus === "syncing" ? "Menyimpan progres ke akun…" : syncStatus === "saved" ? "Progres tersimpan di akun." : syncStatus === "offline" ? "Sedang offline. Progres tetap tersimpan dan akan dikirim ke akun saat internet kembali." : syncStatus === "error" ? "Progres belum tersimpan di akun. Coba lagi nanti." : "Progres siap disimpan ke akun."}</p><a href="/api/account/export" download className="inline-flex min-h-11 items-center self-start text-action underline">Unduh datamu</a><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={accountBusy} onClick={() => void signOut(false)}>Keluar</Button><Button variant="ghost" disabled={accountBusy} onClick={() => void signOut(true)}>Keluar dari semua perangkat</Button></div><Button variant="ghost" className="-ml-4 self-start text-wrong" disabled={accountBusy} onClick={() => setConfirmAccountDelete(true)}><Trash2 aria-hidden size={18} />Hapus akun</Button></div> : <div className="mt-3"><p className="text-sm text-ink/70">Tanpa akun pun kamu bisa belajar. Login hanya untuk menyimpan dan menggabungkan progres antarperangkat.</p>{capabilities.email || capabilities.google ? <Button className="mt-3" onClick={() => router.push("/masuk")}>Simpan progres ke akun</Button> : unreachable ? <><p className="mt-3 text-sm">Status akun belum bisa dimuat. Cek internetmu. Progres tetap tersimpan di perangkat ini.</p><Button variant="secondary" className="mt-3" onClick={() => void refresh()}>Coba lagi</Button></> : <p className="mt-3 text-sm">Login belum tersedia.</p>}</div>}
        {accountMessage ? <p role="status" className="mt-3 text-sm">{accountMessage}</p> : null}
        {confirmAccountDelete && user ? <div role="alertdialog" aria-modal="true" aria-labelledby="hapus-akun" className="mt-4 rounded-lg border border-wrong p-4"><h3 id="hapus-akun" className="font-display text-lg font-bold">Hapus akun secara permanen?</h3><p className="mt-2 text-sm text-ink/70">Semua progres, riwayat simulasi, dan laporan di akun akan dihapus. Kamu juga akan keluar dari semua perangkat. Data simulasi di perangkat ini ikut dihapus. Ketik HAPUS AKUN untuk konfirmasi.</p><label className="mt-3 flex flex-col gap-2">Konfirmasi<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="min-h-11 rounded-lg border-2 border-line bg-paper px-3" /></label><div className="mt-3 flex flex-wrap gap-2"><Button disabled={accountBusy || confirmation !== "HAPUS AKUN"} onClick={() => void removeAccount()}>Ya, hapus akun</Button><Button variant="secondary" disabled={accountBusy} onClick={() => { setConfirmAccountDelete(false); setConfirmation(""); }}>Batal</Button></div></div> : null}
      </section>
      <section className="border-t border-line pt-5">{state.reports.length > 0 ? <p className="text-sm text-ink/70">Kamu sudah melaporkan {state.reports.length} soal. Terima kasih, laporannya kami baca.</p> : null}{confirmDelete ? <div className="mt-3 rounded-lg border border-wrong bg-surface p-4"><h2 className="font-display text-lg font-bold">Hapus semua data tamu di perangkat?</h2><p className="mt-1 text-sm text-ink/70">Pilihan awal, progres, ulangan, simpanan, riwayat simulasi, dan laporan di perangkat ini akan dihapus. Akunmu tidak dihapus lewat tombol ini.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={async () => { await resetGuest(); router.push("/"); }}><Trash2 aria-hidden size={18} />Ya, hapus data di perangkat</Button><Button variant="secondary" onClick={() => setConfirmDelete(false)}>Batal</Button></div></div> : <Button variant="ghost" className="-ml-4 mt-3 text-wrong" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden size={18} />Hapus data di perangkat</Button>}</section>
      </div>
      </div>
    </div>
  );
}
