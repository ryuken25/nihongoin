"use client";

import Link from "next/link";

import { cn } from "@/lib/cn";

/**
 * Papan ke stasiun sebelumnya, satu keluarga dengan papan Beranda.
 * Pakai `href` untuk pindah halaman biasa, `onClick` untuk mundur satu langkah.
 */
export function BackSign({ children, href, onClick, className }: { children: string; className?: string } & ({ href: string; onClick?: never } | { href?: never; onClick: () => void })) {
  const look = cn("group inline-flex min-h-11 shrink-0 items-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action", className);
  const board = (
    <span className="flex h-10 min-w-0 items-stretch transition-transform duration-100 group-hover:-translate-x-0.5 group-active:-translate-x-1 motion-reduce:transition-none">
      <span aria-hidden className="sign-left flex w-10 shrink-0 items-center justify-end bg-action pr-1.5 text-action-contrast">
        <svg viewBox="0 0 20 20" className="h-5 w-5"><path d="M10.6 2 2.4 10l8.2 8h4.3l-5.9-5.9H19V7.9H9L14.9 2z" fill="currentColor" /></svg>
      </span>
      <span className="flex min-w-0 items-center border-2 border-action whitespace-nowrap bg-surface px-3 font-display font-extrabold text-action group-hover:bg-soft">{children}</span>
    </span>
  );
  return href === undefined
    ? <button type="button" onClick={onClick} className={look}>{board}</button>
    : <Link href={href} prefetch={false} className={look}>{board}</Link>;
}
