// Cache only the offline reader. Never cache authenticated navigation or API responses.
const name = "zhiji-reader-2";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await Promise.all(
        ["/offline.html", "/offline.js", "/favicon.svg"].map(async (url) => {
          const r = await fetch(url, { cache: "no-store" });
          if (!r.ok) throw new Error("Reader unavailable");
          // Hosts may canonicalize /offline.html to /offline. Only retain the
          // known standalone document and discard any network redirect metadata.
          if (url === "/offline.html") {
            const target = new URL(r.url);
            if (
              target.origin !== self.location.origin ||
              !["/offline.html", "/offline", "/offline/"].includes(
                target.pathname,
              )
            )
              throw new Error("Unexpected reader path");
            const html = await r.text();
            if (!html.includes('src="/offline.js"'))
              throw new Error("Invalid reader");
            return cache.put(
              url,
              new Response(html, {
                headers: { "Content-Type": "text/html; charset=utf-8" },
              }),
            );
          }
          if (r.redirected) throw new Error("Asset unavailable");
          return cache.put(url, r);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("zhiji-reader-") && key !== name)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request;
  const url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  const home = r.mode === "navigate" && url.pathname === "/";
  if (!home && !["/offline.js", "/favicon.svg"].includes(url.pathname)) return;
  event.respondWith(
    fetch(r).catch(async () => {
      const reader = await caches.open(name);
      return (
        (await reader.match(home ? "/offline.html" : url.pathname)) ||
        Response.error()
      );
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const target =
        event.notification.data?.open === "ranks"
          ? "ranks"
          : event.notification.data?.open === "brief"
            ? "brief"
            : "news";
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const app = windows.find(
        (client) => new URL(client.url).pathname === "/",
      );
      if (app) {
        await app.focus();
        app.postMessage({ type: "zhiji-" + target });
        return;
      }
      await self.clients.openWindow("/#" + target);
    })(),
  );
});
