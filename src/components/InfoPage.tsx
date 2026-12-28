import type { ReactNode } from "react";

import { HomeButton } from "@/components/HomeButton";

export const infoLink = "font-bold text-action underline underline-offset-4";

/** Kerangka Tentang dan Privasi. Di layar lebar judul bagian ada di kiri dan isinya di kanan. */
export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pb-12 pt-5 lg:max-w-[72rem] lg:px-10 lg:pt-8">
      <HomeButton showLabel />
      <h1 className="mb-7 mt-6 font-display text-4xl font-extrabold leading-tight lg:mb-10 lg:text-5xl">{title}</h1>
      {children}
    </article>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t-2 border-line py-5 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10 lg:py-7">
      <h2 className="font-display text-xl font-extrabold leading-snug">{title}</h2>
      <div className="mt-2 flex max-w-[42rem] flex-col gap-3 leading-relaxed lg:mt-0">{children}</div>
    </section>
  );
}
