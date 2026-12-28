import type { ReactNode } from "react";

import { StationScene } from "@/components/StationScene";
import { StationSign } from "@/components/StationSign";
import { brand } from "@/config/brand";

/** Layar pembuka. Dipakai juga saat progres masih dimuat, jadi gambarnya langsung tampil. */
export function WelcomeScreen({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 lg:grid lg:min-h-dvh lg:max-w-none lg:grid-cols-[minmax(0,1.25fr)_minmax(26rem,1fr)] lg:grid-rows-[1fr_auto_auto_auto_1fr] lg:gap-x-14 lg:p-0 lg:pr-14">
      <StationScene lulu="sambutan" className="-mx-4 -mt-10 h-[46dvh] min-h-72 sm:mx-0 sm:mt-0 sm:rounded-lg lg:row-span-5 lg:h-full lg:rounded-none" />
      <StationSign previous="JFT-Basic" next="JLPT N5 sampai N1" className="relative z-10 mx-auto -mt-20 w-full max-w-md lg:col-start-2 lg:row-start-2 lg:mt-0">
        <p lang="ja" className="font-display text-lg font-bold">にほんごいん</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold">{brand.name}</h1>
      </StationSign>
      <p className="mx-auto max-w-md text-center text-lg text-ink/80 lg:col-start-2 lg:row-start-3">Latihan soal JLPT dan JFT-Basic, dibahas pakai bahasa Indonesia.</p>
      <div className="mx-auto flex min-h-31 w-full max-w-md flex-col gap-3 lg:col-start-2 lg:row-start-4">{children}</div>
    </div>
  );
}
