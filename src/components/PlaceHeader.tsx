import type { ReactNode } from "react";

import { PlaceArt, type Place } from "@/components/TownArt";

/** Kepala halaman. Tiap layar adalah satu tempat di kota, jadi bangunannya yang membuka halamannya. */
export function PlaceHeader({ place, title, children }: { place: Place; title: string; children?: ReactNode }) {
  return (
    <header className="langit-kepala relative isolate -mx-4 -mt-6 overflow-hidden bg-[var(--sky)] lg:mx-0 lg:mt-0 lg:rounded-2xl">
      <div className="px-4 pt-5 sm:min-h-48 sm:max-w-[60%] sm:pb-9 lg:min-h-52 lg:px-6 lg:pt-6 pendek:min-h-32">
        <h1 className="text-balance font-judul text-[2rem] leading-tight sm:text-4xl">{title}</h1>
        {children ? <p className="mt-1.5 text-pretty">{children}</p> : null}
      </div>
      {/* Di HP bangunannya berdiri di bawah tulisan. Di layar lebar ada di kanan, langitnya memenuhi seluruh kepala. */}
      <PlaceArt place={place} lit align="right" className="relative -z-10 block h-32 w-full sm:absolute sm:inset-0 sm:h-full" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3 bg-action" />
    </header>
  );
}
