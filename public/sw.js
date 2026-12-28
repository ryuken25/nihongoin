/* global importScripts */
importScripts("/sw-core.js");

const core = self.NihongoinSwCore;
const OFFLINE_URL = "/offline";
const OFFLINE_IMAGE_URL = "/lulu/offline.webp";
const writeQueues = new Map();

function detailsFromResponse(response) {
  return {
    status: response.status,
    redirected: response.redirected,
    cacheControl: response.headers.get("cache-control") || "",
    contentType: response.headers.get("content-type") || "",
    hasSetCookie: response.headers.has("set-cookie"),
  };
}

async function enqueueCacheWrite(cacheName, operation) {
  const previous = writeQueues.get(cacheName) || Promise.resolve();
  const current = previous.catch(() => undefined).then(operation);
  writeQueues.set(cacheName, current);
  try {
    return await current;
  } finally {
    if (writeQueues.get(cacheName) === current) writeQueues.delete(cacheName);
  }
}

async function putWithLimit(cacheName, key, response, limit) {
  await enqueueCacheWrite(cacheName, async () => {
    const cache = await caches.open(cacheName);
    // Hapus lalu masukkan lagi supaya urutan cache menjadi urutan pakai terakhir.
    await cache.delete(key);
    await cache.put(key, response);
    const keys = await cache.keys();
    const overflow = core.overflowKeys(keys.map((entry) => entry.url), limit);
    await Promise.all(overflow.map((entry) => cache.delete(entry)));
  });
}

async function successfulFetch(request) {
  const response = await fetch(request);
  if (response.status !== 200 || response.redirected) {
    throw new Error(`Precache gagal untuk ${request.url}`);
  }
  return response;
}

