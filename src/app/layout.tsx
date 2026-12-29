import type { Metadata, Viewport } from "next";
import { M_PLUS_Rounded_1c, Noto_Sans_JP, RocknRoll_One } from "next/font/google";
import type { ReactNode } from "react";

import { brand } from "@/config/brand";
import { GuestProvider } from "@/components/GuestProvider";
import { ExamContentProvider } from "@/components/ExamContentProvider";
import { AccountProvider } from "@/components/AccountProvider";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { SiteFooter } from "@/components/SiteFooter";
import { LOOK_SCRIPT } from "@/lib/look";
import "./globals.css";

const displayFont = M_PLUS_Rounded_1c({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-mplus",
  display: "swap",
  // Font Jepang dipecah ratusan berkas. Biarkan browser mengambil yang dipakai saja.
  preload: false,
});

/** Huruf judul dan papan toko, gayanya seperti papan nama di jalan pertokoan Jepang. */
const titleFont = RocknRoll_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-judul",
  display: "swap",
  preload: false,
});

const bodyFont = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-noto",
  display: "swap",
  // Font Jepang dipecah ratusan berkas. Biarkan browser mengambil yang dipakai saja.
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: brand.name,
    template: `%s | ${brand.name}`,
  },
  description:
    "Latihan soal JLPT N5 sampai N1 dan JFT-Basic untuk orang Indonesia.",
  appleWebApp: {
    capable: true,
    title: brand.shortName,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: brand.themeColor,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${titleFont.variable} ${displayFont.variable} ${bodyFont.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
        <ServiceWorkerRegistration />
        <GuestProvider>
          <ExamContentProvider>
            <AccountProvider>
            <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
              <main className="min-w-0 flex-1">{children}</main>
              <SiteFooter info />
            </div>
            </AccountProvider>
          </ExamContentProvider>
        </GuestProvider>
      </body>
    </html>
  );
}
