/**
 * Integrationstest gegen einen LAUFENDEN Server:
 *   NEXUS_FORMS_URL=http://localhost:4480 DATABASE_URL=postgres://nexus:nexus@localhost:5432/nx_p2b NEXUS_REGISTER_LIMIT=2000 pnpm exec vitest run test/forms-portal-integration.test.ts
 * Prüft Formulare (Spamschutz, Validierung, Upload, Aktionen) und Kundenportal (Magic-Link einmalig, Isolation, Entscheidung, PDF, Dateien, Nachrichten).
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import postgres from "postgres";

const BASE = process.env.NEXUS_FORMS_URL;
const run = describe.skipIf(!BASE || !process.env.DATABASE_URL);

class Client {
  cookie = ""; id = ""; ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;
  async req(method: string, p: string, body?: unknown, extra: Record<string, string> = {}) {
    const h: Record<string, string> = { "x-forwarded-for": this.ip, ...extra }; if (this.cookie) h.cookie = this.cookie;
    let b: any; if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b, redirect: "manual" });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (/^(nexus_session|nx_portal)=/.test(kv)) this.cookie = [this.cookie.split("; ").filter((x) => x && x.split("=")[0] !== kv.split("=")[0]), kv].flat().join("; "); }
    const buf = Buffer.from(await r.arrayBuffer()); const text = buf.toString("utf8"); let json: any; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, text, buf, headers: r.headers };
  }
  get(p: string, h?: Record<string, string>) { return this.req("GET", p, undefined, h); }
  post(p: string, b: unknown = {}, h?: Record<string, string>) { return this.req("POST", p, b, h); }
  patch(p: string, b: unknown) { return this.req("PATCH", p, b); }
  del(p: string) { return this.req("DELETE", p); }
}
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const tokenOf = (html: string) => /name="_t" value="([^"]+)"/.exec(html)?.[1] ?? "";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const PH = { "x-portal": "1" };

run("Formulare und Kundenportal", () => {
  let db: ReturnType<typeof postgres>;
  let owner: Client, G: any, gid: string;
  const anon = () => new Client();

  async function newUser(name: string) {
    const c = new Client(); const un = `${name}_${Math.random().toString(36).slice(2, 8)}`;
    const r = await c.post("/api/auth/register", { username: un, password: "passwort-1234", displayName: name });
    if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${r.text}`);
    c.id = r.json.id; return c;
  }
  async function submit(c: Client, slug: string, values: Record<string, unknown>, o: { files?: { name: string; data: string }[]; hp?: string; t?: string } = {}) {
    const page = await c.get(`/f/${slug}`);
    return c.post(`/api/public/f/${slug}`, { values, _t: o.t ?? tokenOf(page.text), website_url: o.hp ?? "", files: o.files });
  }

  beforeAll(async () => {
    db = postgres(process.env.DATABASE_URL!);
    owner = await newUser("owner");
    G = (await owner.post("/api/guilds", { name: "FormCorp", template: "business" })).json; gid = G.id;
  });
  afterAll(async () => { await db.end(); });

  describe("Formular-Baukasten", () => {
    let form: any;
    it("legt ein Formular an und liefert den öffentlichen Link", async () => {
      const r = await owner.post(`/api/guilds/${gid}/forms`, { name: "Kontaktanfrage", min_seconds: 0, allow_upload: true, max_files: 2, max_upload_mb: 1 });
      expect(r.status).toBe(200);
      form = r.json;
      expect(form.path).toMatch(/^\/f\/kontaktanfrage/);
      expect(form.fields.length).toBe(4);
      expect((await owner.get(`/api/guilds/${gid}/forms`)).json.length).toBe(1);
    });
    it("öffentliche Seite: HTML mit strenger CSP, ohne Inline-Skript, mit Honeypot und Zeit-Token", async () => {
      const r = await anon().get(form.path);
      expect(r.status).toBe(200);
      const csp = r.headers.get("content-security-policy")!;
      expect(csp).toContain("script-src 'self'");
      expect(csp).not.toContain("unsafe-inline'; img");
      expect(csp).toContain("style-src 'self'");
      expect(r.text).toContain('name="website_url"');
      expect(tokenOf(r.text)).toMatch(/^\d+\./);
      expect(r.text).not.toMatch(/<script>|style="/);
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
    });
    it("unbekannter Link → 404-Seite, Assets erreichbar", async () => {
      expect((await anon().get("/f/gibt-es-nicht")).status).toBe(404);
      expect((await anon().get("/pub/form.js")).status).toBe(200);
      expect((await anon().get("/pub/nx.css")).headers.get("content-type")).toContain("text/css");
    });
    it("Pflichtfelder und Formate werden geprüft", async () => {
      const c = anon();
      const r = await submit(c, form.slug, { name: "", email: "kaputt", phone: "", message: "" });
      expect(r.status).toBe(400);
      expect(Object.keys(r.json.errors).sort()).toEqual(["email", "message", "name"]);
    });
    it("gültige Antwort → Kontakt + Deal im CRM, Eingang in der Liste, Benachrichtigung", async () => {
      const r = await submit(anon(), form.slug, { name: "Erika Beispiel", email: "erika@example.com", phone: "+49 30 1234", message: "Ich möchte ein Angebot." });
      expect(r.status).toBe(200); expect(r.json.ok).toBe(true);
      const subs = (await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json;
      expect(subs.length).toBe(1);
      expect(subs[0].result.contact_id).toBeTruthy(); expect(subs[0].result.deal_id).toBeTruthy();
      const deals = (await owner.get(`/api/guilds/${gid}/deals`)).json;
      expect(deals.some((d: any) => d.id === subs[0].result.deal_id)).toBe(true);
      const contacts = (await owner.get(`/api/guilds/${gid}/contacts?q=erika`)).json;
      expect(contacts[0].email).toBe("erika@example.com");
      const sum = (await owner.get(`/api/guilds/${gid}/forms-portal/summary`)).json;
      expect(sum.new_submissions).toBe(1);
    });
    it("gleiche E-Mail nochmals → derselbe Kontakt, neuer Deal", async () => {
      await submit(anon(), form.slug, { name: "Erika Beispiel", email: "erika@example.com", message: "Noch eine Frage" });
      const contacts = (await owner.get(`/api/guilds/${gid}/contacts?q=erika`)).json;
      expect(contacts.length).toBe(1);
      const subs = (await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json;
      expect(subs.length).toBe(2);
      expect(subs[0].result.deal_id).not.toBe(subs[1].result.deal_id);
    });
    it("Honeypot: Schein-Erfolg, nichts gespeichert", async () => {
      const before = (await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json.length;
      const r = await submit(anon(), form.slug, { name: "Bot", email: "bot@spam.test", message: "buy now" }, { hp: "http://spam.test" });
      expect(r.json.ok).toBe(true);
      expect((await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json.length).toBe(before);
    });
    it("Zeitprüfung: ohne/gefälschtes Token abgelehnt, zu schnell abgelehnt", async () => {
      expect((await submit(anon(), form.slug, { name: "A", email: "a@b.de", message: "x" }, { t: "123.abc" })).status).toBe(400);
      expect((await submit(anon(), form.slug, { name: "A", email: "a@b.de", message: "x" }, { t: "" })).status).toBe(400);
      const slow = (await owner.post(`/api/guilds/${gid}/forms`, { name: "Langsam", min_seconds: 2 })).json;
      const c = anon(); const page = await c.get(slow.path);
      const fast = await c.post(`/api/public/f/${slow.slug}`, { values: { name: "A", email: "a@b.de", message: "x" }, _t: tokenOf(page.text) });
      expect(fast.status).toBe(429);
      await sleep(2300);
      const ok = await c.post(`/api/public/f/${slow.slug}`, { values: { name: "A", email: "a@b.de", message: "x" }, _t: tokenOf(page.text) });
      expect(ok.status).toBe(200);
    }, 15000);
    it("Upload: gültiges PNG wird abgelegt, getarnte/zu große/zu viele Dateien werden abgelehnt", async () => {
      const v = { name: "Uta Upload", email: "uta@example.com", message: "Anhang" };
      const bad1 = await submit(anon(), form.slug, v, { files: [{ name: "x.png", data: Buffer.from("MZ not an image").toString("base64") }] });
      expect(bad1.status).toBe(400);
      const bad2 = await submit(anon(), form.slug, v, { files: [{ name: "virus.exe", data: PNG.toString("base64") }] });
      expect(bad2.status).toBe(400);
      const bad3 = await submit(anon(), form.slug, v, { files: [{ name: "page.html", data: Buffer.from("<script>").toString("base64") }] });
      expect(bad3.status).toBe(400);
      const big = Buffer.concat([PNG, Buffer.alloc(1024 * 1024 + 10)]);
      expect((await submit(anon(), form.slug, v, { files: [{ name: "big.png", data: big.toString("base64") }] })).status).toBe(400);
      const three = [1, 2, 3].map((i) => ({ name: `a${i}.png`, data: PNG.toString("base64") }));
      expect((await submit(anon(), form.slug, v, { files: three })).status).toBe(400);
      const ok = await submit(anon(), form.slug, v, { files: [{ name: "../../logo.png", data: PNG.toString("base64") }] });
      expect(ok.status).toBe(200);
      const subs = (await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json;
      const mine = subs.find((s: any) => s.data.email === "uta@example.com");
      expect(mine.files[0].name).toBe("logo.png");
      const dl = await owner.get(`/api/files/${mine.files[0].id}?download=1`);
      expect(dl.status).toBe(200); expect(dl.buf.equals(PNG)).toBe(true);
    });
    it("Upload bei Formular ohne Upload → abgelehnt", async () => {
      const f2 = (await owner.post(`/api/guilds/${gid}/forms`, { name: "Ohne Upload", min_seconds: 0 })).json;
      const r = await submit(anon(), f2.slug, { name: "A", email: "a@b.de", message: "x" }, { files: [{ name: "a.png", data: PNG.toString("base64") }] });
      expect(r.status).toBe(400);
    });
    it("Rate-Limit je Adresse greift", async () => {
      const f3 = (await owner.post(`/api/guilds/${gid}/forms`, { name: "Limit", min_seconds: 0 })).json;
      const codes: number[] = [];
      const c = anon(); const page = await c.get(f3.path); const t = tokenOf(page.text);
      for (let i = 0; i < 12; i++) codes.push((await c.post(`/api/public/f/${f3.slug}`, { values: { name: "A" + i, email: `a${i}@b.de`, message: "x" }, _t: t })).status);
      expect(codes.filter((x) => x === 200).length).toBeLessThanOrEqual(8);
      expect(codes.includes(429)).toBe(true);
    });
    it("Aktion Aufgabe: legt eine Aufgabe an", async () => {
      const f = (await owner.post(`/api/guilds/${gid}/forms`, { name: "Support", action: "task", min_seconds: 0 })).json;
      const r = await submit(anon(), f.slug, { name: "Hilfe Suchend", email: "h@example.com", message: "Drucker kaputt" });
      expect(r.status).toBe(200);
      const subs = (await owner.get(`/api/guilds/${gid}/forms/${f.id}/submissions`)).json;
      expect(subs[0].result.task_id).toBeTruthy();
      const tasks = (await owner.get(`/api/guilds/${gid}/tasks`)).json;
      const list = Array.isArray(tasks) ? tasks : tasks.tasks;
      expect(list.some((t: any) => t.id === subs[0].result.task_id && /Support/.test(t.title))).toBe(true);
    });
    it("Aktion Chat-Nachricht: schreibt in den gewählten Kanal", async () => {
      const ch = G.channels.find((c: any) => c.type === "text");
      const f = (await owner.post(`/api/guilds/${gid}/forms`, { name: "Feedback", action: "message", action_config: { channel_id: ch.id }, min_seconds: 0 })).json;
      expect((await owner.post(`/api/guilds/${gid}/forms`, { name: "Kaputt", action: "message", min_seconds: 0 })).status).toBe(400);
      await submit(anon(), f.slug, { name: "Fan", email: "fan@example.com", message: "Super Produkt" });
      const msgs = (await owner.get(`/api/channels/${ch.id}/messages`)).json;
      expect(JSON.stringify(msgs)).toContain("Super Produkt");
    });
    it("Verwaltung: Status ändern, Eintrag löschen, Formular deaktivieren → 404 öffentlich", async () => {
      const subs = (await owner.get(`/api/guilds/${gid}/forms/${form.id}/submissions`)).json;
      expect((await owner.patch(`/api/guilds/${gid}/form-submissions/${subs[0].id}`, { status: "handled" })).json.status).toBe("handled");
      expect((await owner.del(`/api/guilds/${gid}/form-submissions/${subs[0].id}`)).status).toBe(200);
      expect((await owner.patch(`/api/guilds/${gid}/forms/${form.id}`, { enabled: false })).json.enabled).toBe(false);
      expect((await anon().get(form.path)).status).toBe(404);
      expect((await submit(anon(), form.slug, { name: "A" }, { t: "1.2" })).status).toBe(404);
    });
    it("Fremde (Nicht-Mitglieder) können nichts verwalten; Link-Namen sind eindeutig", async () => {
      const out = await newUser("fremd");
      expect((await out.get(`/api/guilds/${gid}/forms`)).status).toBe(403);
      expect((await out.post(`/api/guilds/${gid}/forms`, { name: "x" })).status).toBe(403);
      expect((await owner.post(`/api/guilds/${gid}/forms`, { name: "Dopplung", slug: form.slug })).status).toBe(400);
      expect((await owner.post(`/api/guilds/${gid}/forms`, { name: "Dopplung", slug: "Ungültig!" })).status).toBe(400);
    });
    it("Claude-Werkzeug-Eingaben: Felder werden bereinigt (XSS-Label bleibt Text)", async () => {
      const f = (await owner.post(`/api/guilds/${gid}/forms`, { name: "<img src=x onerror=alert(1)>", fields: [{ label: "<b>Zahl</b>", type: "number", required: true }, { label: "Wahl", type: "select", options: ["a", "b"] }], min_seconds: 0 })).json;
      const page = await anon().get(f.path);
      expect(page.text).not.toContain("<img src=x");
      expect(page.text).toContain("&lt;b&gt;Zahl&lt;/b&gt;");
    });
  });

  describe("Kundenportal", () => {
    let alice: any, bob: any, company: any, quote: any, invoice: any, bobQuote: any, access: any, link: any;
    const mkDoc = async (kind: "quote" | "invoice", contact: any, price: number) => {
      const d = (await owner.post(`/api/guilds/${gid}/documents`, { kind, contact_id: contact.id, recipient: { name: `${contact.first_name} ${contact.last_name}`, street: "Weg 1", zip: "10115", city: "Berlin" }, subject: `Betreff ${kind}`, items: [{ title: "Beratung für Größe & Ähnliches", quantity: 2, unit: "Std.", unit_price_cents: price, tax_rate: 19 }] })).json;
      expect((await owner.post(`/api/guilds/${gid}/documents/${d.id}/finalize`, {})).status).toBe(200);
      return (await owner.get(`/api/guilds/${gid}/documents/${d.id}`)).json;
    };
    beforeAll(async () => {
      alice = (await owner.post(`/api/guilds/${gid}/contacts`, { first_name: "Alice", last_name: "Alpha", email: "alice@kunde.de" })).json;
      bob = (await owner.post(`/api/guilds/${gid}/contacts`, { first_name: "Bob", last_name: "Beta", email: "bob@kunde.de" })).json;
      company = (await owner.post(`/api/guilds/${gid}/companies`, { name: "Alpha GmbH" })).json;
      quote = await mkDoc("quote", alice, 10000);
      invoice = await mkDoc("invoice", alice, 5000);
      bobQuote = await mkDoc("quote", bob, 99900);
      await owner.post(`/api/guilds/${gid}/documents`, { kind: "quote", contact_id: alice.id, recipient: { name: "Alice Alpha" }, subject: "ENTWURF-GEHEIM", items: [{ title: "x", unit_price_cents: 100 }] });
    });

    it("Zugang anlegen ist idempotent; Link nur einmal sichtbar und nur als Hash gespeichert", async () => {
      access = (await owner.post(`/api/guilds/${gid}/portal/customers`, { contact_id: alice.id })).json;
      expect(access.label).toContain("Alice");
      expect((await owner.post(`/api/guilds/${gid}/portal/customers`, { contact_id: alice.id })).json.id).toBe(access.id);
      link = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, { days: 3 })).json;
      expect(link.path).toMatch(/^\/portal\/[A-Za-z0-9_-]{40,}$/);
      const tok = link.path.split("/")[2];
      const rows = await db`SELECT token_hash FROM portal_links WHERE access_id = ${access.id}`;
      expect(rows.length).toBe(1);
      expect(rows[0].token_hash).not.toContain(tok);
      expect(rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/);
      const list = JSON.stringify((await owner.get(`/api/guilds/${gid}/portal/customers`)).json) + JSON.stringify((await owner.get(`/api/guilds/${gid}/portal/customers/${access.id}`)).json);
      expect(list).not.toContain(tok);
    });
    it("ohne Sitzung: API 401 (einheitlich), Seitenhülle statisch", async () => {
      const c = anon();
      for (const p of ["/me", "/documents", `/documents/${quote.id}`, "/files", "/messages"]) expect((await c.get(`/portal/api${p}`)).status).toBe(401);
      const shell = await c.get("/portal");
      expect(shell.status).toBe(200);
      expect(shell.headers.get("content-security-policy")).toContain("script-src 'self'");
      expect(shell.text).toContain("/pub/portal.js");
    });
    it("GET auf den Link verbraucht ihn nicht; POST löst ihn genau einmal ein und setzt ein HttpOnly-Cookie", async () => {
      const c = anon();
      const g = await c.get(link.path);
      expect(g.status).toBe(200); expect(g.text).toContain("<form");
      expect((await c.get(link.path)).status).toBe(200);
      const p = await c.post(link.path, {}, { origin: BASE! });
      expect(p.status).toBe(303); expect(p.headers.get("location")).toBe("/portal");
      const sc = p.headers.getSetCookie().join(";");
      expect(sc).toMatch(/nx_portal=/); expect(sc).toMatch(/HttpOnly/i); expect(sc).toMatch(/Path=\/portal/); expect(sc).toMatch(/SameSite=Lax/i);
      portalClient = c;
      const again = await anon().post(link.path, {});
      expect(again.status).toBe(410);
      expect(again.text).toContain("nicht mehr gültig");
    });
    let portalClient: Client;
    it("ungültige/erfundene Token verhalten sich gleich", async () => {
      const a = await anon().post("/portal/" + "A".repeat(43), {});
      const b = await anon().post("/portal/kurz", {});
      expect(a.status).toBe(410);
      expect([404, 410]).toContain(b.status);
    });
    it("Kunde sieht nur seine Belege – keine Entwürfe, keine fremden", async () => {
      const me = (await portalClient.get("/portal/api/me")).json;
      expect(me.customer).toContain("Alice");
      const docs = (await portalClient.get("/portal/api/documents")).json;
      expect(docs.map((d: any) => d.id).sort()).toEqual([quote.id, invoice.id].sort());
      expect(JSON.stringify(docs)).not.toContain("ENTWURF-GEHEIM");
      expect((await portalClient.get(`/portal/api/documents/${bobQuote.id}`)).status).toBe(404);
      expect((await portalClient.get(`/portal/api/documents/${bobQuote.id}/pdf`)).status).toBe(404);
      expect((await portalClient.get(`/portal/api/documents/doesnotexist1234`)).status).toBe(404);
      expect((await portalClient.post(`/portal/api/documents/${bobQuote.id}/decision`, { decision: "accepted", name: "Mallory" }, PH)).status).toBe(404);
      const st = (await owner.get(`/api/guilds/${gid}/documents/${bobQuote.id}`)).json.status;
      expect(st).toBe("sent");
    });
    it("Beleg-Details enthalten Positionen, Summen und keine internen Felder", async () => {
      const d = (await portalClient.get(`/portal/api/documents/${quote.id}`)).json;
      expect(d.items[0].title).toContain("Beratung");
      expect(d.totals.gross_cents).toBe(23800);
      expect(d.can_decide).toBe(true);
      expect(JSON.stringify(d)).not.toMatch(/created_by|profile_snapshot|guild_id/);
    });
    it("PDF-Download liefert ein gültiges PDF", async () => {
      const r = await portalClient.get(`/portal/api/documents/${invoice.id}/pdf`);
      expect(r.status).toBe(200);
      expect(r.headers.get("content-type")).toBe("application/pdf");
      expect(r.headers.get("content-disposition")).toContain("attachment");
      expect(r.buf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(r.buf.subarray(-6).toString()).toContain("%%EOF");
    });
    it("Schreibende Aufrufe brauchen Header und gleiche Herkunft (CSRF)", async () => {
      expect((await portalClient.post(`/portal/api/messages`, { body: "hi" })).status).toBe(403);
      expect((await portalClient.post(`/portal/api/messages`, { body: "hi" }, { ...PH, origin: "https://evil.example" })).status).toBe(403);
    });
    it("Angebot annehmen: Status im CRM, Verlauf, Benachrichtigung; zweite Entscheidung abgelehnt", async () => {
      expect((await portalClient.post(`/portal/api/documents/${quote.id}/decision`, { decision: "accepted" }, PH)).status).toBe(400); // Name fehlt
      const r = await portalClient.post(`/portal/api/documents/${quote.id}/decision`, { decision: "accepted", name: "Alice Alpha", note: "Gerne!" }, PH);
      expect(r.status).toBe(200);
      expect((await owner.get(`/api/guilds/${gid}/documents/${quote.id}`)).json.status).toBe("accepted");
      const acts = (await owner.get(`/api/guilds/${gid}/activities?contact_id=${alice.id}`)).json;
      expect(JSON.stringify(acts)).toContain("im Kundenportal angenommen");
      expect((await portalClient.post(`/portal/api/documents/${quote.id}/decision`, { decision: "declined" }, PH)).status).toBe(400);
      expect((await owner.get(`/api/guilds/${gid}/documents/${quote.id}`)).json.status).toBe("accepted");
      const n = (await owner.get("/api/notifications")).json;
      expect(JSON.stringify(n)).toContain("angenommen");
      expect((await portalClient.post(`/portal/api/documents/${invoice.id}/decision`, { decision: "declined" }, PH)).status).toBe(400); // Rechnung nicht beantwortbar
      const [dec] = await db`SELECT decision, signer_name, ip_hash FROM portal_decisions WHERE document_id = ${quote.id}`;
      expect(dec.signer_name).toBe("Alice Alpha"); expect(dec.ip_hash).toMatch(/^[0-9a-f]+$/);
    });
    it("Dateien: nur freigegebene sind sichtbar und ladbar", async () => {
      const up = (await owner.post("/api/uploads", { name: "angebot-anlage.txt", size: 11, mime: "text/plain", guildId: gid, folder: "/" })).json;
      const putRes = await fetch(`${BASE}/api/uploads/${up.id}?offset=0`, { method: "PUT", headers: { cookie: owner.cookie, "content-type": "application/octet-stream" }, body: "hallo welt\n" });
      expect(putRes.status).toBeLessThan(300);
      const up2 = (await owner.post("/api/uploads", { name: "intern.txt", size: 3, mime: "text/plain", guildId: gid, folder: "/" })).json;
      await fetch(`${BASE}/api/uploads/${up2.id}?offset=0`, { method: "PUT", headers: { cookie: owner.cookie, "content-type": "application/octet-stream" }, body: "abc" });
      expect((await portalClient.get("/portal/api/files")).json).toEqual([]);
      expect((await portalClient.get(`/portal/api/files/${up.id}/download`)).status).toBe(404);
      expect((await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/files`, { file_ids: [up.id] })).json.shared).toBe(1);
      const l = (await portalClient.get("/portal/api/files")).json;
      expect(l.map((f: any) => f.name)).toEqual(["angebot-anlage.txt"]);
      const dl = await portalClient.get(`/portal/api/files/${up.id}/download`);
      expect(dl.status).toBe(200); expect(dl.text).toBe("hallo welt\n");
      expect(dl.headers.get("content-disposition")).toContain("attachment");
      expect((await portalClient.get(`/portal/api/files/${up2.id}/download`)).status).toBe(404);
      // fremde Datei (anderer Server) lässt sich nicht freigeben
      expect((await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/files`, { file_ids: ["nope"] })).status).toBe(400);
    });
    it("Nachrichten: Kunde → Team (Benachrichtigung, CRM-Notiz) und Team → Kunde", async () => {
      expect((await portalClient.post(`/portal/api/messages`, { body: "  " }, PH)).status).toBe(400);
      expect((await portalClient.post(`/portal/api/messages`, { body: "Wann liefert ihr?" }, PH)).status).toBe(200);
      const d = (await owner.get(`/api/guilds/${gid}/portal/customers/${access.id}`)).json;
      expect(d.messages[0].body).toBe("Wann liefert ihr?");
      expect((await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/messages`, { body: "Nächste Woche." })).status).toBe(200);
      const m = (await portalClient.get("/portal/api/messages")).json;
      expect(m.map((x: any) => x.direction)).toEqual(["in", "out"]);
      expect(JSON.stringify((await owner.get(`/api/guilds/${gid}/activities?contact_id=${alice.id}`)).json)).toContain("Wann liefert ihr?");
    });
    it("Nachrichten-Limit je Stunde", async () => {
      let last = 0;
      for (let i = 0; i < 12; i++) last = (await portalClient.post(`/portal/api/messages`, { body: "spam " + i }, PH)).status;
      expect([400, 429]).toContain(last);
    });
    it("Abgelaufene und widerrufene Links funktionieren nicht; Sperren beendet Sitzungen", async () => {
      const l1 = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, { days: 1 })).json;
      await db`UPDATE portal_links SET expires_at = now() - interval '1 minute' WHERE token_hash = encode(sha256(${l1.path.split("/")[2]}::bytea), 'hex')`;
      expect((await anon().post(l1.path, {})).status).toBe(410);
      const l2 = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, { days: 1 })).json;
      expect((await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/revoke`, {})).status).toBe(200);
      expect((await anon().post(l2.path, {})).status).toBe(410);
      expect((await portalClient.get("/portal/api/me")).status).toBe(401); // Sitzungen beendet
    });
    it("Deaktivierter Zugang: neue Links lassen sich nicht erzeugen, alte nicht einlösen", async () => {
      const l3 = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, {})).json;
      await owner.patch(`/api/guilds/${gid}/portal/customers/${access.id}`, { enabled: false });
      expect((await anon().post(l3.path, {})).status).toBe(410);
      expect((await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, {})).status).toBe(400);
      await owner.patch(`/api/guilds/${gid}/portal/customers/${access.id}`, { enabled: true });
    });
    it("Firmen-Zugang sieht Belege der Firma und ihrer Kontakte, aber nicht fremder Firmen", async () => {
      const ca = (await owner.post(`/api/guilds/${gid}/contacts`, { first_name: "Carl", last_name: "Chef", company_id: company.id })).json;
      const cq = await mkDoc("quote", ca, 7000);
      const acc = (await owner.post(`/api/guilds/${gid}/portal/customers`, { company_id: company.id, scope: "company" })).json;
      const lk = (await owner.post(`/api/guilds/${gid}/portal/customers/${acc.id}/link`, {})).json;
      const c = anon(); await c.post(lk.path, {});
      const docs = (await c.get("/portal/api/documents")).json;
      expect(docs.map((d: any) => d.id)).toEqual([cq.id]);
    });
    it("Verwaltung nur für Mitglieder; Portal-Sitzung gibt keinen Zugriff auf die App-API", async () => {
      const out = await newUser("fremd2");
      expect((await out.get(`/api/guilds/${gid}/portal/customers`)).status).toBe(403);
      expect((await out.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, {})).status).toBe(403);
      const c = anon(); const lk = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, {})).json; await c.post(lk.path, {});
      expect(c.cookie).toContain("nx_portal");
      expect((await c.get(`/api/guilds/${gid}/documents`)).status).toBe(401);
      expect((await c.get(`/api/guilds/${gid}/contacts`)).status).toBe(401);
    });
    it("Abmelden beendet die Sitzung", async () => {
      const c = anon(); const lk = (await owner.post(`/api/guilds/${gid}/portal/customers/${access.id}/link`, {})).json; await c.post(lk.path, {});
      expect((await c.get("/portal/api/me")).status).toBe(200);
      expect((await c.post("/portal/api/logout", {}, PH)).status).toBe(200);
      expect((await c.get("/portal/api/me")).status).toBe(401);
    });
    it("Logs enthalten keinen Token (redactUrl)", async () => {
      const { redactUrl } = await import("../src/lib/security.js");
      expect(redactUrl(link.path)).toBe("/portal/[token]");
      expect(redactUrl("/portal/api/me")).toBe("/portal/api/me");
    });
  });
});
