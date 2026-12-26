"use client";

import { useState } from "react";

type LuluScene = "sambutan" | "hasil" | "kosong" | "offline";

export function Lulu({ scene }: { scene: LuluScene }) {
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);
  if (missing) {
    return null;
  }
  return (
    // Tidak ada gambar pengganti. Elemen tetap tersembunyi sampai gambar asli berhasil dimuat.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/lulu/${scene}.webp`}
      alt="Lulu"
      width={180}
      height={180}
      className={loaded ? "h-40 w-40 object-contain" : "hidden"}
      onLoad={() => setLoaded(true)}
      onError={() => setMissing(true)}
    />
  );
}
