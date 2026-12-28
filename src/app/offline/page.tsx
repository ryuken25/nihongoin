import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/Button";
import { Lulu } from "@/components/Lulu";
import { StationSign } from "@/components/StationSign";

export const metadata: Metadata = {
  title: "Sedang offline",
};

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[85dvh] w-full max-w-md flex-col items-center justify-center px-4 py-10 text-center pendek:py-4">
      <Lulu scene="offline" className="relative z-10 -mb-1 h-40 w-40 pendek:h-24 pendek:w-24" />
      <StationSign className="w-full"><h1 className="py-1 font-display text-3xl font-extrabold leading-tight">Kamu sedang offline</h1></StationSign>
      <p className="mb-6 mt-5 pendek:mb-3 pendek:mt-3 text-balance">Sambungkan lagi ke internet, atau buka materi yang sudah pernah kamu buka.</p>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        <form method="get">
          <Button type="submit" size="lg">Coba lagi</Button>
        </form>
        <Link href="/belajar" className="inline-flex min-h-11 items-center font-bold text-action underline underline-offset-4">Buka Belajar</Link>
      </div>
    </div>
  );
}
