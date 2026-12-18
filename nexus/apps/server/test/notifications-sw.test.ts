// Prüft die Logik des Service Workers (apps/web/public/sw.js) in einer simulierten Umgebung.
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const code = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../web/public/sw.js"), "utf8");

function setup(opts: { wins?: any[]; net?: (req: Request) => Promise<Response> } = {}) {
  const handlers: Record<string, (e: any) => void> = {};
  const stores = new Map<string, Map<string, Response>>();
  const mkCache = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
    return {
      match: async (r: Request | string) => m.get(typeof r === "string" ? new URL(r, "http://app.test").pathname : new URL(r.url).pathname)?.clone(),
      put: async (r: Request, res: Response) => { m.set(new URL(r.url).pathname, res); },
      keys: async () => [...m.keys()].map((k) => new Request("http://app.test" + k)),
      delete: async (r: Request) => m.delete(new URL(r.url).pathname),
      addAll: async (rs: Request[]) => { for (const r of rs) m.set(new URL(r.url).pathname, new Response("cached " + new URL(r.url).pathname)); },
    };
  };
  const caches = {
    open: async (n: string) => mkCache(n),
    keys: async () => [...stores.keys()],
    delete: async (n: string) => stores.delete(n),
    match: async (r: string) => { for (const n of stores.keys()) { const h = await mkCache(n).match(r); if (h) return h; } return undefined; },
  };
  const shown: any[] = [];
  const opened: string[] = [];
  const wins = opts.wins ?? [];
  const self: any = {
    addEventListener: (t: string, f: any) => { handlers[t] = f; },
    location: { origin: "http://app.test" },
    registration: { showNotification: async (title: string, o: any) => { shown.push({ title, ...o }); }, pushManager: {} },
    clients: { matchAll: async () => wins, claim: async () => {}, openWindow: async (u: string) => { opened.push(u); } },
    skipWaiting: vi.fn(),
  };
  const basic = (r: Response) => { Object.defineProperty(r, "type", { value: "basic" }); return r; };
  const network = vi.fn(async (req: Request) => basic(await (opts.net ?? (async () => new Response("net", { status: 200 })))(req)));
  // Request wie im Browser: relative URLs gegen die App-Adresse auflösen
  class AppRequest extends Request { constructor(u: any, i?: any) { super(typeof u === "string" ? new URL(u, "http://app.test").toString() : u, i); } }
  vm.runInNewContext(code, { self, caches, Request: AppRequest, Response, URL, fetch: network, Promise, console, atob });
  const fetchEvent = (url: string, init: { method?: string; mode?: string } = {}) => {
    const req = new Request("http://app.test" + url, { method: init.method ?? "GET" });
    Object.defineProperty(req, "mode", { value: init.mode ?? "cors" });
    let responded: Promise<Response> | null = null;
    handlers.fetch({ request: req, respondWith: (p: Promise<Response>) => { responded = Promise.resolve(p); } });
    return responded as Promise<Response> | null;
  };
  const waitEvent = async (type: string, e: any) => { let p: Promise<unknown> = Promise.resolve(); handlers[type]({ ...e, waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; };
  return { handlers, stores, caches, shown, opened, network, fetchEvent, waitEvent, self };
}

describe("Service Worker: Caching", () => {
  it("fasst API, Socket, MCP, LiveKit, Downloads und Nicht-GET nie an", () => {
    const s = setup();
    for (const u of ["/api/me", "/api/notifications?limit=5", "/socket.io/?EIO=4", "/mcp", "/livekit/x", "/downloads/app.exe", "/uploads/a.png", "/api/auth/login"]) expect(s.fetchEvent(u), u).toBeNull();
    expect(s.fetchEvent("/api/me", { method: "POST" })).toBeNull();
    expect(s.fetchEvent("/assets/x.js", { method: "POST" })).toBeNull();
    expect(s.network).not.toHaveBeenCalled();
  });
  it("cached gehashte Build-Dateien (Cache zuerst) und nur diese", async () => {
    const s = setup();
    const r1 = await s.fetchEvent("/assets/index-abc123.js", { mode: "no-cors" })!;
    expect(await r1.text()).toBe("net");
    await new Promise((r) => setTimeout(r, 10));
    expect(s.network).toHaveBeenCalledTimes(1);
    const r2 = await s.fetchEvent("/assets/index-abc123.js")!;
    expect(await r2.text()).toBe("net");
    expect(s.network).toHaveBeenCalledTimes(1); // aus dem Cache
    expect(s.fetchEvent("/src/main.tsx")).toBeNull(); // Dev-Module nicht
    expect(s.fetchEvent("/some/page.json")).toBeNull();
  });
  it("cached keine Antworten mit no-store oder Fehlerstatus", async () => {
    const s = setup({ net: async (req) => new URL(req.url).pathname.includes("nostore") ? new Response("x", { headers: { "cache-control": "no-store" } }) : new Response("err", { status: 500 }) });
    await s.fetchEvent("/assets/nostore.js")!; await s.fetchEvent("/assets/broken.js")!;
    await new Promise((r) => setTimeout(r, 10));
    const assets = [...s.stores.entries()].find(([n]) => n.startsWith("nexus-assets"))?.[1];
    expect(assets?.size ?? 0).toBe(0);
  });
  it("zeigt bei Seitenaufruf ohne Netz die Offline-Seite", async () => {
    const s = setup({ net: async () => { throw new TypeError("offline"); } });
    await s.waitEvent("install", {});
    const res = await s.fetchEvent("/", { mode: "navigate" })!;
    expect(await res.text()).toContain("cached /offline.html");
    // mit Netz: normale Antwort, index.html wird nicht gecacht
    const s2 = setup();
    expect(await (await s2.fetchEvent("/", { mode: "navigate" })!).text()).toBe("net");
  });
  it("räumt beim Aktivieren nur alte Nexus-Caches ab", async () => {
    const s = setup();
    await s.caches.open("nexus-shell-v0"); await s.caches.open("nexus-assets-v0"); await s.caches.open("nexus-shell-v1"); await s.caches.open("fremd");
    await s.waitEvent("activate", {});
    expect(await s.caches.keys()).toEqual(expect.arrayContaining(["nexus-shell-v1", "fremd"]));
    expect(await s.caches.keys()).not.toContain("nexus-shell-v0");
    expect(await s.caches.keys()).not.toContain("nexus-assets-v0");
  });
  it("wechselt erst nach Aufforderung zur neuen Version", () => {
    const s = setup();
    expect(s.self.skipWaiting).not.toHaveBeenCalled(); // kein automatisches skipWaiting beim Installieren
    s.handlers.message({ data: "SKIP_WAITING" });
    expect(s.self.skipWaiting).toHaveBeenCalledTimes(1);
  });
});

describe("Service Worker: Push", () => {
  const pushEvent = (data: unknown) => ({ data: { json: () => data } });
  it("zeigt nur Titel und Typ", async () => {
    const s = setup();
    await s.waitEvent("push", pushEvent({ id: "n1", type: "mention", title: "Ben hat dich erwähnt", tag: "nx-mention", body: "GEHEIM", secret: "x" }));
    expect(s.shown).toHaveLength(1);
    expect(s.shown[0].title).toBe("Ben hat dich erwähnt");
    expect(s.shown[0].body).toBe("Erwähnung");
    expect(JSON.stringify(s.shown[0])).not.toContain("GEHEIM");
    expect(s.shown[0].data).toEqual({ id: "n1", kind: "mention" });
  });
  it("übernimmt nicht doppelt, wenn Nexus sichtbar im Vordergrund ist", async () => {
    const postMessage = vi.fn();
    const s = setup({ wins: [{ visibilityState: "visible", focused: true, postMessage }] });
    await s.waitEvent("push", pushEvent({ id: "n2", type: "due", title: "Fällig" }));
    expect(s.shown).toHaveLength(0);
    expect(postMessage).toHaveBeenCalledWith({ type: "push", id: "n2", kind: "due" });
  });
  it("übersteht kaputte Nutzdaten", async () => {
    const s = setup();
    await s.waitEvent("push", { data: { json: () => { throw new Error("kaputt"); } } });
    await s.waitEvent("push", { data: null });
    expect(s.shown.map((x) => x.title)).toEqual(["Nexus", "Nexus"]);
  });
  it("Klick: fokussiert offenes Fenster oder öffnet Nexus mit Sprungmarke", async () => {
    const focus = vi.fn(async () => {}), postMessage = vi.fn();
    const s = setup({ wins: [{ focus, postMessage }] });
    const close = vi.fn();
    await s.waitEvent("notificationclick", { notification: { close, data: { id: "n3" } } });
    expect(close).toHaveBeenCalled(); expect(focus).toHaveBeenCalled();
    expect(postMessage).toHaveBeenCalledWith({ type: "open-notification", id: "n3" });
    const s2 = setup();
    await s2.waitEvent("notificationclick", { notification: { close() {}, data: { id: "n 4/x" } } });
    expect(s2.opened).toEqual(["/#nx-notification=n%204%2Fx"]);
    const s3 = setup();
    await s3.waitEvent("notificationclick", { notification: { close() {}, data: { id: "test" } } });
    expect(s3.opened).toEqual(["/"]);
  });
});
