/* global module */
(function exposeServiceWorkerCore(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.NihongoinSwCore = api;
})(typeof self !== "undefined" ? self : globalThis, function createServiceWorkerCore() {
  "use strict";

  const CACHE_VERSION = "v1";
  const CACHE_PREFIX = "nihongoin-";
  const CACHE_NAMES = Object.freeze({
    precache: `${CACHE_PREFIX}precache-${CACHE_VERSION}`,
    pages: `${CACHE_PREFIX}pages-${CACHE_VERSION}`,
    static: `${CACHE_PREFIX}static-${CACHE_VERSION}`,
    assets: `${CACHE_PREFIX}assets-${CACHE_VERSION}`,
    // Naikkan angkanya kalau isi MP3 berubah tanpa ganti nama berkas.
    audio: `${CACHE_PREFIX}audio-${CACHE_VERSION}-2`,
    content: `${CACHE_PREFIX}content-${CACHE_VERSION}`,
    writing: `${CACHE_PREFIX}goresan-${CACHE_VERSION}`,
  });
  const AUDIO_CACHE_LIMIT = 120;
  const ASSET_CACHE_LIMIT = 80;
  const STATIC_CACHE_LIMIT = 200;
  const CONTENT_CACHE_LIMIT = 6;
  const WRITING_CACHE_LIMIT = 60;
  const NAVIGATION_CACHE_DELAY_MS = 4000;

  const exactPagePaths = new Set([
    "/",
    "/latihan",
    "/latihan/sesi",
    "/ujian",
    "/aku",
    "/tentang",
    "/privasi",
  ]);

  function normalizedPathname(pathname) {
    if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
    return pathname;
  }

  function isApiPath(pathname) {
    const path = normalizedPathname(pathname);
    return path === "/api" || path.startsWith("/api/");
  }

  function isBlockedPagePath(pathname) {
    const path = normalizedPathname(pathname);
    return path === "/ujian/simulasi"
      || path.startsWith("/ujian/simulasi/")
      || path === "/masuk"
      || path.startsWith("/masuk/")
      || path === "/dev"
      || path.startsWith("/dev/");
  }

  function isAllowedPagePath(pathname) {
    const path = normalizedPathname(pathname);
    if (isApiPath(path) || isBlockedPagePath(path)) return false;
    return exactPagePaths.has(path) || path === "/belajar" || path.startsWith("/belajar/")
      || path === "/menulis" || /^\/menulis\/[a-z0-9-]+$/u.test(path);
  }

  function isMockMediaPath(pathname) {
    const path = normalizedPathname(pathname);
    return path === "/media/mock" || path.startsWith("/media/mock/");
  }

  function isAudioPath(pathname) {
    const path = normalizedPathname(pathname);
    return path.startsWith("/suara-soal/") || (path.startsWith("/media/") && !isMockMediaPath(path));
  }

  function isStaticPath(pathname) {
    return normalizedPathname(pathname).startsWith("/_next/static/");
  }

  function isExamContentPath(pathname) {
    return /^\/konten\/(?:n5|n4|n3|n2|n1|jft)\/?$/u.test(normalizedPathname(pathname));
  }

  /** Data goresan satu unit latihan menulis. */
  function isWritingDataPath(pathname) {
    return /^\/goresan\/[a-z0-9]+-\d{2}\.json$/u.test(pathname);
  }

  function isPublicAssetRequest(pathname, destination) {
    const path = normalizedPathname(pathname);
    if (isApiPath(path) || isBlockedPagePath(path) || path.startsWith("/media/")) return false;
    if (destination === "image" || destination === "font") return true;
    return /\.(?:png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf)$/iu.test(path);
  }

  function pageCacheKey(urlString) {
    const url = new URL(urlString);
    url.searchParams.delete("_rsc");
    url.hash = "";
    return url.href;
  }

  function responseDetails(response) {
    return {
      status: response.status,
      redirected: response.redirected,
      cacheControl: response.cacheControl || "",
      contentType: response.contentType || "",
      hasSetCookie: Boolean(response.hasSetCookie),
    };
  }

  function canCachePage(pathname, response, isRsc) {
    const details = responseDetails(response);
    if (isRsc || !isAllowedPagePath(pathname) || isBlockedPagePath(pathname)) return false;
    if (details.status !== 200 || details.redirected || details.hasSetCookie) return false;
    if (!details.contentType.toLocaleLowerCase("en-US").includes("text/html")) return false;
    // Rute di atas sudah diaudit sebagai HTML publik. Next bisa tetap memberi
    // no-store pada rute dinamis, jadi header itu sengaja tidak melarang cache.
    return true;
  }

  function canCacheResource(response) {
    const details = responseDetails(response);
    if (details.status !== 200 || details.redirected || details.hasSetCookie) return false;
    return !/(?:private|no-store)/iu.test(details.cacheControl);
  }

  function canCacheExamContent(pathname, response) {
    const details = responseDetails(response);
    return isExamContentPath(pathname)
      && details.contentType.toLocaleLowerCase("en-US").includes("application/json")
      && canCacheResource(response);
  }

  function canCacheWritingData(pathname, response) {
    const details = responseDetails(response);
    return isWritingDataPath(pathname)
      && details.contentType.toLocaleLowerCase("en-US").includes("application/json")
      && canCacheResource(response);
  }

  function parseByteRange(header, size) {
    if (!Number.isSafeInteger(size) || size < 0) throw new TypeError("Ukuran resource tidak valid");
    if (header === null || header.trim() === "") return { kind: "none" };
    const match = /^bytes=(\d*)-(\d*)$/u.exec(header.trim());
    if (!match || (!match[1] && !match[2])) return { kind: "invalid" };
    if (size === 0) return { kind: "unsatisfiable" };

    const first = match[1];
    const last = match[2];
    if (!first) {
      const suffixLength = Number(last);
      if (Number.isNaN(suffixLength) || suffixLength <= 0) return { kind: "unsatisfiable" };
      if (!Number.isSafeInteger(suffixLength)) return { kind: "range", start: 0, end: size - 1 };
      return {
        kind: "range",
        start: Math.max(size - suffixLength, 0),
        end: size - 1,
      };
    }

    const start = Number(first);
    if (!Number.isSafeInteger(start) || start < 0) return { kind: "unsatisfiable" };
    if (start >= size) return { kind: "unsatisfiable" };
    if (!last) return { kind: "range", start, end: size - 1 };

    const requestedEnd = Number(last);
    if (Number.isNaN(requestedEnd) || requestedEnd < start) return { kind: "invalid" };
    const end = Math.min(requestedEnd, size - 1);
    return { kind: "range", start, end };
  }

  function overflowKeys(keys, limit) {
    if (!Number.isInteger(limit) || limit < 0) throw new TypeError("Batas cache tidak valid");
    return keys.slice(0, Math.max(keys.length - limit, 0));
  }

  return Object.freeze({
    CACHE_VERSION,
    CACHE_PREFIX,
    CACHE_NAMES,
    AUDIO_CACHE_LIMIT,
    ASSET_CACHE_LIMIT,
    STATIC_CACHE_LIMIT,
    CONTENT_CACHE_LIMIT,
    WRITING_CACHE_LIMIT,
    NAVIGATION_CACHE_DELAY_MS,
    isApiPath,
    isBlockedPagePath,
    isAllowedPagePath,
    isMockMediaPath,
    isAudioPath,
    isStaticPath,
    isExamContentPath,
    isWritingDataPath,
    isPublicAssetRequest,
    isRscRequest(hasRscHeader, search) {
      return hasRscHeader || new URLSearchParams(search).has("_rsc");
    },
    pageCacheKey,
    canCachePage,
    canCacheResource,
    canCacheExamContent,
    canCacheWritingData,
    parseByteRange,
    overflowKeys,
  });
});
