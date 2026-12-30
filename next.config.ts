import type { NextConfig } from "next";

// Halaman hanya boleh memuat isi dari alamat situs ini. Mode development butuh izin tambahan untuk muat ulang otomatis.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy }] : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: [
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
  ],
  serverExternalPackages: ["postgres", "@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/api/*": ["./db/migrations/*.sql"],
    "/api/mock/session": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*", "./private/media/**/*"],
    "/api/mock/history": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*"],
    "/api/account/export": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*"],
    "/api/mock/audio/[questionId]": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*", "./private/media/**/*"],
    "/ujian": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*", "./private/media/**/*"],
    "/ujian/simulasi": ["./content/mock/**/*", "./content/practice/**/*", "./content/suara/**/*", "./private/media/**/*"],
    "/belajar": ["./content/practice/**/*"],
    "/belajar/[exam]/[chapter]/[level]": ["./content/practice/**/*", "./content/lessons/**/*", "./content/stories/**/*"],
    "/belajar/[exam]/[chapter]/[level]/materi": ["./content/lessons/**/*"],
    "/konten/[exam]": ["./content/practice/**/*", "./content/lessons/**/*", "./content/stories/**/*"],
  },
  // Rekaman suara soal ada di R2. Browser memintanya lewat alamat situs ini
  // supaya tidak kena blokir penyedia internet.
  async rewrites() {
    return [
      {
        source: "/suara-soal/v1/:file([0-9a-f]{14}\\.mp3)",
        destination: "https://files.wyna.dev/nihongoin/suara-soal/v1/:file",
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
};

export default nextConfig;
