"use client";

import { Button } from "@/components/Button";
import { HomeButton } from "@/components/HomeButton";
import { Lulu } from "@/components/Lulu";
import { StationSign } from "@/components/StationSign";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-[85dvh] w-full max-w-md flex-col items-center justify-center px-4 py-10 text-center pendek:py-4">
      <Lulu scene="offline" className="relative z-10 -mb-6 h-40 w-40 pendek:-mb-4 pendek:h-24 pendek:w-24" />
      <StationSign className="w-full"><h1 className="py-1 font-display text-3xl font-extrabold leading-tight text-balance">Halaman ini macet</h1></StationSign>
      <p className="mb-6 mt-5 pendek:mb-3 pendek:mt-3 text-balance">Progresmu di perangkat ini tidak dihapus. Coba muat lagi halamannya.</p>
      <div className="flex flex-wrap items-center justify-center gap-4"><HomeButton showLabel /><Button onClick={reset}>Muat lagi</Button></div>
    </div>
  );
}
