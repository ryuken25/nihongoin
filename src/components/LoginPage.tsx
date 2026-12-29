"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/Button";
import { GoogleMark } from "@/components/GoogleMark";
import { useGuest } from "@/components/GuestProvider";
import { StationScene } from "@/components/StationScene";
import { StationSign } from "@/components/StationSign";
import { TrainLoading } from "@/components/TrainLoading";
import { useAccount } from "@/components/AccountProvider";
import { brand } from "@/config/brand";
import type { PublicUserRecord } from "@/server/auth/accounts";

const oauthMessages = {
  google: "Login Google tidak bisa diverifikasi. Coba lagi.",
  batal: "Login Google dibatalkan. Kamu bisa coba lagi atau pakai email.",
} as const;

const textLink = "inline-flex min-h-11 min-w-11 items-center font-bold text-action underline underline-offset-4";

function readableError(cause: unknown, fallback: string): string {
  if (cause instanceof TypeError) return `${fallback}. Cek internetmu, lalu coba lagi.`;
  if (cause instanceof SyntaxError || !(cause instanceof Error)) return `${fallback}. Coba lagi.`;
  return cause.message;
}

export function LoginPage({ next, oauthError }: { next: string; oauthError: keyof typeof oauthMessages | null }) {
  const { user, capabilities, loading, unreachable, farewell, refresh } = useAccount();
  const { state } = useGuest();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openingLink, setOpeningLink] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(oauthError ? oauthMessages[oauthError] : null);
  const linkHandled = useRef(false);
  const available = capabilities.email || capabilities.google;

  const verify = useCallback(async (input: { email: string; code: string } | { link: string }) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, next }),
      });
      const body = await response.json() as { message?: string; next?: string; user?: PublicUserRecord };
      if (!response.ok || !body.next) throw new Error(body.message ?? "Login belum berhasil");
      window.location.assign(body.next);
    } catch (cause) {
      setError(readableError(cause, "Login belum berhasil"));
      setBusy(false);
      setOpeningLink(false);
    }
  }, [next]);

  // Tautan dari email membuka halaman ini dengan isi di bagian #.
  useEffect(() => {
    const openLink = () => {
      const link = new URLSearchParams(window.location.hash.slice(1)).get("tautan");
      if (!link || linkHandled.current) return;
      linkHandled.current = true;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setOpeningLink(true);
      void verify({ link });
    };
    const timer = window.setTimeout(openLink, 0);
    window.addEventListener("hashchange", openLink);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", openLink);
    };
  }, [verify]);

  // Kalau tautannya dibuka di tab lain, halaman ini ikut masuk saat dilihat lagi.
  useEffect(() => {
    if (!codeRequested) return;
    const check = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [codeRequested, refresh]);

  useEffect(() => {
    if (codeRequested && user) window.location.assign(next);
  }, [codeRequested, next, user]);

  async function requestCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Email belum bisa dikirim");
      setCodeRequested(true);
      linkHandled.current = false;
      setMessage(body.message ?? "Email sudah dikirim.");
    } catch (cause) {
      setError(readableError(cause, "Email belum bisa dikirim"));
    } finally {
      setBusy(false);
    }
  }

  function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    void verify({ email, code });
  }

  const showForms = !loading && !user && !openingLink;

  const waiting = loading || openingLink;
  const signedIn = !waiting && user;
  // Kesalahan dari formulir email ditaruh di dekat tombolnya, sisanya di bawah judul.
  const errorInForm = showForms && capabilities.email && error !== (oauthError ? oauthMessages[oauthError] : null);
  const errorNote = error ? <p role="alert" className="border-b-[6px] border-wrong bg-soft px-3 py-3 font-medium text-wrong">{error}</p> : null;

  const localProgress = !state.accountOwnerId && (state.practiceAttempts.length > 0 || Object.keys(state.stamps).length > 0);
  const intro = signedIn ? `Progresmu disimpan ke akun${user.email ? ` ${user.email}` : ""}.`
    : farewell === "deleted" ? "Akun dan semua datanya sudah dihapus."
      : farewell === "logout" ? "Kamu sudah keluar. Progresmu tersimpan di akun."
        : state.accountOwnerId ? "Kamu perlu masuk lagi. Progres di perangkat ini masih ada."
          : `Masuk dulu untuk mulai belajar, tanpa password.${localProgress ? " Progres di perangkat ini ikut masuk ke akunmu." : ""}`;

  return <div className="mx-auto grid min-h-dvh w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-6 px-4 pb-6 lg:max-w-none lg:grid-cols-2 lg:content-stretch lg:gap-0 lg:px-0 lg:pb-0">
    <StationScene lulu={codeRequested ? "belajar" : "sambutan"} className="-mx-4 min-w-0 h-[32dvh] min-h-56 sm:mx-0 sm:mt-6 sm:rounded-lg lg:mt-0 lg:h-full lg:rounded-none" />
    <div className="relative z-10 mx-auto -mt-16 flex w-full min-w-0 max-w-md flex-col gap-5 lg:mt-0 lg:justify-center lg:py-10">
    <StationSign>
      <h1 className="font-display text-3xl font-extrabold leading-tight">{brand.name}</h1>
      <p className="mt-1 text-sm font-medium">Latihan soal JLPT dan JFT-Basic, dibahas pakai bahasa Indonesia.</p>
    </StationSign>
    {waiting ? null : <p role={farewell ? "status" : undefined} className="break-words text-ink/80">{intro}</p>}
    {errorInForm ? null : errorNote}
    {waiting ? <TrainLoading label={openingLink ? "Sedang masuk" : "Memeriksa cara masuk"} className="min-h-72 justify-center" /> : null}
    {signedIn ? <Button size="lg" onClick={() => router.push("/")}>Lanjut belajar</Button> : null}
    {showForms && unreachable ? <div role="alert" className="flex flex-col items-start gap-3"><p>Cara masuk belum bisa dimuat. Cek internetmu, lalu coba lagi.</p><Button variant="secondary" onClick={() => void refresh()}>Coba lagi</Button></div> : null}
    {showForms && !available && !unreachable ? <p>Login belum tersedia di sini. Kamu tetap bisa belajar, dan progresnya tersimpan di perangkat ini.</p> : null}
    {showForms && capabilities.google && !codeRequested ? <a href={`/api/auth/google/start?next=${encodeURIComponent(next)}`} className="press-light inline-flex min-h-16 items-center justify-center gap-3 rounded-lg border-2 border-line bg-surface px-3 font-bold sm:text-lg hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><GoogleMark />Lanjutkan dengan Google</a> : null}
    {showForms && capabilities.email ? <section aria-labelledby="login-email" className={codeRequested || !capabilities.google ? "" : "border-t-2 border-dashed border-line pt-6"}>
      <h2 id="login-email" className="font-display text-xl font-extrabold">{codeRequested ? "Cek emailmu" : "Masuk lewat email"}</h2>
      <form className="mt-3 flex flex-col gap-5" onSubmit={codeRequested ? verifyCode : requestCode}>
        {codeRequested ? <>
          <div className="flex min-h-16 flex-wrap items-center gap-x-3 border-b-[6px] border-action bg-soft px-3">
            <p className="min-w-0 flex-1 basis-40 break-words py-2 font-display text-lg font-extrabold leading-snug [overflow-wrap:anywhere]">{email}</p>
            <button type="button" disabled={busy} onClick={() => { setCodeRequested(false); setCode(""); setMessage(null); setError(null); }} className="min-h-11 shrink-0 font-bold text-action underline underline-offset-4 disabled:opacity-50">Ganti email</button>
          </div>
          <div>{message ? <p role="status">{message}</p> : null}<p className="mt-2">Tekan tombol masuk di email itu, atau ketik kodenya di sini.</p></div>
          <CodeField value={code} disabled={busy} onChange={setCode} />
        </> : <label className="flex flex-col gap-2 font-medium">Alamat email<input required type="email" autoComplete="email" value={email} disabled={busy} onChange={(event) => setEmail(event.target.value)} className="min-h-16 w-full min-w-0 rounded-none border-b-[6px] border-action bg-soft px-3 font-display text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action" /></label>}
        {errorInForm ? errorNote : null}
        <Button type="submit" size="lg" disabled={busy}>{busy ? "Memproses…" : codeRequested ? "Masuk" : "Kirim tautan masuk"}</Button>
      </form>
    </section> : null}
    {showForms && !available && !unreachable ? <Button variant="secondary" onClick={() => router.push("/")}>Mulai belajar</Button> : null}
    <nav aria-label="Informasi" className="flex flex-wrap items-center gap-x-5 border-t-2 border-line pt-2 text-sm"><Link href="/tentang" className={textLink}>Tentang</Link><Link href="/privasi" className={textLink}>Privasi</Link></nav>
    </div>
  </div>;
}

/** Enam kotak untuk kode dari email. Isinya tetap satu input, jadi tempel dan isi otomatis tetap jalan. */
function CodeField({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-2 font-medium">Kode 6 angka
      <span className="kode-masuk relative block">
        <span aria-hidden className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <span key={index} data-berikutnya={index === value.length ? "" : undefined} className={`flex h-16 items-center justify-center border-b-[6px] bg-soft font-display text-2xl font-extrabold ${index < value.length ? "border-action" : "border-ink/55"}`}>{value[index] ?? ""}</span>
          ))}
        </span>
        <input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))} className="absolute inset-0 h-full w-full bg-transparent px-3 text-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-action" />
      </span>
    </label>
  );
}
