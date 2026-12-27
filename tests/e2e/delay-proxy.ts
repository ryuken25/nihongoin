import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

const DELAY_PARAM = "__pwa_delay";
const skippedRequestHeaders = new Set(["connection", "content-length", "host", "keep-alive", "transfer-encoding"]);
const skippedResponseHeaders = new Set(["connection", "content-encoding", "content-length", "keep-alive", "transfer-encoding"]);

export interface DelayProxy {
  origin: string;
  close: () => Promise<void>;
}

/** Proxy test agar latency juga mengenai fetch yang dibuat oleh service worker. */
export async function startDelayProxy(targetOrigin: string): Promise<DelayProxy> {
  const server = createServer((request, response) => {
    void (async () => {
      const controller = new AbortController();
      const abort = () => controller.abort();
      const abortIncompleteResponse = () => {
        if (!response.writableEnded) abort();
      };
      request.once("aborted", abort);
      response.once("close", abortIncompleteResponse);

      try {
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405).end();
          return;
        }
        const target = new URL(request.url ?? "/", targetOrigin);
        const delayMs = Math.max(Number(target.searchParams.get(DELAY_PARAM)) || 0, 0);
        target.searchParams.delete(DELAY_PARAM);
        if (delayMs > 0) await delay(delayMs, undefined, { signal: controller.signal });

        const headers = new Headers();
        for (const [name, value] of Object.entries(request.headers)) {
          if (value === undefined || skippedRequestHeaders.has(name)) continue;
          headers.set(name, Array.isArray(value) ? value.join(", ") : value);
        }
        const upstream = await fetch(target, {
          method: request.method,
          headers,
          redirect: "manual",
          signal: controller.signal,
        });
        const responseHeaders: Record<string, string> = {};
        upstream.headers.forEach((value, name) => {
          if (!skippedResponseHeaders.has(name)) responseHeaders[name] = value;
        });
        const body = request.method === "HEAD" ? null : Buffer.from(await upstream.arrayBuffer());
        if (body) responseHeaders["content-length"] = String(body.byteLength);
        response.writeHead(upstream.status, responseHeaders);
        response.end(body);
      } catch {
        if (controller.signal.aborted) {
          if (!response.destroyed) response.destroy();
        } else if (!response.headersSent) {
          response.writeHead(502).end();
        } else {
          response.destroy();
        }
      } finally {
        request.off("aborted", abort);
        response.off("close", abortIncompleteResponse);
      }
    })();
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
        server.closeAllConnections();
      });
    },
  };
}
