"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAccount } from "@/components/AccountProvider";
import { useGuest } from "@/components/GuestProvider";
import { Onboarding } from "@/components/Onboarding";
import { WelcomeActions } from "@/components/WelcomeActions";
import { WelcomeScreen } from "@/components/WelcomeScreen";

export function RootGuest() {
  const router = useRouter();
  const { state, loading, storageError, updateGuest } = useGuest();
  const { user } = useAccount();
  const complete = state.onboarding.step === "complete";

  useEffect(() => {
    if (!loading && complete) {
      router.replace("/belajar");
    }
  }, [complete, loading, router]);

  // Yang sudah masuk tidak perlu layar sambutan lagi.
  const skipWelcome = !loading && user !== null && state.onboarding.step === "welcome";
  useEffect(() => {
    if (skipWelcome) updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, step: "exam" } }));
  }, [skipWelcome, updateGuest]);

  const waiting = loading || complete || skipWelcome;
  return (
    <>
      {storageError ? <p role="alert" className="border-b border-wrong px-4 py-2 text-sm text-wrong">Progres belum bisa disimpan di perangkat ini. Coba lagi.</p> : null}
      {/* Satu layar pembuka untuk saat memuat dan sesudahnya, supaya tidak digambar dua kali. */}
      {waiting || state.onboarding.step === "welcome"
        ? <WelcomeScreen>{waiting ? <p role="status" className="papan-tunggu flex min-h-16 items-center justify-center rounded-md bg-[#16202c] px-4 text-center font-display text-lg font-extrabold text-[#f0b400] dark:border-2 dark:border-line">{complete ? "Membuka beranda" : "Memuat progresmu"}</p> : <WelcomeActions />}</WelcomeScreen>
        : <Onboarding />}
    </>
  );
}
