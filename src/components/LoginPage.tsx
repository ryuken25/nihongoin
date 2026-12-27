"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/Button";
import { HomeButton } from "@/components/HomeButton";
import { useAccount } from "@/components/AccountProvider";
import type { PublicUserRecord } from "@/server/auth/accounts";

export function LoginPage({ next, oauthError }: { next: string; oauthError: boolean }) {
  const { user, capabilities, loading } = useAccount();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(oauthError ? "Login Google tidak bisa diverifikasi. Coba lagi." : null);
  const available = capabilities.email || capabilities.google;

  async function requestCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/email/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Kode belum bisa dibuat");
      setCodeRequested(true);
      setMessage(body.message ?? "Kode sudah dikirim.");
    } catch (cause) {
      setError(cause instanceof TypeError ? "Kode belum bisa dibuat. Cek internetmu, lalu coba lagi." : cause instanceof SyntaxError ? "Kode belum bisa dibuat. Coba lagi." : cause instanceof Error ? cause.message : "Kode belum bisa dibuat");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, next }),
      });
      const body = await response.json() as { message?: string; next?: string; user?: PublicUserRecord };
      if (!response.ok || !body.next) throw new Error(body.message ?? "Kode tidak valid");
      window.location.assign(body.next);
    } catch (cause) {
      setError(cause instanceof TypeError ? "Login belum berhasil. Cek internetmu, lalu coba lagi." : cause instanceof SyntaxError ? "Kode belum bisa diperiksa. Coba lagi." : cause instanceof Error ? cause.message : "Kode tidak valid");
      setBusy(false);
    }
  }

  return <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 px-4 py-10">
    <HomeButton className="self-start" />
    <Link href="/" className="min-h-11 self-start text-action underline underline-offset-2">Kembali belajar sebagai tamu</Link>
    <header><h1 className="font-display text-3xl font-bold">Masuk dan simpan progres</h1><p className="mt-2 text-ink/70">Tanpa password. Kamu tetap bisa memakai semua latihan sebagai tamu.</p></header>
    {loading ? <p>Memeriksa cara masuk…</p> : null}
    {!loading && user ? <section className="rounded-[10px] border border-line bg-surface p-4"><p>Kamu sudah masuk{user.email ? ` sebagai ${user.email}` : ""}.</p><Link href="/aku" className="mt-3 inline-flex min-h-11 items-center text-action underline">Buka tab Aku</Link></section> : null}
    {!loading && !user && !available ? <p className="rounded-[10px] border border-line bg-surface p-4">Login belum tersedia. Kamu tetap bisa belajar dan progres tamu tersimpan di perangkat ini.</p> : null}
    {!loading && !user && capabilities.google ? <a href={`/api/auth/google/start?next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-line bg-surface px-4 font-medium">Lanjut dengan Google</a> : null}
    {!loading && !user && capabilities.email ? <section aria-labelledby="login-email" className="rounded-[10px] border border-line bg-surface p-4">
      <h2 id="login-email" className="font-display text-xl font-bold">Kode 6 angka lewat email</h2>
      <form className="mt-4 flex flex-col gap-4" onSubmit={codeRequested ? verifyCode : requestCode}>
        <label className="flex flex-col gap-2">Alamat email<input required type="email" autoComplete="email" value={email} disabled={busy || codeRequested} onChange={(event) => setEmail(event.target.value)} className="min-h-11 rounded-[10px] border border-line bg-paper px-3" /></label>
        {codeRequested ? <label className="flex flex-col gap-2">Kode 6 angka<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} disabled={busy} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} className="min-h-11 rounded-[10px] border border-line bg-paper px-3 text-xl tracking-[0.3em]" /></label> : null}
        {message ? <p role="status" className="text-sm text-ink/70">{message}</p> : null}
        <Button type="submit" disabled={busy}>{busy ? "Memproses…" : codeRequested ? "Masuk dan gabungkan progres" : "Kirim kode"}</Button>
        {codeRequested ? <Button type="button" variant="ghost" disabled={busy} onClick={() => { setCodeRequested(false); setCode(""); setMessage(null); }}>Ganti email</Button> : null}
      </form>
    </section> : null}
    {error ? <p role="alert" className="rounded-[10px] border border-wrong p-3 text-wrong">{error}</p> : null}
  </div>;
}
