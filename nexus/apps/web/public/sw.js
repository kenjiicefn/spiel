/* Nexus Service Worker.
 * - App-Shell-Cache: nur Offline-Seite, Symbole, Manifest und die unveränderlichen, gehashten Build-Dateien unter /assets/.
 * - NIE gecacht: /api, /mcp, /socket.io, /livekit, Downloads, Uploads, Anmeldung – diese Anfragen gehen unverändert ans Netz.
 * - Seitenaufrufe (Navigation): Netz zuerst, bei Ausfall die Offline-Seite.
 * - Version: bei jeder Änderung an dieser Datei CACHE_VERSION erhöhen; beim Aktivieren werden alte Caches gelöscht.
 *   Ein neuer Worker wartet, bis die Person "Neu laden" wählt (kein Wechsel mitten in der Arbeit).
 * - Web-Push: zeigt nur Titel und Typ an (der Server sendet keine Inhalte).
 */
const CACHE_VERSION = "v1";
const SHELL = `nexus-shell-${CACHE_VERSION}`;
const ASSETS = `nexus-assets-${CACHE_VERSION}`;
const MAX_ASSETS = 120;
const PRECACHE = ["/offline.html", "/logo.svg", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/badge-72.png"];
const NEVER = /^\/(api|mcp|socket\.io|livekit|downloads|uploads|invite)(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" })))).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("nexus-") && k !== SHELL && k !== ASSETS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING" || event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "VERSION") event.source?.postMessage({ type: "VERSION", version: CACHE_VERSION });
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ASSETS; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || NEVER.test(url.pathname)) return;
  if (req.headers.has("range") || req.headers.has("authorization")) return;

  // Seitenaufrufe: Netz zuerst, sonst Offline-Seite (index.html wird bewusst nicht gecacht)
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(async () => (await caches.match("/offline.html")) ?? new Response("Offline", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } })));
    return;
  }
  // Gehashte Build-Dateien: Cache zuerst (Inhalt ändert sich nie unter gleichem Namen)
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSETS);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.status === 200 && res.type === "basic" && !res.headers.has("set-cookie") && !/no-store/i.test(res.headers.get("cache-control") ?? "")) {
        cache.put(req, res.clone()).then(() => trim(cache)).catch(() => {});
      }
      return res;
    })());
    return;
  }
  // Symbole/Manifest: Cache zuerst, im Hintergrund auffrischen
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req);
      const net = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
      return hit ?? (await net) ?? Response.error();
    })());
  }
  // alles andere: unverändert ans Netz
});

// ---------------------------------------------------------------- Web-Push
const TYPE_TEXT = {
  mention: "Erwähnung", assignment: "Zuweisung", due: "Fälligkeit", reminder: "Erinnerung", invite: "Einladung", rsvp: "Zu- oder Absage",
  approval: "Freigabe", invoice: "Rechnung", system: "Hinweis", digest: "Tageszusammenfassung",
};

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = {}; }
  const title = typeof d.title === "string" && d.title ? d.title.slice(0, 100) : "Nexus";
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Ist Nexus gerade sichtbar im Vordergrund, übernimmt die App selbst (Glocke, Ton) – keine doppelte Systemmeldung
    if (wins.some((w) => w.visibilityState === "visible" && w.focused)) { wins.forEach((w) => w.postMessage({ type: "push", id: d.id, kind: d.type })); return; }
    await self.registration.showNotification(title, {
      body: TYPE_TEXT[d.type] ?? "Neue Benachrichtigung",
      tag: typeof d.tag === "string" ? d.tag.slice(0, 60) : "nexus",
      renotify: true,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      data: { id: typeof d.id === "string" ? d.id.slice(0, 60) : "", kind: d.type ?? "" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = event.notification.data?.id ?? "";
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const w = wins.find((x) => "focus" in x);
    if (w) { await w.focus(); w.postMessage({ type: "open-notification", id }); return; }
    await self.clients.openWindow(id && id !== "test" ? `/#nx-notification=${encodeURIComponent(id)}` : "/");
  })());
});

// Der Browser hat das Abo erneuert oder verloren: neu anmelden (Sitzungs-Cookie genügt) – falls nicht möglich, erkennt die App es beim nächsten Start.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    try {
      const k = await (await fetch("/api/notifications/push/key", { credentials: "include" })).json();
      if (!k.publicKey) return;
      const pad = "=".repeat((4 - (k.publicKey.length % 4)) % 4);
      const raw = atob((k.publicKey + pad).replace(/-/g, "+").replace(/_/g, "/"));
      const key = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      const sub = event.newSubscription ?? (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      await fetch("/api/notifications/push/subscribe", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), label: "Gerät (erneuert)" }) });
    } catch { /* beim nächsten App-Start erneut versuchen */ }
  })());
});
