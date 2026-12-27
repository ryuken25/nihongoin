import { expect, test, type Page } from "@playwright/test";

import type { GuestState } from "@/lib/guest";
import { startDelayProxy } from "./delay-proxy";
import { answerAndContinue, startBasicOnboarding, waitForProgressSaved } from "./helpers";

interface CacheEntry {
  cacheName: string;
  url: string;
}

async function cacheEntries(page: Page): Promise<CacheEntry[]> {
  return page.evaluate(async () => {
    const entries: { cacheName: string; url: string }[] = [];
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName);
      for (const request of await cache.keys()) entries.push({ cacheName, url: request.url });
    }
    return entries;
  });
}

async function waitForServiceWorker(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active && navigator.serviceWorker.controller);
  })).toBe(true);
}

async function expectCachedPage(page: Page, pathname: string) {
  await expect.poll(async () => {
    const entries = await cacheEntries(page);
    return entries.some((entry) => new URL(entry.url).pathname === pathname);
  }).toBe(true);
}

async function readGuestProgress(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nihongoin-guest", 2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("guest")) request.result.createObjectStore("guest");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const request = database.transaction("guest", "readonly").objectStore("guest").get("state");
    const state = await new Promise<GuestState | undefined>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result as GuestState | undefined);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return {
      activeSession: state?.activeSession?.id ?? null,
      completed: state?.completedSessions.map((session) => ({ total: session.total, firstPractice: session.firstPractice })) ?? [],
      attemptCount: state?.practiceAttempts.length ?? 0,
    };
  });
}

async function expectNoPrivateCache(page: Page) {
  const entries = await cacheEntries(page);
  const forbidden = entries.filter((entry) => {
    const pathname = new URL(entry.url).pathname;
    return pathname.startsWith("/api/") || pathname.startsWith("/ujian/simulasi");
  });
  expect(forbidden).toEqual([]);
}

test("manifest, ikon, dan service worker production siap dipasang", async ({ page, request }) => {
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json() as {
    name: string;
    short_name: string;
    lang: string;
    id: string;
    start_url: string;
    scope: string;
    display: string;
    theme_color: string;
    background_color: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };
  expect(manifest).toMatchObject({
    name: "Nihongoin",
    short_name: "Nihongoin",
    lang: "id",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#1f4fb0",
    background_color: "#f7f8fa",
  });
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192", purpose: "any" }),
    expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512", purpose: "any" }),
    expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512", purpose: "maskable" }),
  ]));

  for (const size of [192, 512]) {
    const response = await request.get(`/icons/icon-${size}.png`);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/png");
    const body = await response.body();
    expect(body.readUInt32BE(16)).toBe(size);
    expect(body.readUInt32BE(20)).toBe(size);
  }

  const workerResponse = await request.get("/sw.js");
  expect(workerResponse.ok()).toBe(true);
  expect(workerResponse.headers()["cache-control"]).toContain("no-cache");
  await page.goto("/offline");
  await waitForServiceWorker(page);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1f4fb0");
  await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Nihongoin");
});

