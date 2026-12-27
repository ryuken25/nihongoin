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
    "/api/mock/session": ["./content/mock/**/*"],
    "/api/mock/history": ["./content/mock/**/*"],
    "/api/mock/audio/[questionId]": ["./content/mock/**/*", "./private/media/**/*"],
    "/ujian": ["./content/mock/**/*"],
    "/ujian/simulasi": ["./content/mock/**/*"],
    "/": ["./content/practice/**/*"],
    "/belajar": ["./content/practice/**/*"],
    "/latihan": ["./content/practice/**/*"],
    "/latihan/sesi": ["./content/practice/**/*"],
    "/aku": ["./content/practice/**/*"],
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
