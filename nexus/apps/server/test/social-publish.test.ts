import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import {
  SENDERS, SPECS, checkForPlatform, backoffMs, classifyHttp, classifyNetwork, blueskyFacets, textToHtml, countChars, PublishError, MAX_ATTEMPTS, isApiPlatform, type SendCtx,
} from "../src/modules/integrations/publishers.js";
import { safeRequest, assertPublicUrl, multipart } from "../src/modules/integrations/safeHttp.js";
import { normalizeTags } from "../src/modules/integrations/socialPlus.js";
import { providerById, PROVIDERS } from "../src/modules/integrations/providers.js";

// ------------------------------------------------------------------ simulierte Gegenstelle (alle Plattformen auf einem Server)
type Seen = { method: string; url: string; headers: http.IncomingHttpHeaders; body: Buffer };
let server: http.Server; let origin = ""; const seen: Seen[] = [];
let failNext: { status: number; headers?: Record<string, string> } | null = null;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      seen.push({ method: req.method!, url: req.url!, headers: req.headers, body });
      if (failNext) { const f = failNext; failNext = null; res.writeHead(f.status, { "content-type": "application/json", ...(f.headers ?? {}) }); return res.end(JSON.stringify({ error: "boom" })); }
      const json = (o: unknown, code = 200, h: Record<string, string> = {}) => { res.writeHead(code, { "content-type": "application/json", ...h }); res.end(JSON.stringify(o)); };
      const u = req.url!;
      if (u.endsWith(".createSession")) return json({ accessJwt: "jwt1", did: "did:plc:abc", handle: "firma.bsky.social" });
      if (u.endsWith(".uploadBlob")) return json({ blob: { $type: "blob", ref: { $link: "bafy" }, mimeType: req.headers["content-type"], size: body.length } });
      if (u.endsWith(".createRecord")) return json({ uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz", cid: "c" });
      if (u.endsWith("/api/v2/media")) return json({ id: "m1" });
      if (u.endsWith("/api/v1/statuses")) return json({ id: "109", url: "https://mastodon.example/@firma/109" });
      if (u.includes("/sendMessage") || u.includes("/sendPhoto")) return json({ ok: true, result: { message_id: 42, chat: { username: "meinkanal" } } });
      if (u.includes("/channels/") && u.endsWith("/messages")) return json({ id: "777", channel_id: "5" });
      if (u.endsWith("/v2/ugcPosts")) return json({ id: "urn:li:share:1" }, 201, { "x-restli-id": "urn:li:share:1" });
      if (u.endsWith("/2/tweets")) return json({ data: { id: "1900", text: "x" } }, 201);
      if (u.startsWith("/v5/boards")) return json({ items: [{ id: "board1" }] });
      if (u.endsWith("/v5/pins")) return json({ id: "pin9" }, 201);
      if (u.endsWith("/wp/v2/media")) return json({ id: 55 }, 201);
      if (u.endsWith("/wp/v2/posts")) return json({ id: 12, link: "https://blog.example/hallo" }, 201);
      json({ error: "unbekannt" }, 404);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.NEXUS_ALLOW_PRIVATE_HOSTS = origin.replace("http://", "");
  process.env.NEXUS_ENDPOINT_OVERRIDES = JSON.stringify(Object.fromEntries(["bluesky", "mastodon", "telegram", "discord", "linkedin", "x", "pinterest", "wordpress"].map((p) => [p, origin])));
});
afterAll(() => { server.close(); delete process.env.NEXUS_ALLOW_PRIVATE_HOSTS; delete process.env.NEXUS_ENDPOINT_OVERRIDES; });

const ctx = (o: Partial<SendCtx> = {}): SendCtx => ({ text: "Hallo Welt #nexus https://nexus.example/x", title: "", media: [], fields: {}, settings: {}, account: {}, params: {}, key: "k1", ...o });
const img = { id: "f1", name: "bild.png", mime: "image/png", size: PNG.length, data: PNG };
const last = () => seen[seen.length - 1];

