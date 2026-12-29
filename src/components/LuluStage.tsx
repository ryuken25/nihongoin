"use client";

import type { ReactNode } from "react";

import { useGuest } from "@/components/GuestProvider";
import { Lulu } from "@/components/Lulu";
import { WorldView } from "@/components/WorldPicker";
import { cn } from "@/lib/cn";

/** Lulu berdiri di pemandangan tema yang dipakai, dengan ucapannya di sebelah. */
export function LuluStage({ scene, children, className }: { scene: Parameters<typeof Lulu>[0]["scene"]; children: ReactNode; className?: string }) {
  const { settings } = useGuest().state;
  return (
    <div className={cn("relative isolate flex items-end gap-2 overflow-hidden rounded-2xl px-3 pt-8 sm:gap-4 sm:px-5", className)}>
      <WorldView world={settings.world} theme={settings.theme} className="absolute inset-0 -z-10 h-full w-full" />
      <Lulu scene={scene} className="h-28 w-28 shrink-0 sm:h-36 sm:w-36" />
      <div className="mb-auto min-w-0 rounded-xl bg-surface px-4 py-3">{children}</div>
    </div>
  );
}
