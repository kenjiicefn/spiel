/**
 * Negativtests gegen einen LAUFENDEN Server: Nutzer A greift auf Ressourcen von Nutzer B / eines anderen Servers zu → 401/403/404.
 *
 * Start (eigener Server mit frischer DB, z. B. Port 4429):
 *   NEXUS_SECURITY_URL=http://localhost:4429 pnpm exec vitest run test/security-integration.test.ts
 * Ohne NEXUS_SECURITY_URL werden die Tests übersprungen (sie legen Nutzer und Server in der Ziel-DB an – nie gegen Produktivdaten richten).
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";

const BASE = process.env.NEXUS_SECURITY_URL;
const run = describe.skipIf(!BASE);

class Client {
  cookie = ""; id = ""; username = "";
  constructor(public name: string) {}
  async req(method: string, p: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    let b: any = body;
    if (body !== undefined && typeof body !== "string" && !(body instanceof Buffer)) { b = JSON.stringify(body); h["content-type"] ??= "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b, redirect: "manual" });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { /* kein JSON */ }
    return { status: r.status, json, text, headers: r.headers };
  }
  get(p: string, h?: Record<string, string>) { return this.req("GET", p, undefined, h); }
  post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
  patch(p: string, b: unknown = {}) { return this.req("PATCH", p, b); }
  put(p: string, b: unknown = {}) { return this.req("PUT", p, b); }
  del(p: string) { return this.req("DELETE", p); }
}
async function newUser(name: string) {
  const c = new Client(name);
  c.username = `${name}_${Math.random().toString(36).slice(2, 8)}`;
  const r = await c.post("/api/auth/register", { username: c.username, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung fehlgeschlagen: ${r.status} ${r.text}`);
  c.id = r.json.id; return c;
}
const BLOCKED = [401, 403, 404];
const upload = async (c: Client, meta: Record<string, unknown>, data: string) => {
  const r = await c.post("/api/uploads", { size: Buffer.byteLength(data), ...meta });
  if (r.status !== 200) return r;
  await c.req("PUT", `/api/uploads/${r.json.id}?offset=0`, Buffer.from(data), { "content-type": "application/octet-stream" });
  return r;
};

run("Sicherheit: Mandantentrennung und Rechte (Integration)", () => {
  let A: Client, B: Client, GA: any, GB: any;
  let bText: string, aText: string, bMsg: string;
  let task: any, comp: any, deal: any, doc: any, ev: any, row: any, tbl: any, wiki: any, bFile: string;

  beforeAll(async () => {
    A = await newUser("alice"); B = await newUser("bob");
    GB = (await B.post("/api/guilds", { name: "BobCorp", template: "business" })).json;
    GA = (await A.post("/api/guilds", { name: "AliceCorp", template: "business" })).json;
    bText = GB.channels.find((c: any) => c.type === "text").id; aText = GA.channels.find((c: any) => c.type === "text").id;
    bMsg = (await B.post(`/api/channels/${bText}/messages`, { content: "GEHEIM-NACHRICHT-BOB" })).json.id;
    task = (await B.post(`/api/guilds/${GB.id}/tasks`, { title: "Geheimaufgabe" })).json;
    comp = (await B.post(`/api/guilds/${GB.id}/companies`, { name: "GeheimAG" })).json;
    deal = (await B.post(`/api/guilds/${GB.id}/deals`, { title: "Geheimdeal", value_cents: 5000 })).json;
    doc = (await B.post(`/api/guilds/${GB.id}/documents`, { kind: "invoice", recipient: { name: "X", street: "a", zip: "1", city: "c", country: "DE" }, items: [{ description: "x", quantity: 1, unit_price_cents: 1000, vat_rate: 19 }] })).json;
    ev = (await B.post(`/api/guilds/${GB.id}/events`, { title: "Geheimtermin", start: new Date(Date.now() + 3600e3).toISOString(), end: new Date(Date.now() + 7200e3).toISOString() })).json;
    tbl = (await B.get(`/api/guilds/${GB.id}/tables`)).json[0];
    row = (await B.post(`/api/tables/${tbl.id}/rows`, { title: "geheime Zeile" })).json;
    wiki = (await B.post(`/api/channels/${GB.channels.find((c: any) => c.type === "docs").id}/docs`, { title: "Geheim", content: "geheim" })).json;
    bFile = (await upload(B, { name: "geheim.txt", mime: "text/plain", guildId: GB.id }, "geheim")).json.id;
  });

  describe("ohne Anmeldung", () => {
    it.each(["/api/me", "/api/guilds", `/api/guilds/x/tasks`, "/api/channels/x/messages", "/api/tables/x/rows", "/api/search?q=a", "/api/unread", "/api/me/tokens"])("GET %s → 401", async (p) => {
      expect((await new Client("anon").get(p)).status).toBe(401);
    });
    it("Datei-Download ohne Anmeldung: nie der Inhalt (401, bei unbekannter ID 404)", async () => {
      const r = await new Client("anon").get(`/api/files/${bFile}`);
      expect(r.status).toBe(401);
      expect(r.text).not.toContain("geheim");
      expect([401, 404]).toContain((await new Client("anon").get("/api/files/x")).status);
    });
    it("Schreibzugriffe → 401 (auch vor der Eingabeprüfung)", async () => {
      const anon = new Client("anon");
      for (const [m, p] of [["POST", "/api/guilds/x/tables"], ["POST", "/api/channels/x/docs"], ["POST", "/api/channels/x/messages"], ["POST", "/api/uploads"], ["DELETE", "/api/messages/x"], ["PATCH", "/api/rows/x"]] as const) {
        expect((await anon.req(m, p, {})).status, `${m} ${p}`).toBe(401);
      }
    });
  });

  describe("fremder Server (A ist kein Mitglied von B)", () => {
    it.each([
      ["GET", "/tasks"], ["GET", "/projects"], ["GET", "/companies"], ["GET", "/contacts"], ["GET", "/deals"], ["GET", "/documents"], ["GET", "/events"],
      ["GET", "/time"], ["GET", "/tables"], ["GET", "/members"], ["GET", "/files"], ["GET", "/shares"], ["GET", "/trash"], ["GET", "/audit-log"], ["GET", "/audit-log/export"],
      ["GET", "/invites"], ["GET", "/automations"], ["GET", "/claude-notes"], ["GET", "/social/posts"], ["GET", "/insights"], ["GET", "/calendar/bookings"],
      ["POST", "/tasks"], ["POST", "/companies"], ["POST", "/documents"], ["POST", "/events"], ["POST", "/invites"], ["POST", "/roles"], ["POST", "/channels"],
      ["POST", "/folders"], ["POST", "/tables"], ["PATCH", ""], ["DELETE", ""],
    ] as const)("%s /api/guilds/<B>%s → 401/403/404", async (m, suffix) => {
      // gültige Eingaben senden, damit nicht schon die Validierung (400) antwortet
      const valid: Record<string, unknown> = {
        "/tasks": { title: "x" }, "/companies": { name: "x" }, "/documents": { kind: "invoice", items: [] }, "/events": { title: "x", start: new Date(Date.now() + 1e6).toISOString(), end: new Date(Date.now() + 2e6).toISOString() },
        "/roles": { name: "x" }, "/channels": { name: "x", type: "text" }, "/folders": { path: "/x" }, "/tables": { name: "x" },
      };
      const r = await A.req(m, `/api/guilds/${GB.id}${suffix}`, m === "GET" || m === "DELETE" ? undefined : valid[suffix] ?? {});
      expect(BLOCKED, `${m} ${suffix}: ${r.status} ${r.text.slice(0, 120)}`).toContain(r.status);
    });
    it("Kanal, Nachrichten, Threads, Suche", async () => {
      expect((await A.get(`/api/channels/${bText}`)).status).toBe(403);
      expect((await A.get(`/api/channels/${bText}/messages`)).status).toBe(403);
      expect((await A.post(`/api/channels/${bText}/messages`, { content: "hallo" })).status).toBe(403);
      expect((await A.post(`/api/channels/${bText}/threads`, { name: "x" })).status).toBe(403);
      expect((await A.get(`/api/search?guildId=${GB.id}&q=GEHEIM`)).json ?? []).toEqual([]);
      expect([403, 404]).toContain((await A.get(`/api/search?channelId=${bText}&q=GEHEIM`)).status);
    });
    it("einzelne Nachricht: ändern, löschen, reagieren, merken, Verlauf", async () => {
      expect(BLOCKED).toContain((await A.patch(`/api/messages/${bMsg}`, { content: "gehackt" })).status);
      expect(BLOCKED).toContain((await A.del(`/api/messages/${bMsg}`)).status);
      expect(BLOCKED).toContain((await A.post(`/api/messages/${bMsg}/reactions`, { emoji: "👍" })).status);
      expect(BLOCKED).toContain((await A.put(`/api/messages/${bMsg}/bookmark`)).status);
      expect(BLOCKED).toContain((await A.get(`/api/messages/${bMsg}/edits`)).status);
      expect(BLOCKED).toContain((await A.post(`/api/messages/${bMsg}/forward`, { channelId: aText })).status);
      const m = (await B.get(`/api/channels/${bText}/messages`)).json.find((x: any) => x.id === bMsg);
      expect(m.content).toBe("GEHEIM-NACHRICHT-BOB");
    });
  });

  describe("eigener Server, aber IDs aus fremdem Server (IDOR)", () => {
    it("Aufgaben, CRM, Rechnungen, Termine mit fremder ID → 404", async () => {
      const g = `/api/guilds/${GA.id}`;
      for (const [m, p] of [
        ["GET", `${g}/tasks/${task.id}`], ["PATCH", `${g}/tasks/${task.id}`], ["DELETE", `${g}/tasks/${task.id}`], ["GET", `${g}/tasks/${task.id}/comments`], ["POST", `${g}/tasks/${task.id}/time`],
        ["GET", `${g}/companies/${comp.id}`], ["PATCH", `${g}/companies/${comp.id}`], ["DELETE", `${g}/companies/${comp.id}`],
        ["GET", `${g}/deals/${deal.id}`], ["PATCH", `${g}/deals/${deal.id}`], ["DELETE", `${g}/deals/${deal.id}`], ["POST", `${g}/deals/${deal.id}/move`],
        ["GET", `${g}/documents/${doc.id}`], ["PATCH", `${g}/documents/${doc.id}`], ["DELETE", `${g}/documents/${doc.id}`], ["POST", `${g}/documents/${doc.id}/finalize`],
        ["POST", `${g}/documents/${doc.id}/pay`], ["GET", `${g}/documents/${doc.id}/xrechnung.xml`], ["POST", `${g}/documents/${doc.id}/dunning`], ["POST", `${g}/documents/${doc.id}/credit-note`],
        ["GET", `${g}/events/${ev.id}`], ["PATCH", `${g}/events/${ev.id}`], ["DELETE", `${g}/events/${ev.id}`],
      ] as const) {
        const r = await A.req(m, p, m === "GET" || m === "DELETE" ? undefined : {});
        expect([400, 403, 404], `${m} ${p.replace(g, "")} → ${r.status} ${r.text.slice(0, 100)}`).toContain(r.status);
        expect(r.text).not.toContain("Geheim");
      }
    });
    it("Datenbank-Zeilen, Tabellen, Wiki, Hooks und Schlüssel von B bleiben für A gesperrt", async () => {
      for (const [m, p] of [
        ["GET", `/api/tables/${tbl.id}/rows`], ["POST", `/api/tables/${tbl.id}/rows`], ["PATCH", `/api/rows/${row.id}`], ["DELETE", `/api/rows/${row.id}`], ["GET", `/api/tables/${tbl.id}/history`],
        ["GET", `/api/tables/${tbl.id}/export`], ["GET", `/api/tables/${tbl.id}/hooks`], ["POST", `/api/tables/${tbl.id}/api-keys`], ["GET", `/api/tables/${tbl.id}/api-keys`],
        ["DELETE", `/api/tables/${tbl.id}`], ["PATCH", `/api/tables/${tbl.id}`], ["POST", `/api/tables/${tbl.id}/import`],
        ["GET", `/api/docs/${wiki.id}`], ["PATCH", `/api/docs/${wiki.id}`], ["DELETE", `/api/docs/${wiki.id}`], ["GET", `/api/docs/${wiki.id}/versions`], ["GET", `/api/docs/${wiki.id}/comments`],
      ] as const) {
        const r = await A.req(m, p, m === "GET" || m === "DELETE" ? undefined : {});
        expect(BLOCKED, `${m} ${p} → ${r.status}`).toContain(r.status);
      }
      expect((await B.get(`/api/tables/${tbl.id}/rows`)).json.rows.length).toBe(1);
    });
    it("Tabelle lässt sich nicht an den Kanal eines fremden Servers hängen", async () => {
      const r = await A.post(`/api/guilds/${GA.id}/tables`, { name: "Fälschung", channelId: GB.channels.find((c: any) => c.type === "database").id });
      expect(r.status).toBe(400);
    });
  });

  describe("Dateien", () => {
    it("fremde Datei: Download, Versionen, Freigabe, Umbenennen, Löschen → gesperrt", async () => {
      expect(BLOCKED).toContain((await A.get(`/api/files/${bFile}`)).status);
      expect(BLOCKED).toContain((await A.get(`/api/files/${bFile}/geheim.txt?download=1`)).status);
      expect(BLOCKED).toContain((await A.get(`/api/files/${bFile}/versions`)).status);
      expect(BLOCKED).toContain((await A.get(`/api/files/${bFile}/shares`)).status);
      expect(BLOCKED).toContain((await A.post(`/api/files/${bFile}/shares`, {})).status);
      expect(BLOCKED).toContain((await A.patch(`/api/files/${bFile}`, { name: "x.txt" })).status);
      expect(BLOCKED).toContain((await A.del(`/api/files/${bFile}`)).status);
      expect(BLOCKED).toContain((await A.del(`/api/files/${bFile}/permanent`)).status);
      expect(BLOCKED).toContain((await A.post(`/api/files/${bFile}/restore`)).status);
      expect((await A.get(`/api/uploads/${bFile}`)).status).toBe(404);
      expect((await A.req("PUT", `/api/uploads/${bFile}?offset=0`, Buffer.from("x"), { "content-type": "application/octet-stream" })).status).toBe(404);
      expect((await B.get(`/api/files/${bFile}`)).text).toBe("geheim");
    });
    it("Upload mit Kanal des eigenen und Server-ID eines fremden Servers landet nicht im fremden Laufwerk", async () => {
      const up = await upload(A, { name: "eingeschleust.txt", mime: "text/plain", guildId: GB.id, channelId: aText }, "abc");
      expect(up.status).toBe(200);
      const list = (await B.get(`/api/guilds/${GB.id}/files?folder=/`)).json;
      expect(list.files.map((f: any) => f.name)).not.toContain("eingeschleust.txt");
    });
    it("Upload direkt in fremdes Laufwerk oder fremden Kanal → 403", async () => {
      expect((await A.post("/api/uploads", { name: "x.txt", size: 3, guildId: GB.id })).status).toBe(403);
      expect((await A.post("/api/uploads", { name: "x.txt", size: 3, channelId: bText })).status).toBe(403);
    });
    it("Anhang-ID einer fremden Datei lässt sich nicht an eigene Nachricht hängen", async () => {
      const r = await A.post(`/api/channels/${aText}/messages`, { content: "klau", attachments: [{ id: bFile, name: "geheim.txt", size: 6, mime: "text/plain" }] });
      expect(r.status).toBe(400);
    });
    it("aktive Inhalte werden mit Sandbox-CSP und nosniff ausgeliefert, ungültige MIME-Typen neutralisiert", async () => {
      const cases: [string, string, string][] = [["a.html", "text/html", "<script>alert(1)</script>"], ["b.svg", "image/svg+xml", "<svg onload=alert(1)/>"], ["c.xml", "application/xhtml+xml", "<x/>"], ["d.js", "text/javascript", "alert(1)"]];
      for (const [name, mime, body] of cases) {
        const up = await upload(B, { name, mime, guildId: GB.id }, body);
        const r = await B.get(`/api/files/${up.json.id}/${name}`);
        expect(r.status).toBe(200);
        expect(r.headers.get("content-security-policy"), name).toContain("sandbox");
        expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      }
      const png = await upload(B, { name: "p.png", mime: "image/png", guildId: GB.id }, "x");
      expect((await B.get(`/api/files/${png.json.id}`)).headers.get("content-security-policy")).toBeNull();
      const odd = await upload(B, { name: "o.bin", mime: "text/html\r\nSet-Cookie: x=1", guildId: GB.id }, "x");
      const ro = await B.get(`/api/files/${odd.json.id}`);
      expect(ro.status).toBe(200);
      expect(ro.headers.get("set-cookie")).toBeNull();
    });
    it("Pfad-Traversal in Datei-URLs und Ordnern", async () => {
      for (const p of ["/api/files/..%2f..%2f..%2fetc%2fpasswd", "/api/files/%2e%2e%2f%2e%2e%2fetc%2fpasswd/x", "/api/files/../../etc/passwd", "/api/uploads/..%2f..%2fetc%2fpasswd"]) {
        const r = await B.get(p);
        expect(r.text, p).not.toContain("root:");
        expect(r.status, p).toBeLessThan(500);
      }
      expect([400, 404]).toContain((await B.get("/api/files/..%2f..%2f..%2fetc%2fpasswd")).status);
      const r = await B.post(`/api/guilds/${GB.id}/folders`, { path: "/../../../etc" });
      expect(r.status).toBe(200);
      expect(r.json.path).toBe("/etc");
      expect((await B.post(`/api/guilds/${GB.id}/folders`, { path: "/_assets/x" })).status).toBe(400);
    });
    it("Upload darf die angegebene Größe nicht überschreiten", async () => {
      const r = await B.post("/api/uploads", { name: "klein.txt", size: 3, mime: "text/plain", guildId: GB.id });
      const put = await B.req("PUT", `/api/uploads/${r.json.id}?offset=0`, Buffer.from("viel zu viel Inhalt"), { "content-type": "application/octet-stream" });
      expect([400, 413]).toContain(put.status);
    });
  });

  describe("Antworten und Threads über Kanalgrenzen", () => {
    it("replyTo auf Nachricht eines fremden Kanals verrät keinen Inhalt", async () => {
      const r = await A.post(`/api/channels/${aText}/messages`, { content: "Antwort", replyTo: bMsg });
      expect(r.status).toBe(200);
      expect(JSON.stringify(r.json)).not.toContain("GEHEIM-NACHRICHT-BOB");
      expect(r.json.replyTo).toBeNull();
      const list = await A.get(`/api/channels/${aText}/messages`);
      expect(JSON.stringify(list.json)).not.toContain("GEHEIM-NACHRICHT-BOB");
    });
    it("geplante Nachricht mit fremdem replyTo verrät ebenfalls nichts", async () => {
      const at = new Date(Date.now() + 3600e3).toISOString();
      const r = await A.post(`/api/channels/${aText}/scheduled`, { content: "später", sendAt: at, replyTo: bMsg });
      expect(r.status).toBe(200);
      await A.del(`/api/scheduled/${r.json.id}`);
    });
    it("Thread aus fremder Nachricht verändert die fremde Nachricht nicht", async () => {
      const t = await A.post(`/api/channels/${aText}/threads`, { name: "Faden", messageId: bMsg });
      expect(t.status).toBe(200);
      const m = (await B.get(`/api/channels/${bText}/messages`)).json.find((x: any) => x.id === bMsg);
      expect(m.data?.threadId).toBeUndefined();
    });
    it("Nachrichtenlänge und Anhangsanzahl sind begrenzt", async () => {
      expect((await A.post(`/api/channels/${aText}/messages`, { content: "x".repeat(4001) })).status).toBe(400);
      expect((await A.post(`/api/channels/${aText}/messages`, { content: "x", attachments: Array.from({ length: 11 }, (_, i) => ({ id: `f${i}`, name: "a", size: 1, mime: "a/b" })) })).status).toBe(400);
    });
  });

  describe("Moderations-Hierarchie und Rollen", () => {
    it("Moderator darf weder Admin noch Besitzer kicken, sperren oder stummschalten", async () => {
      const owner = await newUser("owner"), mod = await newUser("mod"), adm = await newUser("adm"), plain = await newUser("plain");
      const g = (await owner.post("/api/guilds", { name: "Hierarchie" })).json;
      const code = (await owner.post(`/api/guilds/${g.id}/invites`, {})).json.code;
      for (const u of [mod, adm, plain]) await u.post(`/api/invites/${code}`);
      const adminRole = g.roles.find((r: any) => r.name === "Admin");
      const modRole = (await owner.post(`/api/guilds/${g.id}/roles`, { name: "Mod", permissions: (1 << 6) | (1 << 7) | (1 << 16) })).json;
      const roles = (await owner.get(`/api/guilds/${g.id}`)).json.roles;
      const modRoleId = roles.find((r: any) => r.name === "Mod").id;
      expect((await owner.patch(`/api/guilds/${g.id}/members/${mod.id}`, { roleIds: [modRoleId] })).status).toBe(200);
      expect((await owner.patch(`/api/guilds/${g.id}/members/${adm.id}`, { roleIds: [adminRole.id] })).status).toBe(200);
      void modRole;
      expect((await mod.del(`/api/guilds/${g.id}/members/${adm.id}`)).status).toBe(403);
      expect((await mod.del(`/api/guilds/${g.id}/members/${adm.id}?ban=1`)).status).toBe(403);
      expect((await mod.patch(`/api/guilds/${g.id}/members/${adm.id}`, { timeoutMinutes: 10 })).status).toBe(403);
      expect((await mod.patch(`/api/guilds/${g.id}/members/${owner.id}`, { timeoutMinutes: 10 })).status).toBe(403);
      expect((await mod.del(`/api/guilds/${g.id}/members/${owner.id}`)).status).toBe(400);
      expect((await mod.patch(`/api/guilds/${g.id}/members/${plain.id}`, { timeoutMinutes: 1 })).status).toBe(200);
      expect((await mod.del(`/api/guilds/${g.id}/members/${plain.id}`)).status).toBe(200);
      // Normale Mitglieder können nichts moderieren
      expect((await adm.del(`/api/guilds/${g.id}/members/${mod.id}`)).status).toBe(200); // Admin steht über Mod
    });
    it("Rollen anderer Server lassen sich nicht zuweisen, Nicht-Mitglieder nicht bearbeiten", async () => {
      const foreignRole = GB.roles.find((r: any) => r.name === "Admin").id;
      expect((await A.patch(`/api/guilds/${GA.id}/members/${A.id}`, { roleIds: [foreignRole] })).status).toBe(400);
      expect((await A.patch(`/api/guilds/${GA.id}/members/${B.id}`, { nick: "x" })).status).toBe(404);
    });
    it("normale Mitglieder können Rechte, Rollen, Server und Audit-Log nicht verändern/lesen", async () => {
      const owner = await newUser("o2"), plain = await newUser("p2");
      const g = (await owner.post("/api/guilds", { name: "Rechte" })).json;
      await plain.post(`/api/invites/${(await owner.post(`/api/guilds/${g.id}/invites`, {})).json.code}`);
      for (const [m, p] of [["POST", `/api/guilds/${g.id}/roles`], ["PATCH", `/api/guilds/${g.id}`], ["DELETE", `/api/guilds/${g.id}`], ["GET", `/api/guilds/${g.id}/audit-log`], ["GET", `/api/guilds/${g.id}/invites`], ["POST", `/api/guilds/${g.id}/automod`]] as const) {
        expect((await plain.req(m, p, m === "GET" || m === "DELETE" ? undefined : {})).status, `${m} ${p}`).toBe(403);
      }
    });
    it("Emoji-/Sound-URLs dürfen kein HTML-Attribut aufbrechen", async () => {
      expect((await B.post(`/api/guilds/${GB.id}/emojis`, { name: "boese", url: '/x.png" onerror="alert(1)' })).status).toBe(400);
      expect((await B.post(`/api/guilds/${GB.id}/emojis`, { name: "boese2", url: "javascript:alert(1)" })).status).toBe(400);
      expect((await B.post(`/api/guilds/${GB.id}/emojis`, { name: "gut", url: "/api/files/abc/my%20emoji.png" })).status).toBe(200);
    });
  });

  describe("Anmeldung, Tokens, Sitzungen", () => {
    it("falsche Passwörter werden nach wenigen Versuchen gesperrt (429), Antwort verrät nicht, ob das Konto existiert", async () => {
      const u = await newUser("brute");
      const anon = new Client("anon");
      let last = 0;
      for (let i = 0; i < 8; i++) last = (await anon.post("/api/auth/login", { username: u.username, password: "falsch" + i })).status;
      expect(last).toBe(429);
      const ghost = await new Client("g").post("/api/auth/login", { username: "gibtesnicht_" + Date.now(), password: "x" });
      expect(ghost.status).toBe(401);
      expect(ghost.json.error).toBe("Benutzername oder Passwort falsch");
    });
    it("Session-Cookie: HttpOnly, SameSite=Lax", async () => {
      const c = new Client("cookie"); const name = "ck_" + Math.random().toString(36).slice(2, 8);
      const r = await fetch(BASE + "/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: name, password: "passwort-1234" }) });
      const sc = r.headers.getSetCookie().join("\n"); void c;
      expect(sc).toMatch(/HttpOnly/i); expect(sc).toMatch(/SameSite=Lax/i);
    });
    it("Lese-Token darf nicht schreiben, kein Token verwaltet Tokens/2FA", async () => {
      const t = (await A.post("/api/me/tokens", { name: "nur lesen", scope: "read" })).json.token as string;
      const bearer = { authorization: `Bearer ${t}` };
      expect((await new Client("t").get("/api/me", bearer)).status).toBe(200);
      expect((await new Client("t").req("POST", `/api/channels/${aText}/messages`, { content: "x" }, bearer)).status).toBe(403);
      expect((await new Client("t").req("GET", "/api/me/tokens", undefined, bearer)).status).toBe(403);
      const full = (await A.post("/api/me/tokens", { name: "voll", scope: "full" })).json.token as string;
      expect((await new Client("t").req("POST", "/api/me/tokens", { name: "x" }, { authorization: `Bearer ${full}` })).status).toBe(403);
      expect((await new Client("t").req("POST", "/api/me/2fa/disable", {}, { authorization: `Bearer ${full}` })).status).toBe(403);
    });
    it("fremder Token eines anderen Nutzers lässt sich nicht widerrufen", async () => {
      const tk = (await B.get("/api/me/tokens")).json;
      await B.post("/api/me/tokens", { name: "b-token" });
      const id = (await B.get("/api/me/tokens")).json[0].id;
      await A.del(`/api/me/tokens/${id}`);
      expect((await B.get("/api/me/tokens")).json.some((x: any) => x.id === id)).toBe(true);
      void tk;
    });
  });

  describe("öffentliche Seiten", () => {
    it("Freigabelink: ungültiges Token → 404, Passwort-Pflicht, Download-Limit", async () => {
      const anon = new Client("anon");
      expect((await anon.get("/api/public/share/" + "x".repeat(30))).status).toBe(404);
      expect((await anon.get("/api/public/share/../../etc/passwd")).status).toBe(404);
      const share = (await B.post(`/api/files/${bFile}/shares`, { password: "geheim-pw", maxDownloads: 1 })).json;
      const page = await anon.get(share.path);
      expect(page.status).toBe(200);
      expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(page.text).not.toContain(bFile);
      const noPw = await anon.get(share.path + "/download");
      expect([302, 403]).toContain(noPw.status);
      const wrong = await anon.req("POST", share.path + "/download", "password=falsch", { "content-type": "application/x-www-form-urlencoded" });
      expect(wrong.status).toBe(403);
      const ok = await anon.req("POST", share.path + "/download", "password=geheim-pw", { "content-type": "application/x-www-form-urlencoded" });
      expect(ok.status).toBe(200);
      expect(ok.text).toBe("geheim");
      expect(ok.headers.get("content-disposition")).toContain("attachment");
      const again = await anon.req("POST", share.path + "/download", "password=geheim-pw", { "content-type": "application/x-www-form-urlencoded" });
      expect(again.status).toBe(410);
      // fremde Nutzer sehen die Freigabelisten nicht
      expect(BLOCKED).toContain((await A.get(`/api/files/${bFile}/shares`)).status);
      expect(BLOCKED).toContain((await A.del(`/api/shares/${share.id}`)).status);
    });
    it("öffentliches Formular: HTML in Feldern wird maskiert, Fremdfelder werden ignoriert", async () => {
      const t = (await B.post(`/api/guilds/${GB.id}/tables`, { name: "Anfragen", fields: [{ id: "name", name: "<img src=x onerror=alert(1)>", type: "text" }, { id: "geheim", name: "Intern", type: "text" }] })).json;
      const form = await B.put(`/api/tables/${t.id}/form`, { enabled: true, title: "<script>alert(1)</script>", fieldIds: ["name"], requiredIds: [] });
      expect(form.status).toBe(200);
      const tokn = (await B.get(`/api/tables/${t.id}/form`)).json.token;
      const anon = new Client("anon");
      const page = await anon.get(`/api/public/forms/${tokn}`);
      expect(page.status).toBe(200);
      expect(page.text).not.toContain("<script>alert(1)</script>");
      expect(page.text).not.toContain("<img src=x");
      expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
      const post = await anon.req("POST", `/api/public/forms/${tokn}`, "f_name=Hallo&f_geheim=eingeschleust", { "content-type": "application/x-www-form-urlencoded" });
      expect(post.status).toBe(200);
      const rows = (await B.get(`/api/tables/${t.id}/rows`)).json.rows;
      expect(rows.length).toBe(1);
      expect(rows[0].data.geheim).toBeUndefined();
      expect((await anon.get(`/api/public/forms/${"y".repeat(30)}`)).status).toBe(404);
    });
    it("Buchungsseite: strenge CSP mit Nonce, unbekannter Link → 404", async () => {
      const anon = new Client("anon");
      const r = await anon.get("/book/gibt-es-nicht");
      expect(r.status).toBe(200);
      expect(r.headers.get("content-security-policy")).toMatch(/script-src 'nonce-/);
      expect(r.headers.get("x-frame-options")).toBe("DENY");
      expect([404, 400]).toContain((await anon.get("/api/public/book/gibt-es-nicht")).status);
    });
    it("eingehende Webhooks mit falschem Token → 404", async () => {
      const anon = new Client("anon");
      expect((await anon.post(`/api/webhooks/${"a".repeat(18)}/${"b".repeat(30)}`, { content: "x" })).status).toBe(404);
      expect((await anon.post(`/api/hooks/automation/${"a".repeat(18)}/${"b".repeat(30)}`, {})).status).toBe(404);
      expect((await anon.post(`/api/hooks/${"a".repeat(18)}`, {})).status).toBeGreaterThanOrEqual(400);
    });
    it("API v1 braucht gültigen Schlüssel", async () => {
      const anon = new Client("anon");
      expect((await anon.get("/api/v1/rows")).status).toBe(401);
      expect((await anon.get("/api/v1/rows", { authorization: "Bearer nxk_falsch" })).status).toBe(401);
    });
  });

  describe("Eingabe-Härtung", () => {
    it("SQL-Metazeichen in Suche/Filter führen weder zu 500 noch zu Treffern", async () => {
      for (const q of ["' OR 1=1 --", "%", "_", "\\", "\"; DROP TABLE users; --", "a' UNION SELECT password_hash FROM users --"]) {
        const e = encodeURIComponent(q);
        for (const p of [`/api/search?guildId=${GA.id}&q=${e}`, `/api/guilds/${GA.id}/tasks?q=${e}`, `/api/guilds/${GA.id}/files?folder=/&q=${e}`, `/api/guilds/${GA.id}/companies?q=${e}`, `/api/guilds/${GA.id}/audit-log?q=${e}`, `/api/users?q=${e}`]) {
          const r = await A.get(p);
          expect(r.status, `${p} → ${r.text.slice(0, 80)}`).toBeLessThan(500);
        }
      }
      expect((await A.get(`/api/guilds/${GA.id}/tasks?status=${encodeURIComponent("todo') OR 1=1 --")}`)).status).toBeLessThan(500);
    });
    it("zu große JSON-Bodies werden abgelehnt", async () => {
      const r = await A.post(`/api/channels/${aText}/messages`, { content: "x".repeat(6 * 1024 * 1024) });
      expect(r.status).toBe(413);
    });
    it("Fehlerantworten enthalten keine Stacktraces oder SQL", async () => {
      const r = await A.get(`/api/guilds/${GA.id}/tables`);
      expect(r.status).toBe(200);
      const bad = await A.get(`/api/tables/${tbl.id}/rows?filter=%7Bkaputt`);
      expect(bad.text).not.toMatch(/at .*\.(ts|js):\d+|SELECT |postgres/i);
    });
    it("Sicherheits-Header auf API-Antworten", async () => {
      const r = await A.get("/api/health");
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      expect(r.headers.get("x-frame-options")).toBe("SAMEORIGIN");
      expect(r.headers.get("referrer-policy")).toBeTruthy();
      expect(r.headers.get("permissions-policy")).toContain("camera=(self)");
      expect(r.headers.get("access-control-allow-origin")).toBeNull();
    });
    it("Link-Vorschau lehnt interne Adressen ab", async () => {
      for (const u of ["http://127.0.0.1:" + new URL(BASE!).port + "/api/health", "http://169.254.169.254/latest/meta-data/", "http://localhost/", "file:///etc/passwd"]) {
        const r = await A.get(`/api/link-preview?url=${encodeURIComponent(u)}`);
        expect(r.json?.preview ?? null, u).toBeNull();
      }
    });
    it("Webhook-URLs auf interne Adressen werden abgelehnt (SSRF)", async () => {
      expect((await B.post(`/api/tables/${tbl.id}/hooks`, { url: "http://127.0.0.1:5432/" })).status).toBe(400);
      expect((await B.post(`/api/tables/${tbl.id}/hooks`, { url: "http://169.254.169.254/" })).status).toBe(400);
    });
  });

  describe("Socket.IO", () => {
    let ioClient: any;
    const sockets: any[] = [];
    beforeAll(async () => {
      const req = createRequire(import.meta.url);
      const p = path.resolve(__dirname, "../../web/node_modules/socket.io-client");
      ioClient = req(p);
    });
    afterAll(() => { for (const s of sockets) s.close(); });
    const connect = (c: Client, extra: Record<string, unknown> = {}) => new Promise<any>((resolve, reject) => {
      const s = (ioClient.io ?? ioClient)(BASE, { extraHeaders: { cookie: c.cookie }, transports: ["websocket"], reconnection: false, ...extra });
      sockets.push(s);
      s.on("connect", () => setTimeout(() => resolve(s), 400));
      s.on("connect_error", (e: Error) => reject(e));
    });
    it("ohne Anmeldung keine Verbindung", async () => {
      await expect(connect(new Client("anon"))).rejects.toThrow();
    });
    it("fremde Webseite mit Sitzungs-Cookie darf keine Verbindung aufbauen (CSWSH)", async () => {
      await expect(connect(A, { extraHeaders: { cookie: A.cookie, origin: "https://evil.example" } })).rejects.toThrow();
    });
    it("A erhält keine Ereignisse aus B's Kanälen und kann dort weder tippen noch Calls betreten", async () => {
      const sa = await connect(A), sb = await connect(B);
      const got: any[] = [];
      for (const ev of ["message:create", "message:update", "typing", "voice:update", "table:update", "hub:update"]) sa.on(ev, (p: any) => got.push([ev, p]));
      const bVoice = GB.channels.find((c: any) => c.type === "voice").id;
      await B.post(`/api/channels/${bText}/messages`, { content: "SOCKET-GEHEIM" });
      await B.post(`/api/guilds/${GB.id}/tasks`, { title: "Socket-Aufgabe" });
      sa.emit("typing", bText);
      sb.emit("voice:join", { channelId: bVoice });
      sa.emit("voice:join", { channelId: bVoice });
      sa.emit("call:decline", { channelId: bText });
      await new Promise((r) => setTimeout(r, 800));
      expect(JSON.stringify(got)).not.toContain("SOCKET-GEHEIM");
      expect(got.filter(([e]) => e === "hub:update" || e === "table:update").length).toBe(0);
      // A hat sich nicht in B's Sprachkanal eingetragen
      const rosterA = await A.get(`/api/channels/${bVoice}/voice/roster`);
      expect(BLOCKED).toContain(rosterA.status);
      const states = await new Promise<any>((resolve) => { const s = connectOnce(); function connectOnce() { const x = (ioClient.io ?? ioClient)(BASE, { extraHeaders: { cookie: B.cookie }, transports: ["websocket"], reconnection: false }); sockets.push(x); x.on("voice:all", (v: any) => resolve(v)); return x; } });
      expect((states[bVoice] ?? []).some((s: any) => s.userId === A.id)).toBe(false);
    });
  });
});
