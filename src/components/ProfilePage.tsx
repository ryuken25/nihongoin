"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { TrainMark } from "@/components/LinePicker";
import { Lulu } from "@/components/Lulu";
import { RailChoice } from "@/components/RailChoice";
import { SaveStatus } from "@/components/SaveStatus";
import { HankoStamp } from "@/components/StampBook";
import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import { EXAM_INFO } from "@/config/exams";
import type { Question } from "@/content/schema";
import { cn } from "@/lib/cn";
import type { DailyTarget, GuestState } from "@/lib/guest";
import { createId } from "@/lib/id";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { formatReviewDue, toLocalDateKey } from "@/lib/review";
import { changeSavedQuestion } from "@/lib/progress";
import { finishedUnits, kanjiMapOf, forgetWriting, unitsOfMap } from "@/lib/writing-progress";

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
  const kanaUnits = unitsOfMap("kana");
  const kanjiMap = kanjiMapOf(exam, state.stamps);
  const kanjiUnits = unitsOfMap(kanjiMap);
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
      forgetWriting();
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
      forgetWriting();
      setConfirmAccountDelete(false);
      setConfirmation("");
      setAccountMessage("Akun dan semua datanya sudah dihapus. Pengaturan tampilan tetap ada.");
    } catch (error) {
      setAccountMessage(error instanceof TypeError ? "Akun belum bisa dihapus. Cek internetmu, lalu coba lagi." : error instanceof Error ? error.message : "Akun belum bisa dihapus");
    } finally {
      setAccountBusy(false);
    }
  }

  const setting = (patch: Partial<GuestState["settings"]>) => updateGuest((current) => ({ ...current, settings: { ...current.settings, ...patch } }));

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <header><h1 className="font-display text-3xl font-extrabold">Progres dan pengaturan</h1><p className="mt-2 text-ink/75">{user ? "Progresmu ikut akun, jadi bisa dibuka di perangkat lain." : "Data tamu tersimpan di perangkat ini."}</p></header>
      <div className="grid min-w-0 gap-11 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-14">
      <div className="flex min-w-0 flex-col gap-11">
        {/* Papan jadwal stasiun dengan angka balik. */}
        <section aria-labelledby="total-progres" className="rounded-md border-2 border-[#3a4a59] bg-[#16202c] px-4 pb-4 pt-4 text-white sm:px-6 sm:pb-5">
          <h2 id="total-progres" className="font-display text-xl font-extrabold">Progres latihan</h2>
          <dl className="mt-3 divide-y divide-white/20">
            <BoardRow name="Soal dijawab" value={String(answered)} />
            <BoardRow name="Benar" value={String(correct)} />
            <BoardRow name="Persentase" value={`${percentage}%`} />
          </dl>
          <p className="mt-3 text-sm text-white/80">Hasil latihan saja, bukan nilai resmi.</p>
        </section>

        <section aria-labelledby="stempel-aku" className="min-w-0">
          <h2 id="stempel-aku" className="font-display text-2xl font-extrabold">Buku stempel</h2>
          {!contentState.content ? <ExamContentNotice state={contentState} className="mt-3" /> : stories.length === 0 ? <p className="mt-2 text-ink/75">Jalur {EXAM_INFO[exam].name} belum punya level cerita, jadi belum ada stempelnya.</p> : <>
            {earnedStories.length === 0 ? <p className="mt-2 text-ink/75">Belum ada stempel. Selesaikan latihan level untuk mendapatkannya.</p> : null}
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 min-[22.5rem]:grid-cols-3 sm:grid-cols-5">
              {stories.map((story, slot) => {
                const stamp = state.stamps[story.lessonId];
                return (
                  <li key={story.id} className="flex min-w-0 flex-col items-center text-center">
                    {stamp ? <>
                      <HankoStamp story={story} className={cn("h-24 w-24", slot % 2 ? "rotate-6" : "-rotate-6")} />
                      <p className="mt-2 w-full break-words text-sm font-medium leading-snug"><Furigana text={story.title} enabled={state.settings.furigana} /></p>
                      <p className="mt-1 text-sm text-ink/75">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(stamp.earnedAt))}</p>
                    </> : <span role="img" aria-label={`Stasiun ${slot + 1} belum distempel`} className="m-1 flex h-22 w-22 items-center justify-center rounded-full border-2 border-dashed border-ink/35 font-display text-lg font-bold text-ink/70">{String(slot + 1).padStart(2, "0")}</span>}
                  </li>
                );
              })}
            </ul>
          </>}
          <p className="mt-5 text-ink/75">Latihan menulis sudah dicap di {finishedUnits(state.stamps, kanaUnits)} dari {kanaUnits.length} stasiun kana dan {finishedUnits(state.stamps, kanjiUnits)} dari {kanjiUnits.length} stasiun kanji {kanjiMap.toUpperCase()}.</p>
          <Link href="/menulis" prefetch={false} className="inline-flex min-h-11 items-center font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">Buka peta menulis</Link>
        </section>

        <section aria-labelledby="soal-salah">
          <h2 id="soal-salah" className="font-display text-2xl font-extrabold">Soal salah dan ulangan</h2>
          {!contentState.content ? <ExamContentNotice quiet state={contentState} className="mt-3" /> : reviewQuestions.length === 0 ? <div className="mt-2 flex items-center gap-4"><Lulu scene="kosong" lazy className="h-28 w-28 shrink-0" /><p className="text-ink/75">Belum ada soal yang perlu diulang.</p></div> : <>
            <p className="mt-1 text-ink/75">Kalau benar, jarak ulangannya makin jauh. Kalau salah, mulai lagi dari awal.</p>
            <Button className="mt-4" size="lg" onClick={startReview}>Latih ulang soal salah</Button>
            <QuestionRows questions={reviewQuestions} furigana={state.settings.furigana} render={(question) => {
              const review = state.reviews[question.id]!;
              return <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink/75"><ReviewStops stage={review.stage} /><span>{formatReviewDue(review.dueDate)}. Ulangan ke-{review.stage + 1} dari 5.</span></p>;
            }} />
          </>}
        </section>

        <section aria-labelledby="soal-tersimpan">
          <h2 id="soal-tersimpan" className="font-display text-2xl font-extrabold">Soal tersimpan</h2>
          {!contentState.content ? <ExamContentNotice quiet state={contentState} className="mt-3" /> : savedQuestions.length === 0 ? <p className="mt-2 text-ink/75">Belum ada soal tersimpan. Tekan Simpan saat latihan, soalnya masuk ke sini.</p> : <QuestionRows questions={savedQuestions} furigana={state.settings.furigana} aside={(question) => (
            <button type="button" className="-my-2 min-h-11 shrink-0 px-2 font-medium text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-action" onClick={() => updateGuest((current) => changeSavedQuestion(current, question.id, true, new Date().toISOString(), createId()))}>Hapus<span className="sr-only"> dari simpanan</span></button>
          )} />}
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-11">
        <section aria-labelledby="target-harian">
          <h2 id="target-harian" className="font-display text-2xl font-extrabold">Target harian</h2>
          <RailChoice className="mt-3" values={[5, 10, 15, 20]} value={state.onboarding.targetMinutes} unit="menit" onChange={(target) => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, targetMinutes: target as DailyTarget } }))} />
        </section>

        <section aria-labelledby="tampilan">
          <h2 id="tampilan" className="font-display text-2xl font-extrabold">Tampilan</h2>
          <div className="mt-1 divide-y divide-line">
            <SwitchRow checked={state.settings.furigana} onChange={(furigana) => setting({ furigana })}>Tampilkan furigana</SwitchRow>
            <SwitchRow checked={state.settings.story} onChange={(story) => setting({ story })}>Tampilkan cerita Raka</SwitchRow>
            <SwitchRow checked={state.settings.sound} onChange={(sound) => setting({ sound })}>Suara efek</SwitchRow>
            <SwitchRow checked={state.settings.autoRead} onChange={(autoRead) => setting({ autoRead })}>Bacakan soal otomatis</SwitchRow>
            <div className="pt-4">
              <p id="tema" className="font-medium">Tema</p>
              <div role="group" aria-labelledby="tema" className="mt-2 grid grid-cols-2 gap-3">
                {(["light", "dark"] as const).map((theme) => <ThemeTile key={theme} theme={theme} line={exam} chosen={state.settings.theme === theme} onChoose={() => setting({ theme })} />)}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="akun">
          <h2 id="akun" className="font-display text-2xl font-extrabold">Akun dan penyimpanan</h2>
          {loading ? <p role="status" className="mt-2 text-ink/75">Memeriksa akun…</p> : user ? <>
            {/* Kartu langganan kereta atas nama pemilik akun. */}
            <div className="mt-3 overflow-hidden rounded-lg border-2 border-action bg-surface">
              <div aria-hidden className="flex items-center justify-between bg-action px-4 py-2 text-action-contrast [--c-surface:var(--c-action)]"><TrainMark className="h-6 w-9" /><span lang="ja" className="font-display text-sm font-extrabold tracking-[0.2em]">定期券</span></div>
              <div className="p-4">
                <p className="break-words">Masuk sebagai <strong>{user.email ?? "akun Google"}</strong>.</p>
                <p role="status" className="mt-1 text-sm text-ink/75">{syncStatus === "syncing" ? "Menyimpan progres ke akun…" : syncStatus === "saved" ? "Progres tersimpan di akun." : syncStatus === "offline" ? "Sedang offline. Progres tetap tersimpan dan akan dikirim ke akun saat internet kembali." : syncStatus === "error" ? "Progres belum tersimpan di akun. Coba lagi nanti." : "Progres siap disimpan ke akun."}</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col divide-y divide-line">
              <a href="/api/account/export" download className={rowLink}>Unduh datamu</a>
              <button type="button" className={rowLink} disabled={accountBusy} onClick={() => void signOut(false)}>Keluar</button>
              <button type="button" className={rowLink} disabled={accountBusy} onClick={() => void signOut(true)}>Keluar dari semua perangkat</button>
              <button type="button" className={cn(rowLink, "text-wrong")} disabled={accountBusy} onClick={() => { setAccountMessage(null); setConfirmAccountDelete(true); }}>Hapus akun</button>
            </div>
          </> : <>
            <SaveStatus showSaved />
            <p className="mt-2 text-ink/75">Tanpa akun pun kamu bisa belajar. Akun berguna kalau progresmu mau dibuka di perangkat lain.</p>
            {capabilities.email || capabilities.google ? <Button className="mt-3" onClick={() => router.push("/masuk")}>Simpan progres ke akun</Button> : unreachable ? <><p className="mt-3">Status akun belum bisa dimuat. Cek internetmu. Progres tetap tersimpan di perangkat ini.</p><Button variant="secondary" className="mt-3" onClick={() => void refresh()}>Coba lagi</Button></> : <p className="mt-3 font-medium">Login belum tersedia.</p>}
          </>}
          {accountMessage && !confirmAccountDelete ? <p role="status" className="mt-3 text-sm">{accountMessage}</p> : null}
          <div className={cn("flex flex-col", user ? "border-t border-line" : "mt-4 border-t border-line")}>
            <button type="button" className={cn(rowLink, "text-wrong")} onClick={() => setConfirmDelete(true)}>Hapus data di perangkat</button>
          </div>
          {state.reports.length > 0 ? <p className="mt-3 text-sm text-ink/75">Kamu sudah melaporkan {state.reports.length} soal. Terima kasih, laporannya kami baca.</p> : null}
        </section>
      </div>
      </div>

      {confirmAccountDelete && user ? (
        <DangerDialog id="hapus-akun" title="Hapus akun secara permanen?" locked={accountBusy} onCancel={() => { setConfirmAccountDelete(false); setConfirmation(""); }} action={<Button disabled={accountBusy || confirmation !== "HAPUS AKUN"} onClick={() => void removeAccount()}>Ya, hapus akun</Button>}>
          <p>Semua progres, riwayat simulasi, dan laporan di akun akan dihapus. Kamu juga akan keluar dari semua perangkat. Data simulasi di perangkat ini ikut dihapus.</p>
          <p className="mt-3">Ketik <strong>HAPUS AKUN</strong> untuk lanjut.</p>
          <label className="mt-3 flex flex-col gap-1 text-sm font-medium">Konfirmasi<input value={confirmation} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(event) => setConfirmation(event.target.value)} className="min-h-12 w-full rounded-none border-0 border-b-[6px] border-wrong bg-soft px-3 font-display text-lg font-bold tracking-wide" /></label>
          {accountMessage ? <p role="alert" className="mt-3 text-wrong">{accountMessage}</p> : null}
        </DangerDialog>
      ) : null}
      {confirmDelete ? (
        <DangerDialog id="hapus-data" title="Hapus semua data tamu di perangkat?" onCancel={() => setConfirmDelete(false)} action={<Button onClick={async () => { await resetGuest(); forgetWriting(); router.push("/"); }}>Ya, hapus data di perangkat</Button>}>
          <p>Pilihan awal, progres, ulangan, simpanan, riwayat simulasi, dan laporan di perangkat ini akan dihapus. Akunmu tidak dihapus lewat tombol ini.</p>
        </DangerDialog>
      ) : null}
    </div>
  );
}

