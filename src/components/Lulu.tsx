"use client";

import { useGuest } from "@/components/GuestProvider";
import { DEFAULT_WORLD, type WorldId } from "@/config/worlds";

const files = {
  sambutan: "welcome",
  hasil: "finish",
  kosong: "rest",
  offline: "offline",
  pembahasan: "review",
  belajar: "study",
  benar: "correct",
  belumTepat: "retry",
} as const;

/** Pose yang punya baju di tiap tema. Yang lain tetap memakai ikat kepala birunya. */
const dressed: ReadonlySet<keyof typeof files> = new Set(["sambutan", "hasil", "kosong", "pembahasan", "belajar", "benar", "belumTepat"]);

export type LuluScene = keyof typeof files;

export function Lulu({
  scene,
  className = "h-40 w-40",
  lazy = false,
  wearing,
}: {
  scene: LuluScene;
  className?: string;
  /** Gambar di halaman yang jarang dibuka tidak ikut diunduh lebih dulu. */
  lazy?: boolean;
  /** Baju dari tema tertentu. Tanpa ini, bajunya mengikuti tema yang dipakai. */
  wearing?: WorldId;
}) {
  const current = useGuest().state.settings.world;
  const world = wearing ?? current;
  const outfit = world !== DEFAULT_WORLD && dressed.has(scene) ? `-${world}` : "";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/lulu/${files[scene]}${outfit}.webp`}
      alt=""
      width={180}
      height={180}
      decoding="async"
      loading={lazy ? "lazy" : undefined}
      className={`${className} object-contain`}
    />
  );
}
