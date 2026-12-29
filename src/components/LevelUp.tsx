"use client";

import { useState } from "react";

import { Button } from "@/components/Button";
import { useGuest } from "@/components/GuestProvider";
import { Lulu } from "@/components/Lulu";
import { WorldView } from "@/components/WorldPicker";
import { worldsOpenedBetween } from "@/config/worlds";
import { cn } from "@/lib/cn";
import { levelProgress, levelWithout } from "@/lib/level";

/**
 * Muncul di layar hasil kalau latihan barusan bikin naik level.
 * Level sebelumnya dihitung dengan membuang jawaban dan stempel dari latihan itu.
 */
export function LevelUp({ sessionId, stampIds, className }: { sessionId: string | null; stampIds: readonly string[]; className?: string }) {
  const { state, updateGuest } = useGuest();
  const [before] = useState(() => levelWithout(state, sessionId, stampIds));
  const { level } = levelProgress(state);
  if (level <= before) return null;
  const world = worldsOpenedBetween(before, level).at(-1);
  const used = world?.id === state.settings.world;
  return (
    <section aria-labelledby="naik-level" className={cn("naik-level relative overflow-hidden rounded-2xl border-4 border-[var(--lampu)] bg-surface text-left text-ink", className)}>
      {world ? <WorldView world={world.id} theme={state.settings.theme} className="block h-32 w-full" /> : null}
      <Lulu scene="sambutan" wearing={world?.id} className={cn("absolute right-2 h-24 w-24", world ? "top-11" : "bottom-0")} />
      <div className="px-5 pb-5 pr-28 pt-4">
        <h2 id="naik-level" className="font-judul text-2xl leading-snug">Naik ke level {level}</h2>
        <p className="mt-1 text-ink/75">{world ? `Tema ${world.name} sekarang bisa kamu pakai.` : "Terus kumpulkan poin untuk membuka tema berikutnya."}</p>
      </div>
      {world ? (
        <div className="px-5 pb-5">
          <Button size="lg" variant="secondary" className="w-full" disabled={used} onClick={() => updateGuest((current) => ({ ...current, settings: { ...current.settings, world: world.id } }))}>{used ? "Tema sedang dipakai" : `Pakai tema ${world.name}`}</Button>
        </div>
      ) : null}
    </section>
  );
}
