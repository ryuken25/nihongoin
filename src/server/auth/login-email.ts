import "server-only";

import { brand } from "@/config/brand";

const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Setiap teks membawa warna dan latarnya sendiri, supaya tetap terbaca saat aplikasi email memakai mode gelap.
export function loginEmail({ code, link }: { code: string; link: string | null }): { subject: string; text: string; html: string } {
  const url = link ? escapeHtml(link) : null;
  const text = [
    link ? `Buka tautan ini untuk masuk ke ${brand.name}:\n${link}\n\nAtau ketik kodenya di halaman masuk.` : null,
    `Kode masuk: ${code}`,
    "Berlaku 10 menit dan hanya bisa dipakai sekali.",
    "Kalau kamu tidak meminta email ini, abaikan saja.",
  ].filter(Boolean).join("\n");
  const button = url ? `
<tr><td style="padding:22px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#1f4fb0" style="background:#1f4fb0;border-radius:10px"><a href="${url}" target="_blank" style="display:block;padding:15px 20px;font:700 17px/1.3 ${FONT};color:#ffffff;text-decoration:none"><span style="color:#ffffff">Masuk ke ${brand.name}</span></a></td></tr></table></td></tr>
<tr><td style="padding:22px 28px 0;font:400 15px/1.5 ${FONT};color:#465263">Atau ketik kode ini di halaman masuk.</td></tr>` : `
<tr><td style="padding:22px 28px 0;font:400 15px/1.5 ${FONT};color:#465263">Ketik kode ini di halaman masuk.</td></tr>`;
  const fallback = url ? `
<tr><td style="padding:16px 12px 0;font:400 13px/1.6 ${FONT};color:#465263">Tombolnya tidak bisa ditekan? Salin alamat ini ke browser.<br><a href="${url}" target="_blank" style="color:#1f4fb0;word-break:break-all">${url}</a></td></tr>` : "";
  const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Masuk ke ${brand.name}</title></head>
<body style="margin:0;padding:0;background:#eef2f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2f8" style="background:#eef2f8"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px">
<tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid #cfd8e6;border-top:8px solid #1f4fb0;border-radius:12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding:26px 28px 0;font:700 15px/1.3 ${FONT};color:#1f4fb0">${brand.name}</td></tr>
<tr><td style="padding:6px 28px 0;font:700 25px/1.3 ${FONT};color:#16202c">Lanjut belajar, yuk</td></tr>${button}
<tr><td style="padding:10px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#eef2f8" style="background:#eef2f8;border-radius:10px;padding:14px;font:700 30px/1.2 Consolas,Menlo,monospace;letter-spacing:8px;color:#16202c">${code}</td></tr></table></td></tr>
<tr><td style="padding:16px 28px 26px;font:400 14px/1.6 ${FONT};color:#465263">Berlaku 10 menit dan hanya bisa dipakai sekali.</td></tr>
</table></td></tr>${fallback}
<tr><td style="padding:12px 12px 0;font:400 13px/1.6 ${FONT};color:#465263">Kalau kamu tidak meminta email ini, abaikan saja.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: `Masuk ke ${brand.name}`, text, html };
}
