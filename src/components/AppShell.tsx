"use client";

import { BookOpen, ClipboardList, Dumbbell, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/Button";
import { HomeButton, guardLinkClick } from "@/components/HomeButton";
import { SiteFooter } from "@/components/SiteFooter";
import { brand } from "@/config/brand";
import { EXAM_IDS, EXAM_INFO, type ExamId } from "@/config/exams";
import { cn } from "@/lib/cn";
import { isOnboardingComplete } from "@/lib/guest";

const tabs = [
  { href: "/belajar", label: "Belajar", icon: BookOpen },
  { href: "/latihan", label: "Latihan", icon: Dumbbell },
  { href: "/ujian", label: "Ujian", icon: ClipboardList },
  { href: "/aku", label: "Aku", icon: UserRound },
] as const;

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
    return <p className="mx-auto max-w-xl px-4 py-10 text-ink/70">Memuat progres…</p>;
  }

  const exam = state.onboarding.exam;

  return (
    <div className="flex min-h-dvh min-w-0 flex-col lg:flex-row">
      {/* Di HP pembungkus ini hilang, jadi kepala ada di atas dan menu ada di bawah. Di layar lebar keduanya jadi menu samping. */}
      <div className="contents lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r-2 lg:border-line lg:bg-surface xl:w-64">
        <header className="border-b-[6px] border-action bg-surface lg:border-b-0">
          <div className="mx-auto flex min-h-14 w-full max-w-3xl items-center justify-between gap-3 px-4 py-2 lg:flex-col-reverse lg:relative lg:items-stretch lg:gap-5 lg:px-6 lg:pb-2 lg:pt-7">
            <div className="flex min-w-0 items-center gap-2 lg:flex-col lg:items-stretch">
            {pathname !== "/belajar" ? <HomeButton className="lg:absolute lg:right-5 lg:top-7" /> : null}
            <label className="flex items-center gap-2 text-sm text-ink/70 lg:flex-col lg:items-stretch">
              <span className="sr-only sm:not-sr-only">Ujian</span>
              <select aria-label="Pilih ujian" value={exam} disabled={pathname === "/ujian/simulasi"} onChange={(event) => {
                const next = event.target.value as ExamId;
                updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam: next } }));
              }} className="min-h-11 max-w-36 rounded-lg border-2 border-action bg-surface px-3 font-display text-base font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-100 lg:min-h-13 lg:max-w-none lg:text-lg">
                {EXAM_IDS.map((id) => <option key={id} value={id}>{EXAM_INFO[id].name}</option>)}
              </select>
            </label>
            </div>
            <Link href="/belajar" onClick={(event) => guardLinkClick(event, "/belajar")} className="inline-flex min-h-11 items-center lg:self-start font-display text-xl font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action lg:text-2xl">{brand.name}</Link>
          </div>
        </header>
        <nav aria-label="Navigasi utama" className="main-nav sticky bottom-0 z-20 order-last border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:order-none lg:mt-6 lg:border-t-0 lg:px-4 lg:pb-6">
          <div className="relative mx-auto grid w-full max-w-3xl grid-cols-4 lg:grid-cols-1 lg:gap-2">
            <span aria-hidden className="absolute bottom-8 left-[1.875rem] top-8 hidden w-2 bg-action lg:block" />
            {tabs.map((tab) => {
              const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              const Icon = tab.icon;
              return (
                <Link key={tab.href} href={tab.href} onClick={(event) => guardLinkClick(event, tab.href)} aria-current={active ? "page" : undefined} className={cn("flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs pendek:max-lg:min-h-11 pendek:max-lg:flex-row pendek:max-lg:gap-2 pendek:max-lg:py-1 pendek:max-lg:text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action lg:flex-row lg:justify-start lg:gap-4 lg:rounded-lg lg:px-3 lg:text-lg lg:hover:bg-soft", active ? "font-bold text-action lg:bg-soft" : "text-ink/70 lg:text-ink")}>
                  <span aria-hidden className={cn("relative flex h-8 w-14 pendek:max-lg:w-10 items-center justify-center rounded-full lg:h-11 lg:w-11 lg:border-4 lg:border-action", active ? "bg-action text-action-contrast" : "lg:bg-surface lg:text-action")}><Icon size={21} /></span><span className="break-words">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto w-full min-w-0 max-w-3xl flex-1 px-4 py-6 pb-8 lg:max-w-[72rem] lg:px-10 lg:py-8">
          {storageError ? <p role="alert" className="mb-4 border-b border-wrong pb-2 text-sm text-wrong">Penyimpanan gagal. Progres terbaru mungkin belum tersimpan.</p> : null}
          {accountPromptOpen && !user ? <aside aria-label="Simpan progres ke akun" className="mb-5 rounded-lg border-2 border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Simpan progres di akun?</h2><p className="mt-1 text-sm text-ink/70">Kamu sudah menyelesaikan 3 sesi. Akun membantu memindahkan progres ke perangkat lain.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => router.push("/masuk")}>Simpan progres ke akun</Button><Button variant="ghost" onClick={() => setAccountPromptOpen(false)}>Nanti saja</Button></div></aside> : null}
          {children}
        </div>
        <SiteFooter />
      </div>
    </div>
  );
}