test("sesi yang pernah dibuka bisa dimuat ulang dan diselesaikan offline", async ({ page, context }) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  await startBasicOnboarding(page);
  await expectCachedPage(page, "/latihan/sesi");
  await expect.poll(async () => (await readGuestProgress(page)).activeSession).not.toBeNull();
  await waitForProgressSaved(page);

  await page.evaluate(async () => {
    await fetch("/api/auth/session", { cache: "no-store" }).then((response) => response.json());
    await fetch("/ujian/simulasi?_rsc=pwa-cache-check", { headers: { RSC: "1" } }).then((response) => response.text());
  });
  await expectNoPrivateCache(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Cek jawaban" })).toBeVisible();
  for (let index = 0; index < 5; index += 1) await answerAndContinue(page);
  await expect(page.locator("[data-session-result]")).toBeVisible();
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect.poll(async () => (await readGuestProgress(page)).completed).toEqual([{ total: 5, firstPractice: true }]);
  expect((await readGuestProgress(page)).activeSession).toBeNull();
  expect((await readGuestProgress(page)).attemptCount).toBe(5);
  await expectNoPrivateCache(page);

  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setScriptExecutionDisabled", { value: true });
  await page.goto("/tentang");
  await expect(page.getByRole("heading", { name: "Kamu sedang offline" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Coba lagi" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Buka Belajar" })).toHaveAttribute("href", "/belajar");
  await expect(page.locator('img[src="/lulu/offline.webp"]')).toBeVisible();
  await expect.poll(() => page.locator('img[src="/lulu/offline.webp"]').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
});

test("navigasi lambat menunggu jaringan tanpa salinan dan memakai salinan yang tersedia", async ({ page }) => {
  const targetOrigin = new URL(test.info().project.use.baseURL as string).origin;
  const proxy = await startDelayProxy(targetOrigin);
  try {
    await page.goto(`${proxy.origin}/`);
    await waitForServiceWorker(page);
    const slowUrl = `${proxy.origin}/tentang?__pwa_delay=6000`;

    const firstStartedAt = Date.now();
    await page.goto(slowUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    expect(Date.now() - firstStartedAt).toBeGreaterThanOrEqual(5000);
    await expect(page.getByRole("heading", { name: "Tentang Nihongoin" })).toBeVisible();

    await page.goto(`${proxy.origin}/`);
    const cachedStartedAt = Date.now();
    await page.goto(slowUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    expect(Date.now() - cachedStartedAt).toBeLessThan(5500);
    await expect(page.getByRole("heading", { name: "Tentang Nihongoin" })).toBeVisible();
  } finally {
    await proxy.close();
  }
});

test("Coba lagi membuka URL asli setelah koneksi kembali tanpa JavaScript", async ({ page, context }) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  await context.setOffline(true);
  await page.goto("/tentang?sumber=pwa", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Kamu sedang offline" })).toBeVisible();

  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setScriptExecutionDisabled", { value: true });
  await context.setOffline(false);
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page).toHaveURL(/\/tentang\??.*$/u);
  expect(new URL(page.url()).pathname).toBe("/tentang");
  await expect(page.getByRole("heading", { name: "Tentang Nihongoin" })).toBeVisible();
});

test("audio baru dicache setelah diputar dan potongan Range tetap benar offline", async ({ page, context }) => {
  await page.goto("/");
  await waitForServiceWorker(page);
  await startBasicOnboarding(page);
  for (let index = 0; index < 4; index += 1) await answerAndContinue(page);

  await expect(page.locator("[data-question-id='n5-draft-016']")).toBeVisible();
  const audio = page.locator('audio[src="/media/n5/n5-draft-016.mp3"]');
  await expect(audio).toHaveAttribute("preload", "none");
  expect((await cacheEntries(page)).filter((entry) => new URL(entry.url).pathname.startsWith("/media/"))).toEqual([]);

  await page.getByRole("button", { name: /Putar audio/ }).click();
  await expect.poll(async () => {
    const entries = await cacheEntries(page);
    return entries.filter((entry) => new URL(entry.url).pathname.startsWith("/media/")).map((entry) => new URL(entry.url).pathname);
  }).toEqual(["/media/n5/n5-draft-016.mp3"]);
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.readyState)).toBeGreaterThan(0);

  await context.setOffline(true);
  const range = await page.evaluate(async () => {
    const response = await fetch("/media/n5/n5-draft-016.mp3", { headers: { Range: "bytes=0-9" } });
    return {
      status: response.status,
      contentRange: response.headers.get("content-range"),
      contentLength: response.headers.get("content-length"),
      bytes: (await response.arrayBuffer()).byteLength,
    };
  });
  expect(range).toEqual({
    status: 206,
    contentRange: expect.stringMatching(/^bytes 0-9\/\d+$/u),
    contentLength: "10",
    bytes: 10,
  });
  await expectNoPrivateCache(page);
});
