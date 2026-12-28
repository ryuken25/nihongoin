import type { Metadata } from "next";

import { HomeButton } from "@/components/HomeButton";
import { Lulu } from "@/components/Lulu";
import { StationSign } from "@/components/StationSign";

export const metadata: Metadata = { title: "Halaman tidak ada" };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[85dvh] w-full max-w-md flex-col items-center justify-center px-4 py-10 text-center pendek:py-4">
      <Lulu scene="kosong" lazy className="relative z-10 -mb-6 h-40 w-40 pendek:-mb-4 pendek:h-24 pendek:w-24" />
      <StationSign className="w-full"><h1 className="py-1 font-display text-3xl font-extrabold leading-tight text-balance">Halaman ini tidak ada</h1></StationSign>
      <p className="mb-6 mt-5 pendek:mb-3 pendek:mt-3 text-balance">Mungkin alamatnya salah ketik atau halamannya sudah dipindah.</p>
      <HomeButton showLabel />
    </div>
  );
}
