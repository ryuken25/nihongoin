"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useGuest } from "@/components/GuestProvider";
import { Onboarding } from "@/components/Onboarding";
import { SaveStatus } from "@/components/SaveStatus";
import type { Question } from "@/content/schema";

export function RootGuest({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const { state, loading, storageError } = useGuest();
  const complete = state.onboarding.step === "complete";

  useEffect(() => {
    if (!loading && complete) {
      router.replace("/belajar");
    }
  }, [complete, loading, router]);

  if (loading || complete) {
    return <p className="mx-auto max-w-xl px-4 py-10 text-ink/70">{complete ? "Membuka beranda…" : "Memuat progres…"}</p>;
  }
  return (
    <>
      {storageError ? <p role="alert" className="border-b border-wrong px-4 py-2 text-sm text-wrong">Progres belum bisa disimpan. {storageError}</p> : null}
      <div className="mx-auto w-full max-w-xl px-4 pt-3"><SaveStatus /></div>
      <Onboarding questions={questions} />
    </>
  );
}