describe("Plattform-Prüfungen", () => {
  it("Zeichenlimits: Bluesky 300, X zählt Links als 23, Emojis als ein Zeichen", () => {
    expect(checkForPlatform("bluesky", "a".repeat(301), []).some((i) => i.level === "error" && /301\/300/.test(i.message))).toBe(true);
    expect(checkForPlatform("bluesky", "a".repeat(300), []).some((i) => i.level === "error")).toBe(false);
    expect(countChars("Hi 👨‍👩‍👧 https://example.com/ein/sehr/langer/pfad/der/nicht/zaehlt", "x")).toBe(3 + 1 + 1 + 23);
    expect(checkForPlatform("x", "a".repeat(280), []).some((i) => i.level === "error")).toBe(false);
    expect(checkForPlatform("x", "a".repeat(281), []).some((i) => i.level === "error")).toBe(true);
  });
  it("Leerer Beitrag ist ein Fehler, nur Medien reichen", () => {
    expect(checkForPlatform("mastodon", "  ", []).some((i) => i.level === "error")).toBe(true);
    expect(checkForPlatform("mastodon", "", [{ id: "1", name: "a.png", mime: "image/png", size: 10 }]).some((i) => i.level === "error")).toBe(false);
  });
  it("Medien: Format, Größe, Anzahl, Pflichtbild", () => {
    expect(checkForPlatform("pinterest", "Pin", []).some((i) => /Pflicht/.test(i.message))).toBe(true);
    expect(checkForPlatform("pinterest", "Pin", [{ id: "1", name: "v.mp4", mime: "video/mp4", size: 1 }]).some((i) => /Format/.test(i.message))).toBe(true);
    expect(checkForPlatform("bluesky", "t", [{ id: "1", name: "gross.png", mime: "image/png", size: 5_000_000 }]).some((i) => /zu groß/.test(i.message))).toBe(true);
    const five = Array.from({ length: 5 }, (_, i) => ({ id: String(i), name: `${i}.png`, mime: "image/png", size: 100 }));
    expect(checkForPlatform("mastodon", "t", five).some((i) => /Höchstens 4/.test(i.message))).toBe(true);
    expect(checkForPlatform("x", "t", five.slice(0, 1)).some((i) => i.level === "warn" && /nicht mitgesendet/.test(i.message))).toBe(true);
    expect(checkForPlatform("x", "t", five.slice(0, 1)).some((i) => i.level === "error")).toBe(false);
  });
  it("Alle API-Plattformen haben Spezifikation und Konnektor", () => {
    for (const p of Object.keys(SPECS)) { expect(isApiPlatform(p)).toBe(true); expect(providerById.get(p), p).toBeTruthy(); expect(Object.keys(SENDERS)).toContain(p); }
    expect(PROVIDERS.some((p) => p.id === "wordpress")).toBe(true);
  });
});

describe("Wiederholung mit Backoff", () => {
  it("steigende Wartezeiten, Retry-After hat Vorrang, Deckel 6 h", () => {
    expect([1, 2, 3, 4, 5].map((n) => backoffMs(n) / 1000)).toEqual([60, 300, 900, 3600, 14400]);
    expect(backoffMs(99) / 1000).toBe(14400);
    expect(backoffMs(1, 600) / 1000).toBe(600);
    expect(backoffMs(1, 5) / 1000).toBe(60);
    expect(backoffMs(1, 999999)).toBe(6 * 3600_000);
    expect(MAX_ATTEMPTS).toBe(5);
  });
  it("Fehlerklassen: 429/5xx/408 retrybar, übrige 4xx endgültig, SSRF-Sperre endgültig", () => {
    expect(classifyHttp(429, "{}", "30")).toMatchObject({ retryable: true, retryAfterSec: 30 });
    expect(classifyHttp(503, "x").retryable).toBe(true);
    expect(classifyHttp(408, "x").retryable).toBe(true);
    expect(classifyHttp(401, '{"error":"bad token"}')).toMatchObject({ retryable: false, status: 401 });
    expect(classifyHttp(400, '{"error":{"message":"Text zu lang"}}').message).toMatch(/Text zu lang/);
    expect(classifyNetwork(new Error("Zeitüberschreitung")).retryable).toBe(true);
    expect(classifyNetwork(new Error("Adresse nicht erlaubt: interne Adressen sind gesperrt")).retryable).toBe(false);
    expect(classifyNetwork(new PublishError("x", false)).retryable).toBe(false);
  });
});

