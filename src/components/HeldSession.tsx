"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/Button";
import { ProgressBar } from "@/components/ProgressBar";
import type { ActiveSession } from "@/lib/guest";

/** Kereta yang berhenti di tengah jalur, menunggu sesi dilanjutkan. */
export function HeldSession({ session, title }: { session: ActiveSession; title: string }) {
  const router = useRouter();
  const total = Math.max(1, session.questionIds.length - (session.retryQueuedIds?.length ?? 0));
  const inRetry = session.currentIndex >= total;
  return (
    <section aria-labelledby="sesi-tertahan" className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:gap-8">
      <div className="min-w-0 flex-1">
        <h2 id="sesi-tertahan" className="font-display text-2xl font-extrabold">{title}</h2>
        <p className="mt-1 text-ink/75">{inRetry ? "Tinggal mengulang soal yang tadi salah." : `Kamu berhenti di soal ${session.currentIndex + 1} dari ${total}.`} Jawabanmu masih ada.</p>
        <ProgressBar className="mt-3" value={session.currentIndex} max={total} ariaLabel="Posisi sesi tersimpan" />
      </div>
      <Button size="lg" className="shrink-0" onClick={() => router.push("/latihan/sesi")}>Lanjutkan sesi</Button>
    </section>
  );
}
