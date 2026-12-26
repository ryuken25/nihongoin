import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
};

export default nextConfig;