describe("Hilfsfunktionen", () => {
  it("Bluesky-Facetten mit UTF-8-Byte-Offsets (Umlaute, Emojis)", () => {
    const t = "Grüße 🎉 #Nexus https://a.de/x.";
    const f = blueskyFacets(t);
    expect(f).toHaveLength(2);
    const bytes = Buffer.from(t);
    const tag = f.find((x) => x.features[0].$type.endsWith("#tag"))!;
    expect(bytes.subarray(tag.index.byteStart, tag.index.byteEnd).toString()).toBe("#Nexus");
    expect(tag.features[0].tag).toBe("Nexus");
    const link = f.find((x) => x.features[0].$type.endsWith("#link"))!;
    expect(bytes.subarray(link.index.byteStart, link.index.byteEnd).toString()).toBe("https://a.de/x");
  });
  it("WordPress-HTML maskiert Markup und verlinkt URLs", () => {
    const h = textToHtml('Hallo <script>alert(1)</script>\n"Zeile"\n\nZweiter https://x.de/a.');
    expect(h).not.toContain("<script>");
    expect(h).toContain("&lt;script&gt;");
    expect(h).toContain("<br>");
    expect(h).toContain('<a href="https://x.de/a"');
    expect(h.split("<p>")).toHaveLength(3);
  });
  it("Hashtag-Sets normalisieren", () => {
    expect(normalizeTags(["#Nexus", "nexus", " Sommer 2027 ", "a", "#ÄÖÜ_test!"])).toEqual(["nexus", "sommer2027", "äöü_test"]);
  });
  it("Multipart enthält Felder und Dateien und entschärft Dateinamen", () => {
    const m = multipart([{ name: "a", value: "1" }, { name: "file", file: { filename: 'x"\r\n.png', mime: "image/png", data: Buffer.from("DATA") } }]);
    const s = m.body.toString();
    expect(m.contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(s).toContain('name="a"\r\n\r\n1');
    expect(s).toContain('filename="x___.png"');
    expect(s).toContain("DATA");
  });
});

describe("SSRF-Schutz", () => {
  const allow = () => origin.replace("http://", "");
  it("blockiert interne Ziele (ohne Ausnahmeliste)", async () => {
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = "";
    for (const u of ["http://localhost/x", "http://127.0.0.1:9/x", "http://169.254.169.254/latest/meta-data", "http://10.0.0.5/", "http://192.168.1.1/", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://intern.local/", "file:///etc/passwd", "ftp://example.com/", "http://user:pw@example.com/"]) {
      expect(() => assertPublicUrl(u), u).toThrow();
      await expect(safeRequest(u), u).rejects.toThrow();
    }
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = allow();
  });
  it("lässt nur die ausdrücklich freigegebene Test-Gegenstelle zu und blockt in production", async () => {
    expect(() => assertPublicUrl(origin + "/x")).not.toThrow();
    expect(() => assertPublicUrl("http://127.0.0.1:1/x")).toThrow();
    const prod = process.env.NODE_ENV; process.env.NODE_ENV = "production";
    expect(() => assertPublicUrl(origin + "/x")).toThrow();
    process.env.NODE_ENV = prod;
  });
  it("folgt Weiterleitungen nicht ungeprüft in interne Netze", async () => {
    const redir = http.createServer((_req, res) => { res.writeHead(302, { location: "http://169.254.169.254/latest" }); res.end(); });
    await new Promise<void>((r) => redir.listen(0, "127.0.0.1", r));
    const o = `127.0.0.1:${(redir.address() as AddressInfo).port}`;
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = `${allow()},${o}`;
    await expect(safeRequest(`http://${o}/`)).rejects.toThrow(/nicht erlaubt/);
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = allow();
    redir.close();
  });
  it("begrenzt Antwortgröße", async () => {
    const big = http.createServer((_req, res) => { res.writeHead(200); res.end(Buffer.alloc(200_000)); });
    await new Promise<void>((r) => big.listen(0, "127.0.0.1", r));
    const o = `127.0.0.1:${(big.address() as AddressInfo).port}`;
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = `${allow()},${o}`;
    await expect(safeRequest(`http://${o}/`, { maxBytes: 1000 })).rejects.toThrow(/zu groß/);
    process.env.NEXUS_ALLOW_PRIVATE_HOSTS = allow();
    big.close();
  });
});

describe("Sender gegen simulierte Plattformen", () => {
  it("Bluesky: Sitzung, Bild-Upload, Beitrag mit Facetten und Link", async () => {
    seen.length = 0;
    const r = await SENDERS.bluesky(ctx({ fields: { handle: "firma.bsky.social", appPassword: "app-pw", service: "https://bsky.social" }, media: [img] }));
    expect(r.url).toBe("https://bsky.app/profile/firma.bsky.social/post/3kxyz");
    expect(seen.map((s) => s.url)).toEqual(["/xrpc/com.atproto.server.createSession", "/xrpc/com.atproto.repo.uploadBlob", "/xrpc/com.atproto.repo.createRecord"]);
    expect(JSON.parse(seen[0].body.toString())).toEqual({ identifier: "firma.bsky.social", password: "app-pw" });
    expect(seen[1].headers.authorization).toBe("Bearer jwt1");
    expect(seen[1].headers["content-type"]).toBe("image/png");
    const rec = JSON.parse(seen[2].body.toString());
    expect(rec.repo).toBe("did:plc:abc"); expect(rec.collection).toBe("app.bsky.feed.post");
    expect(rec.record.text).toContain("Hallo Welt"); expect(rec.record.facets.length).toBe(2); expect(rec.record.embed.images[0].image.ref.$link).toBe("bafy");
  });
  it("Mastodon: Medien-Upload (multipart) + Status mit Idempotency-Key", async () => {
    seen.length = 0;
    const r = await SENDERS.mastodon(ctx({ token: "tok", params: { instance: "mastodon.example" }, media: [img], key: "deliv-1" }));
    expect(r).toEqual({ id: "109", url: "https://mastodon.example/@firma/109" });
    expect(seen[0].headers["content-type"]).toMatch(/multipart\/form-data/);
    expect(seen[0].headers.authorization).toBe("Bearer tok");
    expect(seen[1].headers["idempotency-key"]).toBe("deliv-1");
    expect(JSON.parse(seen[1].body.toString())).toMatchObject({ visibility: "public", media_ids: ["m1"] });
  });
  it("Telegram: Text als sendMessage, Bild mit kurzer Bildunterschrift als sendPhoto, Fehler ohne Chat-ID", async () => {
    seen.length = 0;
    const f = { apiKey: "123:ABC", chatId: "@meinkanal" };
    const t = await SENDERS.telegram(ctx({ fields: f }));
    expect(seen[0].url).toBe("/bot123%3AABC/sendMessage");
    expect(JSON.parse(seen[0].body.toString())).toMatchObject({ chat_id: "@meinkanal" });
    expect(t.url).toBe("https://t.me/meinkanal/42");
    seen.length = 0;
    await SENDERS.telegram(ctx({ fields: f, media: [img] }));
    expect(seen).toHaveLength(1); expect(seen[0].url).toContain("sendPhoto"); expect(seen[0].body.toString()).toContain('name="caption"');
    await expect(SENDERS.telegram(ctx({ fields: { apiKey: "1:a" } }))).rejects.toMatchObject({ retryable: false });
  });
  it("Discord: Bot-Autorisierung, JSON und Datei-Anhang", async () => {
    seen.length = 0;
    await SENDERS.discord(ctx({ fields: { apiKey: "BOT", channelId: "5" } }));
    expect(seen[0].url).toBe("/channels/5/messages"); expect(seen[0].headers.authorization).toBe("Bot BOT");
    expect(JSON.parse(seen[0].body.toString()).content).toContain("Hallo Welt");
    seen.length = 0;
    await SENDERS.discord(ctx({ fields: { apiKey: "BOT", channelId: "5" }, media: [img] }));
    expect(seen[0].headers["content-type"]).toMatch(/multipart/); expect(seen[0].body.toString()).toContain('name="files[0]"');
  });
  it("LinkedIn: ugcPosts mit Autor-URN und Protokoll-Header", async () => {
    seen.length = 0;
    const r = await SENDERS.linkedin(ctx({ token: "li", account: { id: "abc123" } }));
    expect(r.url).toBe("https://www.linkedin.com/feed/update/urn:li:share:1");
    expect(seen[0].headers["x-restli-protocol-version"]).toBe("2.0.0");
    const b = JSON.parse(seen[0].body.toString());
    expect(b.author).toBe("urn:li:person:abc123"); expect(b.lifecycleState).toBe("PUBLISHED");
    await expect(SENDERS.linkedin(ctx({ token: "li" }))).rejects.toMatchObject({ retryable: false });
  });
  it("X: Tweet mit Bearer-Token", async () => {
    seen.length = 0;
    const r = await SENDERS.x(ctx({ token: "xt", account: { name: "firma" } }));
    expect(r.url).toBe("https://x.com/firma/status/1900");
    expect(seen[0].headers.authorization).toBe("Bearer xt"); expect(JSON.parse(seen[0].body.toString()).text).toContain("Hallo");
  });
  it("Pinterest: Board automatisch ermitteln, Bild als Base64; ohne Bild endgültiger Fehler", async () => {
    seen.length = 0;
    const r = await SENDERS.pinterest(ctx({ token: "pt", media: [img], title: "Titel" }));
    expect(r.url).toBe("https://www.pinterest.com/pin/pin9/");
    expect(seen[0].url).toContain("/v5/boards");
    const b = JSON.parse(seen[1].body.toString());
    expect(b.board_id).toBe("board1"); expect(b.media_source.source_type).toBe("image_base64"); expect(b.title).toBe("Titel");
    await expect(SENDERS.pinterest(ctx({ token: "pt" }))).rejects.toMatchObject({ retryable: false });
  });
  it("WordPress: Basic-Auth, Beitragsbild, HTML-Inhalt", async () => {
    seen.length = 0;
    const r = await SENDERS.wordpress(ctx({ fields: { siteUrl: "blog.example", username: "nexus", appPassword: "abcd efgh" }, media: [img], title: "Hallo" }));
    expect(r.url).toBe("https://blog.example/hallo");
    expect(seen[0].url).toBe("/wp-json/wp/v2/media");
    expect(seen[0].headers.authorization).toBe("Basic " + Buffer.from("nexus:abcd efgh").toString("base64"));
    const b = JSON.parse(seen[1].body.toString());
    expect(b).toMatchObject({ title: "Hallo", status: "publish", featured_media: 55 }); expect(b.content).toContain("<p>");
  });
  it("Fehlerantworten: 429 mit Retry-After retrybar, 401 endgültig", async () => {
    failNext = { status: 429, headers: { "retry-after": "120" } };
    await expect(SENDERS.x(ctx({ token: "t" }))).rejects.toMatchObject({ retryable: true, retryAfterSec: 120, status: 429 });
    failNext = { status: 401 };
    await expect(SENDERS.x(ctx({ token: "t" }))).rejects.toMatchObject({ retryable: false, status: 401 });
    failNext = { status: 502 };
    await expect(SENDERS.mastodon(ctx({ token: "t", params: { instance: "m.example" } }))).rejects.toMatchObject({ retryable: true });
  });
  it("Sender verweigern interne Zieladressen (WordPress-Website 169.254.…)", async () => {
    delete process.env.NEXUS_ENDPOINT_OVERRIDES;
    await expect(SENDERS.wordpress(ctx({ fields: { siteUrl: "169.254.169.254", username: "u", appPassword: "p" } }))).rejects.toMatchObject({ retryable: false });
    await expect(SENDERS.bluesky(ctx({ fields: { handle: "h", appPassword: "p", service: "http://10.0.0.1" } }))).rejects.toMatchObject({ retryable: false });
    process.env.NEXUS_ENDPOINT_OVERRIDES = JSON.stringify(Object.fromEntries(["bluesky", "mastodon", "telegram", "discord", "linkedin", "x", "pinterest", "wordpress"].map((p) => [p, origin])));
  });
});
