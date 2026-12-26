"use client";

import { useGuest } from "@/components/GuestProvider";
import { brand } from "@/config/brand";

export function SiteFooter() {
  const { state, loading } = useGuest();
  if (loading || state.onboarding.step !== "complete") return null;

  return (
    <footer className="border-t border-line bg-surface py-5 text-sm text-ink/70">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4">
        <p className="break-words">{brand.name} tidak terafiliasi dengan Japan Foundation atau JEES.</p>
        <p className="break-words">Ada masukan? Kirim pesan ke <a href={`mailto:${brand.contactEmail}`} className="inline-flex min-h-11 items-center text-action underline underline-offset-2">{brand.contactEmail}</a>.</p>
        <nav aria-label="Informasi" className="flex flex-wrap gap-x-5"><a href="/tentang" className="inline-flex min-h-11 items-center text-action underline">Tentang</a><a href="/privasi" className="inline-flex min-h-11 items-center text-action underline">Privasi</a></nav>
      </div>
    </footer>
  );
}
