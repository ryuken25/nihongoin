"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useGuest } from "@/components/GuestProvider";
import { Onboarding } from "@/components/Onboarding";
import { WelcomeScreen } from "@/components/WelcomeScreen";

export function RootGuest() {
  const router = useRouter();
  const { state, loading, storageError } = useGuest();
  const complete = state.onboarding.step === "complete";

  useEffect(() => {
    if (!loading && complete) {
      router.replace("/belajar");
    }
  }, [complete, loading, router]);

  if (loading || complete) {
    return <WelcomeScreen><p role="status" className="text-center text-ink/70">{complete ? "Membuka beranda…" : "Memuat progres…"}</p></WelcomeScreen>;
  }
  return (
    <>
      {storageError ? <p role="alert" className="border-b border-wrong px-4 py-2 text-sm text-wrong">Progres belum bisa disimpan di perangkat ini. Coba lagi.</p> : null}
      <Onboarding />
    </>
  );
}
