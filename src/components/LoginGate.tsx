"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useAccount } from "@/components/AccountProvider";
import { useGuest } from "@/components/GuestProvider";
import { LoginPage } from "@/components/LoginPage";
import { TrainLoading } from "@/components/TrainLoading";

/**
 * Isi app baru terbuka setelah masuk. Alamatnya tidak berubah, jadi setelah masuk halamannya langsung lanjut.
 * Perangkat yang pernah masuk tetap terbuka saat akunnya masih dicek atau internetnya putus.
 * Kalau server tidak punya cara masuk sama sekali, misalnya di laptop pengembang, app tetap terbuka.
 */
export function LoginGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state, loading: guestLoading } = useGuest();
  const { user, capabilities, loading, unreachable } = useAccount();
  const knownDevice = !guestLoading && Boolean(state.accountOwnerId);
  const noLogin = !loading && !unreachable && !capabilities.email && !capabilities.google;

  if (user || noLogin || (knownDevice && (loading || unreachable))) return children;
  if (loading || guestLoading) return pathname === "/" ? <LoginPage next="/" oauthError={null} /> : <TrainLoading label="Memuat progres" />;
  return <LoginPage next={pathname + window.location.search} oauthError={null} />;
}
