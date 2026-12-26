import type { Metadata } from "next";
import { M_PLUS_Rounded_1c, Noto_Sans_JP } from "next/font/google";
import type { ReactNode } from "react";

import { brand } from "@/config/brand";
import { GuestProvider } from "@/components/GuestProvider";
import { AccountProvider } from "@/components/AccountProvider";
import "./globals.css";

const displayFont = M_PLUS_Rounded_1c({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-mplus",
  display: "swap",
});

const bodyFont = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: brand.name,
    template: `%s | ${brand.name}`,
  },
  description:
    "Latihan soal JLPT N5 sampai N1 dan JFT-Basic untuk orang Indonesia.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className={`${displayFont.variable} ${bodyFont.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <GuestProvider>
          <AccountProvider>
          <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
            <main className="min-w-0 flex-1">{children}</main>
            <footer className="border-t border-line bg-surface py-5 text-sm text-ink/70">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4">
                <p className="break-words">
                  {brand.name} tidak terafiliasi dengan Japan Foundation atau
                  JEES.
                </p>
                <p className="break-words">
                  Ada masukan? Kirim pesan ke{" "}
                  <a
                    href={`mailto:${brand.contactEmail}`}
                    className="inline-flex min-h-11 items-center text-action underline underline-offset-2"
                  >
                    {brand.contactEmail}
                  </a>
                  .
                </p>
                <nav aria-label="Informasi" className="flex flex-wrap gap-x-5"><a href="/tentang" className="inline-flex min-h-11 items-center text-action underline">Tentang</a><a href="/privasi" className="inline-flex min-h-11 items-center text-action underline">Privasi</a></nav>
              </div>
            </footer>
          </div>
          </AccountProvider>
        </GuestProvider>
      </body>
    </html>
  );
}
