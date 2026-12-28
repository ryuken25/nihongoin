"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

import { cn } from "@/lib/cn";
import { holdLeave } from "@/lib/leave-guard";

/** Klik biasa ditahan kalau layar aktif perlu bertanya dulu. Buka di tab baru tetap jalan. */
export function guardLinkClick(event: MouseEvent<HTMLAnchorElement>, href: string): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (holdLeave(href)) event.preventDefault();
}

/** Papan arah menuju stasiun awal. Ujung kirinya lancip seperti penunjuk jalan di peron. */
export function HomeButton({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
  return (
    <Link
      href="/belajar"
      aria-label="Kembali ke beranda"
      title="Kembali ke beranda"
      onClick={(event) => guardLinkClick(event, "/belajar")}
      className={cn(
        "group inline-flex min-h-11 min-w-12 shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
        className,
      )}
    >
      <span aria-hidden className={cn("sign-left flex h-10 items-center justify-center gap-2 bg-action pl-5 pr-2.5 text-action-contrast transition-transform duration-100 group-hover:-translate-x-0.5 group-active:-translate-x-1", showLabel && "pr-4")}>
        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0"><path d="M10 1.5 0.8 9.2h2.7V18h5v-5.2h3V18h5V9.2h2.7z" fill="currentColor" /></svg>
        {showLabel ? <span className="font-display font-extrabold">Beranda</span> : null}
      </span>
    </Link>
  );
}
