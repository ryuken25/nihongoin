"use client";

import { useState } from "react";

import { useGuest } from "@/components/GuestProvider";
import { Scenery } from "@/components/Scenery";
import { Sheet } from "@/components/Town";
import { WORLDS, type WorldId } from "@/config/worlds";
import { cn } from "@/lib/cn";
import type { Theme } from "@/lib/guest";
import { levelProgress } from "@/lib/level";

/** Potongan pemandangan sebuah dunia, memakai warnanya sendiri. */
export function WorldView({ world, theme, className }: { world: WorldId; theme: Theme; className?: string }) {
  return (
    <svg aria-hidden data-dunia={world} data-theme={theme} viewBox="170 0 480 236" preserveAspectRatio="xMidYMid slice" className={className}>
      <rect x="-200" width="1220" height="240" fill="var(--sky)" /><rect x="-200" y="110" width="1220" height="130" fill="var(--sky-low)" />
      <Scenery world={world} />
      <rect x="-200" y="228" width="1220" height="8" fill="var(--c-action)" />
    </svg>
  );
}

/** Daftar dunia. Yang belum terbuka tetap kelihatan, dengan level yang dibutuhkan. */
export function WorldChoices({ className }: { className?: string }) {
  const { state, updateGuest } = useGuest();
  const { level } = levelProgress(state);
  const { world: chosen, theme } = state.settings;
  return (
    <ul className={cn("grid grid-cols-2 gap-3", className)}>
      {WORLDS.map((world) => {
        const open = level >= world.level || chosen === world.id;
        const active = chosen === world.id;
        return (
          <li key={world.id}>
            <button
              type="button"
              aria-pressed={active}
              disabled={!open}
              onClick={() => updateGuest((current) => ({ ...current, settings: { ...current.settings, world: world.id } }))}
              className={cn("flex h-full w-full flex-col overflow-hidden rounded-xl border-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed", active ? "border-action bg-action text-action-contrast" : open ? "border-line bg-surface hover:border-action" : "border-line bg-soft")}
            >
              <span className="relative block w-full">
                <WorldView world={world.id} theme={theme} className={cn("block h-24 w-full sm:h-28", !open && "opacity-40 grayscale")} />
                {open ? null : <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-ink px-4 py-1.5 font-display text-sm font-extrabold text-paper">Level {world.level}</span></span>}
              </span>
              <span className="block px-3 pb-3 pt-2">
                <span className="block font-display font-extrabold leading-snug">{world.name}</span>
                <span className={cn("block text-sm leading-snug", active ? "" : "text-ink/75")}>{open ? world.note : `Terbuka di level ${world.level}`}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Level sekarang, sisa poinnya, dan tombol ganti tema. */
export function LevelCard({ className }: { className?: string }) {
  const { state } = useGuest();
  const [open, setOpen] = useState(false);
  const { level, earned, needed } = levelProgress(state);
  const nextWorld = WORLDS.find((world) => world.level > level);
  return (
    <section aria-labelledby="level-kamu" className={cn("overflow-hidden rounded-2xl bg-surface", className)}>
      <WorldView world={state.settings.world} theme={state.settings.theme} className="block h-24 w-full" />
      <div className="px-5 pb-5 pt-4">
        <div className="flex items-end justify-between gap-3">
          <h2 id="level-kamu" className="font-judul text-2xl leading-none">Level {level}</h2>
          <p className="text-sm tabular-nums text-ink/75">{earned} dari {needed} poin</p>
        </div>
        <div role="progressbar" aria-label="Poin menuju level berikutnya" aria-valuenow={earned} aria-valuemin={0} aria-valuemax={needed} className="mt-3 h-4 overflow-hidden rounded-full bg-soft">
          <span className="block h-full rounded-full bg-action" style={{ width: `${Math.round((earned / needed) * 100)}%` }} />
        </div>
        <p className="mt-3 text-sm text-ink/75">{nextWorld ? `Tema ${nextWorld.name} terbuka di level ${nextWorld.level}.` : "Semua tema sudah terbuka."} Poin didapat dari menjawab soal dan stempel.</p>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="press-light mt-4 min-h-12 w-full rounded-lg border-2 border-line bg-surface font-bold hover:border-action">Ganti tema</button>
      </div>
      {open ? <Sheet title="Pilih tema" onClose={() => setOpen(false)} wide><WorldChoices className="mt-4 sm:grid-cols-3" /></Sheet> : null}
    </section>
  );
}