async function precacheOffline() {
  const cache = await caches.open(core.CACHE_NAMES.precache);
  const offlineResponse = await successfulFetch(new Request(OFFLINE_URL, { cache: "no-store" }));
  const html = await offlineResponse.clone().text();
  await cache.put(OFFLINE_URL, offlineResponse);

  const imageResponse = await successfulFetch(new Request(OFFLINE_IMAGE_URL));
  await cache.put(OFFLINE_IMAGE_URL, imageResponse);

  const assetUrls = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/gu)) {
    const url = new URL(match[1].replace(/&amp;/gu, "&"), self.location.origin);
    if (url.origin === self.location.origin
      && core.isStaticPath(url.pathname)
      && /\.(?:css|js)$/u.test(url.pathname)) {
      assetUrls.add(url.href);
    }
  }

  await Promise.all([...assetUrls].map(async (url) => {
    const response = await successfulFetch(new Request(url));
    await cache.put(url, response);
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheOffline().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const currentCaches = new Set(Object.values(core.CACHE_NAMES));
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith(core.CACHE_PREFIX) && !currentCaches.has(name))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Penyimpanan HP bisa penuh. Halaman tetap harus tampil walau salinannya gagal disimpan.
function saveInBackground(event, operation) {
  event.waitUntil(Promise.resolve().then(operation).catch(() => undefined));
}

async function cacheVisitedPage(event, request, url) {
  const response = await fetch(request);
  if (core.canCachePage(url.pathname, detailsFromResponse(response), false)) {
    const copy = response.clone();
    saveInBackground(event, async () => {
      const cache = await caches.open(core.CACHE_NAMES.pages);
      await cache.put(core.pageCacheKey(url.href), copy);
    });
  }
  return response;
}

async function offlineResponse() {
  const cache = await caches.open(core.CACHE_NAMES.precache);
  return cache.match(OFFLINE_URL);
}

async function handleNavigation(event, request) {
  const url = new URL(request.url);
  const network = cacheVisitedPage(event, request, url);
  // Kalau salinan lama dipakai dulu, unduhan ini tetap diselesaikan supaya kunjungan berikutnya memakai versi baru.
  event.waitUntil(network.then(() => undefined, () => undefined));
  let timeoutId;
  const cacheDelay = new Promise((resolve) => {
    timeoutId = setTimeout(() => resolve(null), core.NAVIGATION_CACHE_DELAY_MS);
  });
  const cachedPage = async () => {
    const pages = await caches.open(core.CACHE_NAMES.pages);
    return pages.match(core.pageCacheKey(url.href));
  };

  try {
    const response = await Promise.race([network, cacheDelay]);
    if (response) return response;

    const cached = await cachedPage();
    if (cached) return cached;
    // Tanpa salinan, jaringan tetap ditunggu sampai berhasil atau benar-benar gagal.
    return await network;
  } catch {
    const cached = await cachedPage();
    if (cached) return cached;
    const offline = await offlineResponse();
    return offline || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function warmVisitedHtml(event, url) {
  const request = new Request(core.pageCacheKey(url.href), {
    headers: { Accept: "text/html" },
    credentials: "same-origin",
    cache: "no-store",
  });
  await cacheVisitedPage(event, request, url);
}

async function handleRsc(event, url) {
  // Tidak ada fallback HTML atau RSC di sini. Kegagalan sengaja diteruskan agar
  // Next melakukan navigasi penuh, yang kemudian ditangani handleNavigation.
  const response = await fetch(event.request);
  if (response.status === 200
    && !response.redirected
    && !event.request.headers.has("next-router-prefetch")
    && core.isAllowedPagePath(url.pathname)) {
    event.waitUntil(warmVisitedHtml(event, url).catch(() => undefined));
  }
  return response;
}

async function cacheFirst(event, request, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const precache = await caches.open(core.CACHE_NAMES.precache);
  const precached = await precache.match(request);
  if (precached) return precached;

  const response = await fetch(request);
  if (core.canCacheResource(detailsFromResponse(response))) {
    const copy = response.clone();
    saveInBackground(event, () => limit
      ? putWithLimit(cacheName, request.url, copy, limit)
      : cache.put(request, copy));
  }
  return response;
}

/** Selalu coba versi terbaru dulu. Salinan hanya dipakai saat internet putus. */
async function networkFirst(event, request, cacheName, limit, allowed) {
  try {
    const response = await fetch(request);
    if (allowed(detailsFromResponse(response))) {
      const copy = response.clone();
      saveInBackground(event, () => putWithLimit(cacheName, request.url, copy, limit));
    }
    return response;
  } catch (error) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request.url);
    if (cached) return cached;
    throw error;
  }
}

function audioHeaders(source) {
  const headers = new Headers();
  for (const name of ["content-type", "cache-control", "etag", "last-modified"]) {
    const value = source.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("Accept-Ranges", "bytes");
  return headers;
}

async function handleAudio(event, request, url) {
  url.hash = "";
  const key = url.href;
  const cache = await caches.open(core.CACHE_NAMES.audio);
  let fullResponse = await cache.match(key);

  if (!fullResponse) {
    const fullRequest = new Request(key, {
      headers: { Accept: "audio/*" },
      credentials: "same-origin",
    });
    const networkResponse = await fetch(fullRequest);
    if (core.canCacheResource(detailsFromResponse(networkResponse))) {
      const copy = networkResponse.clone();
      saveInBackground(event, () => putWithLimit(core.CACHE_NAMES.audio, key, copy, core.AUDIO_CACHE_LIMIT));
    }
    fullResponse = networkResponse;
  }

  if (fullResponse.status !== 200 || fullResponse.redirected) return fullResponse;
  const rangeHeader = request.headers.get("range");
  if (rangeHeader === null) return fullResponse;

  const buffer = await fullResponse.arrayBuffer();
  const range = core.parseByteRange(rangeHeader, buffer.byteLength);
  if (range.kind === "unsatisfiable") {
    return new Response(null, {
      status: 416,
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes */${buffer.byteLength}`,
      },
    });
  }

  const headers = audioHeaders(fullResponse);
  if (range.kind === "none" || range.kind === "invalid") {
    headers.set("Content-Length", String(buffer.byteLength));
    return new Response(buffer, { status: 200, headers });
  }

  const body = buffer.slice(range.start, range.end + 1);
  headers.set("Content-Length", String(body.byteLength));
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${buffer.byteLength}`);
  return new Response(body, { status: 206, headers });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (core.isApiPath(url.pathname) || core.isMockMediaPath(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event, request));
    return;
  }

  if (core.isRscRequest(request.headers.has("rsc"), url.search)) {
    if (core.isAllowedPagePath(url.pathname)) {
      event.respondWith(handleRsc(event, url));
    }
    return;
  }

  if (core.isAudioPath(url.pathname)) {
    event.respondWith(handleAudio(event, request, url));
    return;
  }

  if (core.isExamContentPath(url.pathname)) {
    event.respondWith(networkFirst(event, request, core.CACHE_NAMES.content, core.CONTENT_CACHE_LIMIT, (details) => core.canCacheExamContent(url.pathname, details)));
    return;
  }

  if (core.isWritingDataPath(url.pathname)) {
    event.respondWith(networkFirst(event, request, core.CACHE_NAMES.writing, core.WRITING_CACHE_LIMIT, (details) => core.canCacheWritingData(url.pathname, details)));
    return;
  }

  if (request.destination === "font" || core.isPublicAssetRequest(url.pathname, request.destination)) {
    event.respondWith(cacheFirst(event, request, core.CACHE_NAMES.assets, core.ASSET_CACHE_LIMIT));
    return;
  }

  if (core.isStaticPath(url.pathname)) {
    event.respondWith(cacheFirst(event, request, core.CACHE_NAMES.static, core.STATIC_CACHE_LIMIT));
  }
});
