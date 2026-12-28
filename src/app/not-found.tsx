import type { Metadata } from "next";

import { HomeButton } from "@/components/HomeButton";
import { Lulu } from "@/components/Lulu";

export const metadata: Metadata = { title: "Halaman tidak ada" };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <Lulu scene="kosong" lazy />
      <h1 className="font-display text-3xl font-extrabold">Halaman ini tidak ada</h1>
      <p className="text-ink/70">Mungkin alamatnya salah ketik atau halamannya sudah dipindah.</p>
      <HomeButton showLabel />
    </div>
  );
}
