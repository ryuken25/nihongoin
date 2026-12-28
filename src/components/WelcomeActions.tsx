"use client";

import { useRouter } from "next/navigation";

import { useAccount } from "@/components/AccountProvider";
import { Button } from "@/components/Button";
import { useGuest } from "@/components/GuestProvider";

export function WelcomeActions() {
  const router = useRouter();
  const { updateGuest } = useGuest();
  const { user, capabilities, loading } = useAccount();
  return (
    <>
      <Button size="lg" className="min-h-16 text-lg" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, step: "exam" } }))}>
        Mulai belajar
      </Button>
      {!loading && !user && (capabilities.email || capabilities.google) ? <Button variant="secondary" onClick={() => router.push("/masuk")}>Aku sudah punya akun</Button> : null}
    </>
  );
}
