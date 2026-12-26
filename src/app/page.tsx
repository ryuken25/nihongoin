import Link from "next/link";

import { brand } from "@/config/brand";

export default function HomePage() {
  const showDevLink = process.env.NODE_ENV !== "production";

  return (
    <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-ink">
        {brand.name}
      </h1>
      <p className="max-w-xl text-base text-ink/80">
        Tempat belajar soal latihan JLPT N5 sampai N1 dan JFT-Basic. Aplikasi
        masih tahap awal, jadi isinya bertambah sedikit demi sedikit.
      </p>
      {showDevLink ? (
        <p className="text-sm text-ink/70">
          Untuk pengembangan, buka{" "}
          <Link
            href="/dev/komponen"
            className="inline-flex min-h-11 items-center text-action underline underline-offset-2"
          >
            halaman komponen
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