const rowLink = "flex min-h-13 w-full items-center text-left font-medium text-action underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50";

/** Satu baris papan jadwal. Tiap angka ada di keping balik sendiri. */
function BoardRow({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 py-2">
      <dt className="min-w-0 font-medium">{name}</dt>
      <dd className="flex shrink-0 gap-0.5">
        <span className="sr-only">{value}</span>
        {[...value.padStart(4, " ")].map((digit, index) => <span key={index} aria-hidden className="flap flex h-10 w-7 items-center justify-center rounded-sm font-display text-2xl font-extrabold leading-none sm:h-11 sm:w-8">{digit.trim()}</span>)}
      </dd>
    </div>
  );
}

/** Lima pemberhentian ulangan. Yang terisi sudah lewat, yang berwarna di tepi giliran berikutnya. */
function ReviewStops({ stage }: { stage: number }) {
  return (
    <span aria-hidden className="relative flex items-center gap-2">
      <span className="absolute inset-x-1 h-1 bg-line" />
      {Array.from({ length: 5 }, (_, index) => <span key={index} className={cn("relative h-3.5 w-3.5 rounded-full border-[3px]", index < stage ? "border-action bg-action" : index === stage ? "border-action bg-paper" : "border-line bg-paper")} />)}
    </span>
  );
}

