"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/Button";
import { GoogleMark } from "@/components/GoogleMark";
import { HomeButton } from "@/components/HomeButton";
import { useAccount } from "@/components/AccountProvider";
import type { PublicUserRecord } from "@/server/auth/accounts";

const oauthMessages = {
  google: "Login Google tidak bisa diverifikasi. Coba lagi.",
  batal: "Login Google dibatalkan. Kamu bisa coba lagi atau pakai email.",
} as const;

function readableError(cause: unknown, fallback: string): string {
  if (cause instanceof TypeError) return `${fallback}. Cek internetmu, lalu coba lagi.`;
  if (cause instanceof SyntaxError || !(cause instanceof Error)) return `${fallback}. Coba lagi.`;
  return cause.message;
}

export function LoginPage({ next, oauthError }: { next: string; oauthError: keyof typeof oauthMessages | null }) {
  const { user, capabilities, loading, refresh } = useAccount();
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

  return <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 px-4 py-10">
    <HomeButton className="self-start" />
    <Link href="/" className="min-h-11 self-start text-action underline underline-offset-2">Kembali belajar sebagai tamu</Link>
    <header><h1 className="font-display text-3xl font-bold">Masuk dan simpan progres</h1><p className="mt-2 text-ink/70">Tanpa password. Progres tamu di perangkat ini ikut masuk ke akunmu.</p></header>
    {loading && !openingLink ? <p>Memeriksa cara masuk…</p> : null}
    {openingLink ? <p role="status">Sedang masuk…</p> : null}
    {error ? <p role="alert" className="rounded-[10px] border border-wrong p-3 text-wrong">{error}</p> : null}
    {!loading && user && !openingLink ? <section className="rounded-[10px] border border-line bg-surface p-4"><p>Kamu sudah masuk{user.email ? ` sebagai ${user.email}` : ""}.</p><Link href="/aku" className="mt-3 inline-flex min-h-11 items-center text-action underline">Buka tab Aku</Link></section> : null}
    {showForms && !available ? <p className="rounded-[10px] border border-line bg-surface p-4">Login belum tersedia. Kamu tetap bisa belajar dan progres tamu tersimpan di perangkat ini.</p> : null}
    {showForms && capabilities.google ? <a href={`/api/auth/google/start?next=${encodeURIComponent(next)}`} className="press-light inline-flex min-h-13 items-center justify-center gap-3 rounded-[10px] border border-line bg-surface px-4 font-bold hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"><GoogleMark />Lanjutkan dengan Google</a> : null}
    {showForms && capabilities.email ? <section aria-labelledby="login-email" className="rounded-[10px] border border-line bg-surface p-4">
      <h2 id="login-email" className="font-display text-xl font-bold">{codeRequested ? "Cek emailmu" : "Masuk lewat email"}</h2>
      <form className="mt-4 flex flex-col gap-4" onSubmit={codeRequested ? verifyCode : requestCode}>
        <label className="flex flex-col gap-2">Alamat email<input required type="email" autoComplete="email" value={email} disabled={busy || codeRequested} onChange={(event) => setEmail(event.target.value)} className="min-h-11 rounded-[10px] border border-line bg-paper px-3" /></label>
        {message ? <p role="status" className="text-sm text-ink/70">{message}</p> : null}
        {codeRequested ? <p>Tekan tombol masuk di email itu, atau ketik kodenya di sini.</p> : null}
        {codeRequested ? <label className="flex flex-col gap-2">Kode 6 angka<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} disabled={busy} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className="min-h-11 rounded-[10px] border border-line bg-paper px-3 text-xl tracking-[0.3em]" /></label> : null}
        <Button type="submit" disabled={busy}>{busy ? "Memproses…" : codeRequested ? "Masuk" : "Kirim tautan masuk"}</Button>
        {codeRequested ? <Button type="button" variant="ghost" disabled={busy} onClick={() => { setCodeRequested(false); setCode(""); setMessage(null); }}>Ganti email</Button> : null}
      </form>
    </section> : null}
  </div>;
}
