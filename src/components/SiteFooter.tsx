"use client";

import { useGuest } from "@/components/GuestProvider";
import { brand, contactEmailAvailable } from "@/config/brand";
import { isOnboardingComplete } from "@/lib/guest";
import { usePathname } from "next/navigation";

const appPaths = new Set(["/belajar", "/latihan", "/ujian", "/aku"]);
const infoPaths = new Set(["/tentang", "/privasi", "/hapus-akun"]);

/** Halaman app menaruh footer di dalam kerangkanya, halaman info memakainya dari layout utama. */
export function SiteFooter({ info = false }: { info?: boolean }) {
  const { state, loading } = useGuest();
  const pathname = usePathname();
  if (loading || !isOnboardingComplete(state) || !(info ? infoPaths : appPaths).has(pathname)) return null;

  return (
    <footer className="border-t-2 border-line py-5 text-sm text-ink/80">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 lg:max-w-[72rem] lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:px-10">
        <p className="break-words">{brand.name} tidak terafiliasi dengan Japan Foundation atau JEES.</p>
        {contactEmailAvailable ? <p className="break-words">Ada masukan? Kirim pesan ke <a href={`mailto:${brand.contactEmail}`} className="inline-flex min-h-11 items-center text-action underline underline-offset-2">{brand.contactEmail}</a>.</p> : null}
        <nav aria-label="Informasi" className="flex flex-wrap gap-x-5"><a href="/tentang" className="inline-flex min-h-11 items-center font-bold text-action underline underline-offset-4">Tentang</a><a href="/privasi" className="inline-flex min-h-11 min-w-11 items-center font-bold text-action underline underline-offset-4">Privasi</a></nav>
      </div>
    </footer>
  );
}
