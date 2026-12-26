"use client";

import { useState } from "react";

import { PEMERAN, type PemeranId } from "@/config/pemeran";

export function SpeakerPortrait({ id }: { id: PemeranId }) {
  const person = PEMERAN[id];
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);
  const initials = person.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-paper text-sm font-bold text-ink">
      {!loaded ? <span aria-label={`Inisial ${person.name}`}>{initials}</span> : null}
      {!missing ? (
        // Gambar asli akan ditambahkan kemudian. Inisial tetap dipakai saat 404.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={person.portrait}
          alt={`Potret ${person.name}`}
          width={44}
          height={44}
          className={loaded ? "absolute inset-0 h-full w-full object-cover" : "hidden"}
          onLoad={() => setLoaded(true)}
          onError={() => setMissing(true)}
        />
      ) : null}
    </span>
  );
}
