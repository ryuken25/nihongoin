"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/Button";
import { HomeButton, guardLinkClick } from "@/components/HomeButton";
import { LinePicker, type LineStop } from "@/components/LinePicker";
import { SiteFooter } from "@/components/SiteFooter";
import { StationNumber } from "@/components/StationSign";
import { TrainLoading } from "@/components/TrainLoading";
import { brand } from "@/config/brand";
import { EXAM_HINTS } from "@/config/exam-hints";
import { EXAM_IDS, EXAM_INFO, type ExamId } from "@/config/exams";
import { cn } from "@/lib/cn";
import { writingUnit } from "@/lib/goresan";
import { isOnboardingComplete } from "@/lib/guest";
import { writingMapOfPath } from "@/lib/writing-progress";

const tabs = [
  { href: "/belajar", label: "Belajar", kanji: "学" },
  { href: "/latihan", label: "Latihan", kanji: "練" },
  { href: "/ujian", label: "Ujian", kanji: "試" },
  { href: "/aku", label: "Aku", kanji: "私" },
] as const;

const KANA_STOP = { id: "kana", badge: "あ", name: "Hiragana dan katakana" } as const;

const examStops: LineStop[] = [
  ...EXAM_IDS.map((id) => ({
    id,
    badge: EXAM_INFO[id].shortName,
    name: EXAM_INFO[id].name,
    note: EXAM_HINTS[id],
    line: id,
    newLine: EXAM_INFO[id].family === "jft",
  })),
  // Bukan ujian. Memilihnya membuka peta menulis dan ujian yang dipilih tetap sama.
  { ...KANA_STOP, note: "Belum bisa baca huruf Jepang? Mulai dari sini", line: KANA_STOP.id, newLine: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, loading, storageError, updateGuest } = useGuest();
  const { user, capabilities, loading: accountLoading } = useAccount();
  const [accountPromptOpen, setAccountPromptOpen] = useState(false);
  const complete = isOnboardingComplete(state);
  const productionExamNotice = process.env.NODE_ENV === "production" && pathname.startsWith("/ujian");

  useEffect(() => {
    if (!loading && !complete && !productionExamNotice) {
      router.replace("/");
    }
  }, [complete, loading, productionExamNotice, router]);

  const arrivedToWrite = !loading && complete && state.onboarding.step !== "complete" && pathname.startsWith("/menulis");
  useEffect(() => {
    if (arrivedToWrite) updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, step: "complete" } }));
  }, [arrivedToWrite, updateGuest]);

  const accountPromptEligible = !accountLoading && !user && !state.accountPromptSeen && state.completedSessions.length >= 3 && (capabilities.email || capabilities.google);
  useEffect(() => {
    if (!accountPromptEligible) return;
    const timer = window.setTimeout(() => {
      setAccountPromptOpen(true);
      updateGuest((current) => current.accountPromptSeen ? current : { ...current, accountPromptSeen: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [accountPromptEligible, updateGuest]);

  if ((loading || !complete) && !productionExamNotice) {
    return <TrainLoading label="Memuat progres" />;
  }

  const exam = state.onboarding.exam;
  const examLocked = pathname === "/ujian/simulasi";
  const writing = writingMapOfPath(pathname, exam, state.stamps);
  const inWritingSession = writing !== null && writingUnit(pathname.split("/")[2] ?? "") !== undefined;
  const stop = writing === "kana" ? KANA_STOP : { id: writing ?? exam, badge: EXAM_INFO[writing ?? exam].shortName, name: EXAM_INFO[writing ?? exam].name };

  function chooseStop(next: string) {
    if (next === KANA_STOP.id) {
      router.push("/menulis/kana");
      return;
    }
    updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam: next as ExamId } }));
    // Di bagian menulis yang tampil bukan isi ujian, jadi pindah ujian membawa ke halaman belajarnya.
    if (writing) router.push("/belajar");
  }

  return (
    <div data-line={writing ?? undefined} className="flex min-h-dvh min-w-0 flex-col lg:flex-row">
      {/* Di HP pembungkus ini hilang, jadi kepala ada di atas dan menu ada di bawah. Di layar lebar keduanya jadi menu samping. */}
      <div className="contents lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r-2 lg:border-line lg:bg-surface xl:w-64">
        {/* Kepala halaman adalah potongan peta jalur: papan nama di kiri, ujianmu jadi stasiun di kanan, relnya lewat di belakang. */}
        <header className="bg-surface">
          <div className="relative mx-auto w-full max-w-3xl lg:max-w-none">
            <span aria-hidden className="absolute left-4 right-0 top-1/2 h-2.5 -translate-y-1/2 bg-action sm:right-4 lg:hidden" />
            <div className="relative flex min-h-16 items-center justify-between gap-3 px-4 py-2 pendek:min-h-14 pendek:py-1 lg:flex-col lg:items-stretch lg:gap-5 lg:px-5 lg:pt-6">
              <div className="flex min-w-0 items-center gap-1 bg-surface pr-3 lg:flex-col-reverse lg:items-start lg:gap-2 lg:pr-0">
                {pathname !== "/belajar" ? <HomeButton className="-ml-1 lg:hidden" /> : null}
                <Link href="/belajar" onClick={(event) => guardLinkClick(event, "/belajar")} className="flex min-h-11 min-w-0 flex-col justify-center text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action lg:w-full lg:overflow-hidden lg:rounded-md lg:border-2 lg:border-[#16202c] lg:bg-white lg:pt-3 lg:text-center lg:text-[#16202c]">
                  <span className="font-display text-xl font-black leading-none lg:text-2xl">{brand.name}</span>
                  <span lang="ja" aria-hidden className="mt-1 text-[0.6875rem] font-bold leading-none tracking-[0.18em] lg:text-xs">にほんごいん</span>
                  <span aria-hidden className="relative mt-3 hidden h-3 bg-action lg:block"><span className="absolute left-1/2 h-3 w-3 -translate-x-1/2 bg-[#f0b400]" /></span>
                </Link>
              </div>
              <LinePicker
                label="Pilih ujian"
                title="Pindah jalur ujian"
                stops={examStops}
                value={stop.id}
                disabled={examLocked}
                onChange={chooseStop}
                className="group flex min-h-12 shrink-0 items-center rounded-full bg-action pr-4 text-action-contrast disabled:pr-0 lg:w-full lg:disabled:w-auto lg:disabled:self-start"
              >
                <StationNumber line={stop.badge} />
                <span className="sr-only">{stop.name}. </span>
                {examLocked ? null : <span className="ml-2.5 font-display text-base font-extrabold">Ganti<span className="hidden lg:inline"> ujian</span></span>}
              </LinePicker>
            </div>
          </div>
        </header>
        <nav aria-label="Navigasi utama" className={cn("main-nav sticky bottom-0 z-20 order-last border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:order-none lg:mt-6 lg:border-t-0 lg:px-4 lg:pb-6", inWritingSession && "pendek:max-lg:hidden")}>
          <div className="relative mx-auto grid w-full max-w-3xl grid-cols-4 lg:grid-cols-1 lg:gap-2">
            <span aria-hidden className="pointer-events-none absolute z-10 left-[12.5%] right-[12.5%] top-[1.375rem] h-1.5 bg-action pendek:max-lg:hidden lg:bottom-8 lg:left-[1.875rem] lg:right-auto lg:top-8 lg:h-auto lg:w-2" />
            {tabs.map((tab) => {
              const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`) || (writing !== null && tab.href === "/belajar");
              return (
                <Link key={tab.href} href={tab.href} onClick={(event) => guardLinkClick(event, tab.href)} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-16 min-w-0 flex-col items-center justify-start gap-1 px-1 pb-2 pt-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action pendek:max-lg:min-h-11 pendek:max-lg:flex-row pendek:max-lg:justify-center pendek:max-lg:gap-2 pendek:max-lg:py-1 pendek:max-lg:text-sm lg:flex-row lg:gap-4 lg:rounded-lg lg:px-3 lg:py-2 lg:text-lg lg:hover:bg-soft", active ? "font-bold text-action lg:bg-soft" : "text-ink/75 lg:text-ink")}>
                  <span aria-hidden lang="ja" className={cn("relative z-20 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-4 border-action font-display text-base font-extrabold leading-none lg:h-11 lg:w-11 lg:text-lg", active ? "bg-action text-action-contrast" : "bg-surface text-ink")}>{tab.kanji}</span>
                  <span className="break-words">{tab.label}</span>
                </Link>
              );
            })}
          </div>
          {pathname !== "/belajar" ? <div className="ml-2 mt-6 hidden lg:block"><HomeButton showLabel /></div> : null}
        </nav>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className={cn("mx-auto w-full min-w-0 max-w-3xl flex-1 px-4 py-6 pb-8 lg:max-w-[72rem] lg:px-10 lg:py-8", inWritingSession && "pt-3 pendek:max-lg:py-2")}>
          {storageError ? <p role="alert" className="mb-4 border-b border-wrong pb-2 text-sm text-wrong">Penyimpanan gagal. Progres terbaru mungkin belum tersimpan.</p> : null}
          {accountPromptOpen && !user ? <aside aria-label="Simpan progres ke akun" className="mb-5 rounded-lg border-2 border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Simpan progres di akun?</h2><p className="mt-1 text-sm text-ink/70">Kamu sudah menyelesaikan 3 sesi. Akun membantu memindahkan progres ke perangkat lain.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => router.push("/masuk")}>Simpan progres ke akun</Button><Button variant="ghost" onClick={() => setAccountPromptOpen(false)}>Nanti saja</Button></div></aside> : null}
          {children}
        </div>
        <SiteFooter />
      </div>
    </div>
  );
}
