import type { Metadata } from "next";
import Link from "next/link";

import { Lulu } from "@/components/Lulu";

export const metadata: Metadata = {
  title: "Sedang offline",
};

export default function OfflinePage() {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col items-center justify-center px-4 py-10 text-center">
      <Lulu scene="offline" />
      <h1 className="mt-5 font-display text-3xl font-bold">Kamu sedang offline</h1>
      <p className="mt-3 text-ink/70">Sambungkan lagi ke internet, atau buka materi yang sudah pernah kamu buka.</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <form method="get">
          <button type="submit" className="min-h-12 rounded-[10px] border border-action bg-action px-5 font-semibold text-action-contrast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            Coba lagi
          </button>
        </form>
        <Link href="/belajar" className="inline-flex min-h-12 items-center rounded-[10px] border border-line bg-surface px-5 font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
          Buka Belajar
        </Link>
      </div>
    </div>
  );
}
