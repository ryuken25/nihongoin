"use client";

import { BookOpen, ClipboardList, Dumbbell, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/Button";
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

  return (
    <div className="flex min-h-dvh min-w-0 flex-col">
      <header className="border-b-[6px] border-action bg-surface">
        <div className="mx-auto flex min-h-14 w-full max-w-3xl items-center justify-between gap-3 px-4 py-2">
          <label className="flex items-center gap-2 text-sm text-ink/70">
            <span className="sr-only sm:not-sr-only">Ujian</span>
            <select aria-label="Pilih ujian" value={state.onboarding.exam} onChange={(event) => {
              const exam = event.target.value as ExamId;
              updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam } }));
            }} className="min-h-11 max-w-36 rounded-lg border-2 border-action bg-surface px-3 font-display text-base font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              {EXAM_IDS.map((exam) => <option key={exam} value={exam}>{EXAM_INFO[exam].name}</option>)}
            </select>
          </label>
          <Link href="/belajar" className="inline-flex min-h-11 items-center font-display text-xl font-extrabold text-ink">{brand.name}</Link>
        </div>
      </header>
      <div className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-6 pb-8">
        {storageError ? <p role="alert" className="mb-4 border-b border-wrong pb-2 text-sm text-wrong">Penyimpanan gagal. Progres terbaru mungkin belum tersimpan.</p> : null}
        {accountPromptOpen && !user ? <aside aria-label="Simpan progres ke akun" className="mb-5 rounded-lg border border-line bg-surface p-4"><h2 className="font-display text-lg font-bold">Simpan progres di akun?</h2><p className="mt-1 text-sm text-ink/70">Kamu sudah menyelesaikan 3 sesi. Akun membantu memindahkan progres ke perangkat lain.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => router.push("/masuk")}>Simpan progres ke akun</Button><Button variant="ghost" onClick={() => setAccountPromptOpen(false)}>Nanti saja</Button></div></aside> : null}
        {children}
      </div>
      <nav aria-label="Navigasi utama" className="sticky bottom-0 z-20 border-t border-line bg-surface">
        <div className="mx-auto grid w-full max-w-3xl grid-cols-4">
          {tabs.map((tab) => {
            const active = pathname === tab.href || (tab.href === "/belajar" && pathname.startsWith("/belajar/"));
            const Icon = tab.icon;
            return (
              <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action", active ? "font-bold text-action" : "text-ink/70")}>
                <span aria-hidden className={cn("flex h-8 w-14 items-center justify-center rounded-full", active && "bg-action text-action-contrast")}><Icon size={21} /></span><span className="break-words">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