const FIRST_ROWS = 5;

/** Daftar soal tanpa kotak. Kalau panjang, sisanya dibuka sendiri. */
function QuestionRows({ questions, furigana, render, aside }: { questions: Question[]; furigana: boolean; render?: (question: Question) => ReactNode; aside?: (question: Question) => ReactNode }) {
  const [all, setAll] = useState(false);
  const long = questions.length > FIRST_ROWS + 2;
  const shown = all || !long ? questions : questions.slice(0, FIRST_ROWS);
  return (
    <>
      <ul className="mt-3 divide-y divide-line">
        {shown.map((question) => (
          <li key={question.id} className="flex items-start justify-between gap-3 py-3.5">
            <div className="min-w-0 flex-1">
              <p lang="ja" className="break-words text-lg leading-relaxed"><Furigana text={question.prompt} enabled={furigana} /></p>
              {render?.(question)}
            </div>
            {aside?.(question)}
          </li>
        ))}
      </ul>
      {long ? <button type="button" aria-expanded={all} className={cn(rowLink, "border-t border-line")} onClick={() => setAll(!all)}>{all ? "Tampilkan lebih sedikit" : `Tampilkan semua ${questions.length} soal`}</button> : null}
    </>
  );
}

function SwitchRow({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return <label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 py-1 font-medium">{children}<input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="sakelar" /></label>;
}

/** Peron kecil, siang atau malam. Keretanya berhenti di tema yang sedang dipakai. */
function ThemeTile({ theme, line, chosen, onChoose }: { theme: "light" | "dark"; line: string; chosen: boolean; onChoose: () => void }) {
  return (
    <button type="button" aria-pressed={chosen} onClick={onChoose} className={cn("overflow-hidden rounded-md border-4 bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action", chosen ? "border-action" : "border-line hover:border-action")}>
      <svg aria-hidden data-theme={theme} data-line={line} viewBox="0 0 160 84" className="warna-terang block w-full">
        <path d="M0 0h160v84H0z" fill="var(--sky)" />
        <path d="M0 34h160v30H0z" fill="var(--sky-low)" />
        {theme === "light" ? <circle cx="132" cy="17" r="8" fill="#ffffff" /> : <path d="M136 9a9 9 0 1 0 5 15 11 11 0 0 1-5-15Z" fill="var(--town-window)" />}
        <path d="M34 58 62 22q4-4 8 0l28 36Z" fill="var(--town)" />
        <path d="M0 58q24-14 52-8 28-12 58-2 26-10 50 0v16H0Z" fill="var(--hill)" />
        <path d="M8 34h16v26H8zM132 38h20v22h-20z" fill="var(--town)" />
        <path d="M11 38h4v4h-4zM17 38h4v4h-4zM11 46h4v4h-4zM136 42h4v4h-4zM144 42h4v4h-4z" fill="var(--town-window)" />
        {chosen ? <g>
          <path d="M0 40h112q8 0 13 8l7 13q2 5-4 5H0Z" fill="var(--train)" />
          <path d="M0 58h130l3 5H0Z" fill="var(--c-action)" />
          <path d="M8 44h20v9H8zM34 44h20v9H34zM60 44h20v9H60zM86 44h14v9H86zM106 44h6q4 0 7 5l2 4h-15z" fill="var(--train-window)" />
        </g> : null}
        <path d="M0 66h160v18H0z" fill="var(--platform)" />
        <path d="M0 70h160v4H0z" fill="#f0b400" />
      </svg>
      <span className={cn("flex min-h-11 items-center justify-center font-display font-extrabold", chosen ? "bg-action text-action-contrast" : "text-ink")}>{theme === "light" ? "Terang" : "Gelap"}</span>
    </button>
  );
}

/** Pertanyaan sebelum menghapus. Garis kuning di atasnya sama dengan garis batas aman di peron. */
function DangerDialog({ id, title, children, action, locked = false, onCancel }: { id: string; title: string; children: ReactNode; action: ReactNode; locked?: boolean; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Dicatat sebelum dialog terpasang, karena sesudahnya fokus sudah pindah ke tombol Batal.
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    dialog.showModal();
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [opener]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onCancel();
      }}
      className="line-picker m-0 mx-auto mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-surface p-0 text-ink sm:my-auto sm:max-w-md sm:rounded-md sm:border-2 sm:border-[#16202c]"
    >
      <span aria-hidden className="garis-aman block h-4" />
      <div className="px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 sm:px-6">
        <h2 id={id} className="font-display text-2xl font-extrabold leading-tight">{title}</h2>
        <div className="mt-3">{children}</div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse sm:justify-start [&>button]:min-h-13">
          <Button variant="secondary" autoFocus disabled={locked} onClick={onCancel}>Batal</Button>
          <span className="contents [--c-action:var(--c-wrong)]">{action}</span>
        </div>
      </div>
    </dialog>
  );
}
