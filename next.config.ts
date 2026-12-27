import type { NextConfig } from "next";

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
    "/api/mock/session": ["./content/mock/**/*", "./private/media/**/*"],
    "/api/mock/history": ["./content/mock/**/*"],
    "/api/mock/audio/[questionId]": ["./content/mock/**/*", "./private/media/**/*"],
    "/ujian": ["./content/mock/**/*", "./private/media/**/*"],
    "/ujian/simulasi": ["./content/mock/**/*", "./private/media/**/*"],
    "/belajar": ["./content/practice/**/*"],
    "/belajar/[exam]/[chapter]/[level]": ["./content/practice/**/*", "./content/lessons/**/*", "./content/stories/**/*"],
    "/belajar/[exam]/[chapter]/[level]/materi": ["./content/lessons/**/*"],
    "/konten/[exam]": ["./content/practice/**/*", "./content/lessons/**/*", "./content/stories/**/*"],
  },
  // Rekaman suara soal ada di R2. Alamat r2.dev diblokir sebagian penyedia internet,
  // jadi browser memintanya lewat alamat situs ini sendiri.
  async rewrites() {
    return [
      {
        source: "/suara-soal/v1/:file([0-9a-f]{14}\\.mp3)",
        destination: "https://pub-5920f2b4244545b48682de606814731d.r2.dev/suara-soal/v1/:file",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
};

export default nextConfig;
