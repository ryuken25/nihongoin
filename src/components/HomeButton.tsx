"use client";

import { House } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";

import { cn } from "@/lib/cn";
import { holdLeave } from "@/lib/leave-guard";

/** Klik biasa ditahan kalau layar aktif perlu bertanya dulu. Buka di tab baru tetap jalan. */
export function guardLinkClick(event: MouseEvent<HTMLAnchorElement>, href: string): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (holdLeave(href)) event.preventDefault();
}

export function HomeButton({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
  return (
    <Link
      href="/belajar"
      aria-label="Kembali ke beranda"
      title="Kembali ke beranda"
      onClick={(event) => guardLinkClick(event, "/belajar")}
      className={cn(
        "press-light inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-line bg-surface text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
        showLabel && "px-4 font-medium",
        className,
      )}
    >
      <House aria-hidden size={20} />
      {showLabel ? "Beranda" : null}
    </Link>
  );
}
