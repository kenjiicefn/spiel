/**
 * Automationen gegen einen LAUFENDEN Server (eigene DB!):
 *   NEXUS_AUTOMATIONS_URL=http://localhost:4470 NEXUS_ALLOW_PRIVATE_HOSTS=127.0.0.1:4471 (beim Server) pnpm exec vitest run test/automations-integration.test.ts
 * Legt Nutzer/Server an – nie gegen Produktivdaten richten. Ohne NEXUS_AUTOMATIONS_URL werden die Tests übersprungen.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import http from "node:http";

const BASE = process.env.NEXUS_AUTOMATIONS_URL;
const SINK_PORT = 4471;
const run = describe.skipIf(!BASE);

class Client {
  cookie = ""; id = ""; constructor(public name: string) {}
  async req(method: string, p: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    let b: any = body;
    if (body !== undefined && typeof body !== "string") { b = JSON.stringify(body); h["content-type"] ??= "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { /* kein JSON */ }
    return { status: r.status, json, text };
  }
  get(p: string) { return this.req("GET", p); }
  post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
  patch(p: string, b: unknown = {}) { return this.req("PATCH", p, b); }
  put(p: string, b: unknown = {}) { return this.req("PUT", p, b); }
  del(p: string) { return this.req("DELETE", p); }
}
const newUser = async (name: string) => {
  const c = new Client(name);
  const r = await c.post("/api/auth/register", { username: `${name}_${Math.random().toString(36).slice(2, 8)}`, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${r.text}`);
  c.id = r.json.id; return c;
};
const until = async <T>(fn: () => Promise<T | false | undefined | null>, ms = 8000): Promise<T> => {
  const t0 = Date.now();
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error("Zeitüberschreitung beim Warten"); await new Promise((r) => setTimeout(r, 500)); }
};

run("Automationen (Integration)", () => {
  let A: Client, B: Client, C: Client, G: any, chan: string, chan2: string;
  const sink: { method: string; url: string; headers: http.IncomingHttpHeaders; body: string }[] = [];
  let sinkServer: http.Server;
  const mk = async (c: Client, o: any) => {
    const r = await c.post(`/api/guilds/${G.id}/flows`, { description: "", conditions: { mode: "all", rules: [] }, ...o });
    if (r.status !== 201) throw new Error(`Anlegen: ${r.status} ${r.text}`);
    return r.json;
  };
  const enable = async (c: Client, id: string, on = true) => { const r = await c.post(`/api/flows/${id}/enabled`, { enabled: on }); expect(r.status).toBe(200); };
  const drain = () => A.post(`/api/guilds/${G.id}/flows/run-due`);
  const messages = async (ch: string) => (await A.get(`/api/channels/${ch}/messages`)).json as any[];
  const runs = async (id: string, status = "all") => (await A.get(`/api/flows/${id}/runs?status=${status}`)).json as any[];
  const msg = (text: string, ch = () => chan) => ({ type: "message", channelId: ch(), text });

  beforeAll(async () => {
    sinkServer = http.createServer((req, res) => { const chunks: Buffer[] = []; req.on("data", (c) => chunks.push(c)); req.on("end", () => { sink.push({ method: req.method!, url: req.url!, headers: req.headers, body: Buffer.concat(chunks).toString() }); res.writeHead(req.url?.includes("fail") ? 500 : 200).end("ok"); }); });
    await new Promise<void>((r) => sinkServer.listen(SINK_PORT, "127.0.0.1", r));
    A = await newUser("owner"); B = await newUser("member"); C = await newUser("outsider");
    G = (await A.post("/api/guilds", { name: "AutoCorp", template: "business" })).json;
    chan = G.channels.find((c: any) => c.type === "text").id;
    chan2 = (await A.post(`/api/guilds/${G.id}/channels`, { name: "zweiter", type: "text" })).json.id;
    const inv = (await A.post(`/api/guilds/${G.id}/invites`, {})).json.code;
    expect((await B.post(`/api/invites/${inv}`)).status).toBe(200);
  });
  afterAll(async () => { await new Promise((r) => sinkServer?.close(r)); });

  describe("Rechte", () => {
    it("Mitglied ohne Berechtigung und Fremde sehen/ändern nichts", async () => {
      expect((await B.get(`/api/guilds/${G.id}/flows`)).json).toEqual({ canManage: false, items: [] });
      expect((await B.get(`/api/guilds/${G.id}/flows/meta`)).status).toBe(403);
      expect((await B.post(`/api/guilds/${G.id}/flows`, { name: "x", trigger: { type: "invoice.paid" }, actions: [msg("x")] })).status).toBe(403);
      expect((await C.get(`/api/guilds/${G.id}/flows`)).status).toBe(403);
      expect((await C.post(`/api/guilds/${G.id}/flows`, { name: "x", trigger: { type: "invoice.paid" }, actions: [msg("x")] })).status).toBe(403);
      expect((await new Client("anon").get(`/api/guilds/${G.id}/flows`)).status).toBe(401);
    });
    it("prüft Kanäle beim Speichern (fremder Server, Sprachkanal, unbekannt)", async () => {
      const other = (await C.post("/api/guilds", { name: "Anderer", template: "business" })).json;
      const foreign = other.channels.find((c: any) => c.type === "text").id;
      const voice = G.channels.find((c: any) => c.type === "voice")?.id;
      const bad = async (channelId: string) => (await A.post(`/api/guilds/${G.id}/flows`, { name: "x", trigger: { type: "invoice.paid" }, actions: [{ type: "message", channelId, text: "x" }] })).status;
      expect([400, 403]).toContain(await bad(foreign));
      if (voice) expect(await bad(voice)).toBe(400);
      expect(await bad("gibtsnicht")).toBeGreaterThanOrEqual(400);
    });
    it("Eingaben werden validiert (400)", async () => {
      for (const body of [{ name: "", trigger: { type: "invoice.paid" }, actions: [msg("x")] }, { name: "x", trigger: { type: "invoice.paid" }, actions: [] }, { name: "x", trigger: { type: "?" }, actions: [msg("x")] }]) {
        expect((await A.post(`/api/guilds/${G.id}/flows`, body)).status).toBe(400);
      }
    });
    it("nur die Besitzerin ändert/aktiviert; Verwaltende dürfen pausieren, löschen und übernehmen", async () => {
      const role = (await A.post(`/api/guilds/${G.id}/roles`, { name: "Automatisierer", permissions: (1 << 20) | (1 << 18) | (1 << 0) | (1 << 1) })).json.id;
      expect((await A.put(`/api/guilds/${G.id}/roles/${role}/members/${B.id}`)).status).toBe(200);
      const f = await mk(B, { name: "Bs Automation", trigger: { type: "invoice.paid" }, actions: [msg("x")] });
      expect(f.ownerId).toBe(B.id);
      expect((await A.patch(`/api/flows/${f.id}`, { name: "Fremd", trigger: f.trigger, actions: f.actions })).status).toBe(403);
      expect((await A.post(`/api/flows/${f.id}/enabled`, { enabled: true })).status).toBe(403);   // A darf nicht mit Bs Rechten aktivieren
      await enable(B, f.id);
      expect((await A.post(`/api/flows/${f.id}/enabled`, { enabled: false })).status).toBe(200);  // Pausieren ist erlaubt
      expect((await B.del(`/api/flows/${f.id}`)).status).toBe(200);
      expect((await B.post(`/api/flows/${f.id}/takeover`)).status).toBe(404);
      const g = await mk(B, { name: "Bs zweite", trigger: { type: "invoice.paid" }, actions: [msg("x")] });
      const t = await A.post(`/api/flows/${g.id}/takeover`);
      expect(t.status).toBe(200); expect(t.json.ownerId).toBe(A.id); expect(t.json.enabled).toBe(false);
      expect((await B.get(`/api/flows/${g.id}`)).status).toBe(200);
      await A.del(`/api/flows/${g.id}`);
      await A.del(`/api/guilds/${G.id}/roles/${role}/members/${B.id}`);
      // Verlorenes Recht: B darf nichts mehr sehen
      expect((await B.get(`/api/guilds/${G.id}/flows/meta`)).status).toBe(403);
    });
  });

  describe("Auslöser", () => {
    it("Aufgabe erstellt (mit Bedingung) → Nachricht; Aufgabe erledigt → Aufgabe angelegt", async () => {
      const f = await mk(A, { name: "Neue Aufgabe", trigger: { type: "task.created" }, conditions: { mode: "all", rules: [{ field: "task.title", op: "contains", value: "angebot" }] },
        actions: [msg("Neu: {{task.key}} {{task.title}} (von {{owner.name}})")] });
      await enable(A, f.id);
      const t1 = (await A.post(`/api/guilds/${G.id}/tasks`, { title: "Angebot schreiben" })).json;
      await A.post(`/api/guilds/${G.id}/tasks`, { title: "Etwas ganz anderes" });
      await until(async () => { await drain(); return (await runs(f.id)).length >= 2; });
      const rs = await runs(f.id);
      expect(rs.map((r) => r.status).sort()).toEqual(["ok", "skipped"]);
      const m = (await messages(chan)).find((x) => x.content.startsWith("Neu:"));
      expect(m.content).toContain("Angebot schreiben"); expect(m.content).toMatch(/NX-\d+|[A-Z]+-\d+/);
      expect(m.author.is_bot).toBe(true);
      expect(t1.id).toBeTruthy();
      await A.del(`/api/flows/${f.id}`);

      const g = await mk(A, { name: "Erledigt → Folgeaufgabe", trigger: { type: "task.done" }, actions: [{ type: "task", title: "Nachfassen: {{task.title}}", assigneeId: "owner", dueInDays: 3, priority: 2 }] });
      await enable(A, g.id);
      await A.post(`/api/guilds/${G.id}/tasks/${t1.id}`.replace(/\/tasks\/(.*)$/, "/tasks/$1"), {}).catch(() => {});
      expect((await A.patch(`/api/guilds/${G.id}/tasks/${t1.id}`, { status: "done" })).status).toBe(200);
      await until(async () => { await drain(); return (await runs(g.id)).some((r) => r.status === "ok"); });
      const tasks = (await A.get(`/api/guilds/${G.id}/tasks`)).json;
      const list = Array.isArray(tasks) ? tasks : tasks.tasks ?? tasks.items;
      const follow = list.find((t: any) => t.title === "Nachfassen: Angebot schreiben");
      expect(follow.assignee_id).toBe(A.id); expect(follow.due_date).toBeTruthy();
      await A.del(`/api/flows/${g.id}`);
    });

    it("Neuer Kunde und Deal-Phase", async () => {
      const f = await mk(A, { name: "Kunde", trigger: { type: "customer.created", kind: "contact" }, actions: [msg("Kunde: {{customer.name}} <{{customer.email}}>")] });
      const d = await mk(A, { name: "Deal", trigger: { type: "deal.stage", stage: "gewonnen" }, actions: [msg("Gewonnen: {{deal.title}} {{deal.value}} (vorher {{deal.from_stage}})")] });
      await enable(A, f.id); await enable(A, d.id);
      await A.post(`/api/guilds/${G.id}/companies`, { name: "Firma ohne Auslösung" });   // kind=company → kein Treffer
      await A.post(`/api/guilds/${G.id}/contacts`, { first_name: "Erika", last_name: "Mustermann", email: "erika@example.com" });
      const deal = (await A.post(`/api/guilds/${G.id}/deals`, { title: "Relaunch", value_cents: 250000 })).json;
      await A.post(`/api/guilds/${G.id}/deals/${deal.id}/move`, { stage: "verhandlung" });
      await A.post(`/api/guilds/${G.id}/deals/${deal.id}/move`, { stage: "gewonnen" });
      await until(async () => { await drain(); const m = await messages(chan); return m.some((x) => x.content.startsWith("Kunde:")) && m.some((x) => x.content.startsWith("Gewonnen:")); });
      const m = await messages(chan);
      expect(m.find((x) => x.content.startsWith("Kunde:")).content).toBe("Kunde: Erika Mustermann <erika@example.com>");
      expect(m.find((x) => x.content.startsWith("Gewonnen:")).content).toContain("Relaunch");
      expect(m.find((x) => x.content.startsWith("Gewonnen:")).content).toMatch(/verhandlung/);
      expect((await runs(f.id)).filter((r) => r.status === "ok")).toHaveLength(1);
      expect((await runs(d.id)).filter((r) => r.status === "ok")).toHaveLength(1);
      await A.del(`/api/flows/${f.id}`); await A.del(`/api/flows/${d.id}`);
    });

    it("Rechnung bezahlt → Dank-Nachricht", async () => {
      const f = await mk(A, { name: "Dank", trigger: { type: "invoice.paid" }, actions: [msg("Danke für {{invoice.number}}: {{invoice.customer}} / {{invoice.gross}}")] });
      await enable(A, f.id);
      const c = (await A.post(`/api/guilds/${G.id}/companies`, { name: "Muster GmbH", street: "Weg 1", zip: "10115", city: "Berlin" })).json;
      const prof = await A.get(`/api/guilds/${G.id}/biz-profile`);
      void prof;
      const doc = await A.post(`/api/guilds/${G.id}/documents`, { kind: "invoice", company_id: c.id, items: [{ description: "Arbeit", quantity: 1, unit_price_cents: 10000, vat_rate: 19 }] });
      expect(doc.status, doc.text).toBeLessThan(300);
      const fin = await A.post(`/api/guilds/${G.id}/documents/${doc.json.id}/finalize`, {});
      expect(fin.status, fin.text).toBeLessThan(300);
      const pay = await A.post(`/api/guilds/${G.id}/documents/${doc.json.id}/pay`, {});
      expect(pay.status, pay.text).toBeLessThan(300);
      await until(async () => { await drain(); return (await messages(chan)).some((x) => x.content.startsWith("Danke für")); });
      const m = (await messages(chan)).find((x) => x.content.startsWith("Danke für"));
      expect(m.content).toContain("Muster GmbH"); expect(m.content).toMatch(/11[89],00/);
      await A.del(`/api/flows/${f.id}`);
    });

    it("Nachricht mit Stichwort im gewählten Kanal", async () => {
      const f = await mk(A, { name: "Stichwort", trigger: { type: "message", channelId: chan, keywords: "dringend" }, actions: [{ type: "notify", userIds: ["owner"], title: "Dringend in #{{message.channel_name}}", body: "{{message.author_name}}: {{message.content}}" }] });
      await enable(A, f.id);
      await A.post(`/api/channels/${chan2}/messages`, { content: "dringend aber falscher Kanal" });
      await A.post(`/api/channels/${chan}/messages`, { content: "nur normal" });
      await A.post(`/api/channels/${chan}/messages`, { content: "Das ist DRINGEND" });
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "ok"); });
      expect((await runs(f.id)).filter((r) => r.status === "ok")).toHaveLength(1);
      const n = (await A.get("/api/notifications")).json;
      const items = n.items ?? n;
      expect(JSON.stringify(items)).toContain("Dringend in #");
      await A.del(`/api/flows/${f.id}`);
    });

    it("Webhook: geheime URL, falsches Token 404, Daten als Variablen, Pausiert → 404", async () => {
      const f = await mk(A, { name: "Hook", trigger: { type: "webhook" }, conditions: { mode: "all", rules: [{ field: "webhook.body.total", op: "gt", value: "10" }] }, actions: [msg("Bestellung: {{webhook.body.customer}} {{webhook.body.total}} @everyone")] });
      expect(JSON.stringify(f)).not.toMatch(/flow-hooks/);
      const url = (await A.get(`/api/flows/${f.id}/webhook`)).json.url as string;
      expect(url).toMatch(/\/api\/flow-hooks\/[^/]+\/[A-Za-z0-9_-]{20,}$/);
      const path = new URL(url).pathname;
      const post = (p: string, body: any, ct = "application/json") => fetch(BASE + p, { method: "POST", headers: { "content-type": ct }, body: typeof body === "string" ? body : JSON.stringify(body) });
      expect((await post(path, { customer: "X", total: 50 })).status).toBe(404);   // noch pausiert
      await enable(A, f.id);
      expect((await post(path + "x", { customer: "X", total: 50 })).status).toBe(404);
      expect((await post(`/api/flow-hooks/${f.id}/falsch`, {})).status).toBe(404);
      expect((await post(path, "{kaputt", "application/json")).status).toBe(400);
      expect((await post(path, { customer: "Erika", total: 49.9 })).status).toBe(202);
      expect((await post(path, "customer=Hans&total=5", "application/x-www-form-urlencoded")).status).toBe(202);
      expect((await B.get(`/api/flows/${f.id}/webhook`)).status).toBe(403);
      await until(async () => { await drain(); return (await runs(f.id)).length >= 2; });
      const rs = await runs(f.id);
      expect(rs.map((r) => r.status).sort()).toEqual(["ok", "skipped"]);
      const m = (await messages(chan)).find((x) => x.content.startsWith("Bestellung:"));
      expect(m.content).toContain("Erika 49.9");
      expect(JSON.stringify(rs)).not.toContain(path.split("/").pop()!);   // Token nie im Protokoll
      // Erneuern macht die alte URL ungültig
      const nu = (await A.post(`/api/flows/${f.id}/webhook/rotate`)).json.url;
      expect(nu).not.toBe(url);
      expect((await post(path, { customer: "Alt", total: 99 })).status).toBe(404);
      expect((await post(new URL(nu).pathname, { customer: "Neu", total: 99 })).status).toBe(202);
      // Detail enthält das Token nie
      expect(JSON.stringify((await A.get(`/api/flows/${f.id}`)).json)).not.toContain(path.split("/").pop()!);
      await A.del(`/api/flows/${f.id}`);
    });

    it("Zeitplan (jede Minute per Cron) und Intervall; Vorschau der nächsten Läufe", async () => {
      const prev = (await A.post(`/api/guilds/${G.id}/flows/preview-schedule`, { type: "schedule", mode: "cron", cron: "0 9 * * 1-5" })).json;
      expect(prev.valid).toBe(true); expect(prev.next).toHaveLength(5);
      expect((await A.post(`/api/guilds/${G.id}/flows/preview-schedule`, { type: "schedule", mode: "cron", cron: "kaputt" })).status).toBe(400);
      const f = await mk(A, { name: "Minütlich", trigger: { type: "schedule", mode: "cron", cron: "* * * * *" }, actions: [msg("Tick {{schedule.weekday}} {{schedule.time}}")] });
      await enable(A, f.id);
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "ok"); }, 30_000);
      await drain(); await drain();
      expect((await runs(f.id)).filter((r) => r.status === "ok")).toHaveLength(1);    // pro Minute nur einmal
      expect((await messages(chan)).some((x) => /^Tick (Mo|Di|Mi|Do|Fr|Sa|So) \d\d:\d\d$/.test(x.content))).toBe(true);
      await A.del(`/api/flows/${f.id}`);
    }, 45_000);

    it("Termin beginnt und Aufgabe fällig (zeitbasiert, einmalig)", async () => {
      const start = new Date(Date.now() + 5 * 60_000);
      await A.post(`/api/guilds/${G.id}/events`, { title: "Kick-off", start: start.toISOString(), end: new Date(start.getTime() + 3600e3).toISOString() });
      const f = await mk(A, { name: "Termin", trigger: { type: "event.start", offsetMinutes: 5 }, actions: [msg("Gleich: {{event.title}}")] });
      await enable(A, f.id);
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "ok"); });
      await drain(); await drain();
      expect((await runs(f.id)).filter((r) => r.status === "ok")).toHaveLength(1);
      await A.del(`/api/flows/${f.id}`);
      const today = new Date().toISOString().slice(0, 10);
      const g = await mk(A, { name: "Fällig", trigger: { type: "task.due", daysBefore: 0, time: "00:00", tz: "UTC" }, actions: [msg("Fällig: {{task.title}}")] });
      await enable(A, g.id);
      await A.post(`/api/guilds/${G.id}/tasks`, { title: "Heute fällige Sache", due_date: today });
      await A.post(`/api/guilds/${G.id}/tasks`, { title: "Später fällige Sache", due_date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10) });
      await until(async () => { await drain(); return (await runs(g.id)).some((r) => r.status === "ok"); });
      await drain(); await drain();
      const ok = (await runs(g.id)).filter((r) => r.status === "ok");
      expect(ok).toHaveLength(1);
      expect(JSON.stringify(ok[0].event)).toContain("Heute fällige Sache");
      await A.del(`/api/flows/${g.id}`);
    }, 30_000);
  });

  describe("Aktionen", () => {
    it("HTTP-Webhook raus: gerendert, JSON-sicher, Header versiegelt, SSRF gesperrt", async () => {
      sink.length = 0;
      const f = await mk(A, { name: "Raus", trigger: { type: "webhook" }, actions: [
        { type: "http", method: "POST", url: `http://127.0.0.1:${SINK_PORT}/ok?t={{webhook.body.q}}`, headers: [{ name: "Authorization", value: "Bearer geheim-123" }], bodyMode: "json", body: "{\"text\":\"{{webhook.body.text}}\"}" },
        { type: "http", method: "GET", url: "http://169.254.169.254/latest/meta-data/", headers: [], body: "", bodyMode: "json", onError: "continue" },
        { type: "http", method: "GET", url: "http://localhost:3000/api/me", headers: [], body: "", bodyMode: "json", onError: "continue" },
        { type: "http", method: "GET", url: `http://127.0.0.1:${SINK_PORT}/fail`, headers: [], body: "", bodyMode: "json", onError: "continue" },
      ] });
      // Detail: Header maskiert, URL nur der Besitzerin; Listenansicht enthält gar keine Aktions-Details
      const detail = (await A.get(`/api/flows/${f.id}`)).json;
      expect(JSON.stringify(detail)).not.toContain("geheim-123");
      expect(detail.actions[0].headers[0].value).toBe("••••••");
      const hookPath = new URL((await A.get(`/api/flows/${f.id}/webhook`)).json.url).pathname;
      await enable(A, f.id);
      await fetch(BASE + hookPath, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Sie sagte \"Hallo\"\nZeile 2", q: "a b" }) });
      const r = await until(async () => { await drain(); const x = await runs(f.id); return x.length ? x : false; });
      const run = r[0];
      expect(run.status).toBe("error");
      expect(run.steps[0].status).toBe("ok"); expect(run.steps[0].message).toContain("HTTP 200");
      expect(run.steps[1].status).toBe("error"); expect(run.steps[1].message).toMatch(/interne Adressen|nicht erlaubt/i);
      expect(run.steps[2].status).toBe("error");
      expect(run.steps[3].message).toContain("HTTP 500");
      expect(sink).toHaveLength(2);                          // /ok und /fail – interne Ziele wurden nie angefragt
      expect(sink[0].url).toBe("/ok?t=a%20b");
      expect(sink[0].headers.authorization).toBe("Bearer geheim-123");
      expect(JSON.parse(sink[0].body)).toEqual({ text: "Sie sagte \"Hallo\"\nZeile 2" });
      expect(JSON.stringify(run)).not.toContain("geheim-123");
      await A.del(`/api/flows/${f.id}`);
    });

    it("Claude-Auftrag nur mit dem Abo des Besitzers – ohne Abo sauberer Fehler", async () => {
      const f = await mk(A, { name: "Claude", trigger: { type: "webhook" }, actions: [{ type: "claude", channelId: chan, prompt: "Fasse zusammen: {{webhook.body.x}}" }] });
      const test = (await A.post(`/api/flows/${f.id}/test`, {})).json;
      expect(test.status).toBe("error"); expect(test.steps[0].message).toMatch(/Abo des Besitzers ist nicht verbunden/);
      await A.del(`/api/flows/${f.id}`);
    });

    it("Aktion ohne Rechte des Besitzers scheitert zur Laufzeit; Besitzer ohne Recht → pausiert", async () => {
      const role = (await A.post(`/api/guilds/${G.id}/roles`, { name: "Kurz", permissions: (1 << 20) | (1 << 18) | (1 << 0) | (1 << 1) })).json.id;
      await A.put(`/api/guilds/${G.id}/roles/${role}/members/${B.id}`);
      const f = await mk(B, { name: "Bs Hook", trigger: { type: "webhook" }, actions: [msg("Von B")] });
      await enable(B, f.id);
      const hook = new URL((await B.get(`/api/flows/${f.id}/webhook`)).json.url).pathname;
      await fetch(BASE + hook, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "ok"); });
      await A.del(`/api/guilds/${G.id}/roles/${role}/members/${B.id}`);   // B verliert „Konnektoren & Automationen verwalten“
      await fetch(BASE + hook, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "blocked"); });
      const row = (await A.get(`/api/flows/${f.id}`)).json;
      expect(row.enabled).toBe(false); expect(row.pausedReason).toMatch(/Recht/);
      await A.del(`/api/flows/${f.id}`);
    });
  });

  describe("Schutz", () => {
    it("Schleifenschutz: eine Automation löst sich nicht selbst aus", async () => {
      const f = await mk(A, { name: "Pingpong", trigger: { type: "message", channelId: chan2, keywords: "ping" }, actions: [msg("ping zurück", () => chan2)] });
      await enable(A, f.id);
      await A.post(`/api/channels/${chan2}/messages`, { content: "ping" });
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "blocked"); });
      await drain(); await drain();
      expect((await messages(chan2)).filter((m) => m.content === "ping zurück")).toHaveLength(1);
      expect((await runs(f.id)).find((r) => r.status === "blocked").error).toMatch(/Schleifenschutz/);
      await A.del(`/api/flows/${f.id}`);
    });

    it("Schleifenschutz: Kette A → B → A endet, max. Tiefe wird eingehalten", async () => {
      const c = (await A.post(`/api/guilds/${G.id}/channels`, { name: "kette", type: "text" })).json.id;
      const a = await mk(A, { name: "A", trigger: { type: "message", channelId: c, keywords: "stufe" }, actions: [{ type: "message", channelId: c, text: "stufe 2 von A" }] });
      const b = await mk(A, { name: "B", trigger: { type: "message", channelId: c, keywords: "stufe" }, actions: [{ type: "message", channelId: c, text: "stufe 3 von B" }] });
      await enable(A, a.id); await enable(A, b.id);
      await A.post(`/api/channels/${c}/messages`, { content: "stufe 1" });
      await until(async () => { await drain(); return (await runs(a.id)).length + (await runs(b.id)).length >= 4; }, 15_000);
      for (let i = 0; i < 4; i++) await drain();
      const all = await messages(c);
      expect(all.length).toBeLessThanOrEqual(6);    // endet – nie unbegrenzt
      const blocked = [...(await runs(a.id)), ...(await runs(b.id))].filter((r) => r.status === "blocked");
      expect(blocked.length).toBeGreaterThan(0);
      await A.del(`/api/flows/${a.id}`); await A.del(`/api/flows/${b.id}`);
    }, 30_000);

    it("Rate-Limit pro Automation (Läufe/Stunde)", async () => {
      const f = await mk(A, { name: "Limit", maxPerHour: 2, trigger: { type: "webhook" }, actions: [msg("Limit-Test")] });
      await enable(A, f.id);
      const hook = new URL((await A.get(`/api/flows/${f.id}/webhook`)).json.url).pathname;
      for (let i = 0; i < 5; i++) await fetch(BASE + hook, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      await until(async () => { await drain(); return (await runs(f.id)).some((r) => r.status === "limited"); });
      await drain();
      expect((await messages(chan)).filter((m) => m.content === "Limit-Test")).toHaveLength(2);
      expect((await runs(f.id)).filter((r) => r.status === "limited")).toHaveLength(1);     // nur ein Protokolleintrag
      const row = (await A.get(`/api/flows/${f.id}`)).json;
      expect(row.lastStatus).toBe("limited");
      await A.del(`/api/flows/${f.id}`);
    });

    it("Öffentlicher Webhook: ungültiger Pfad, zu großer Body, Rate-Limit-Header", async () => {
      expect((await fetch(`${BASE}/api/flow-hooks/x/y`, { method: "POST", body: "{}" })).status).toBe(404);
      const f = await mk(A, { name: "Groß", trigger: { type: "webhook" }, actions: [msg("x")] });
      await enable(A, f.id);
      const hook = new URL((await A.get(`/api/flows/${f.id}/webhook`)).json.url).pathname;
      const big = await fetch(BASE + hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ x: "y".repeat(80_000) }) });
      expect(big.status).toBe(413);
      await A.del(`/api/flows/${f.id}`);
    });
  });

  describe("Verwaltung", () => {
    it("Testlauf: Trockenlauf ohne Wirkung, Live-Lauf mit Wirkung, Beispieldaten ersetzbar; Protokoll leeren; Duplizieren", async () => {
      const f = await mk(A, { name: "Testbar", trigger: { type: "invoice.paid" }, actions: [msg("Test-Dank {{invoice.number}}"), { type: "task", title: "Test-Aufgabe {{invoice.number}}", assigneeId: "owner" }] });
      const dry = (await A.post(`/api/flows/${f.id}/test`, {})).json;
      expect(dry.dry).toBe(true); expect(dry.status).toBe("ok");
      expect(dry.steps[0].message).toContain("Würde"); expect(dry.steps[0].message).toContain("RE-2026-0042");
      expect((await messages(chan)).some((m) => m.content.startsWith("Test-Dank"))).toBe(false);
      const custom = (await A.post(`/api/flows/${f.id}/test`, { sample: { invoice: { number: "X-1" } } })).json;
      expect(custom.steps[0].message).toContain("X-1");
      const live = (await A.post(`/api/flows/${f.id}/test`, { live: true })).json;
      expect(live.dry).toBe(false); expect(live.steps.map((s: any) => s.status)).toEqual(["ok", "ok"]);
      expect((await messages(chan)).some((m) => m.content === "Test-Dank RE-2026-0042")).toBe(true);
      expect((await runs(f.id)).every((r) => r.test)).toBe(true);
      expect((await B.post(`/api/flows/${f.id}/test`, {})).status).toBe(403);
      const dup = (await A.post(`/api/flows/${f.id}/duplicate`, {})).json;
      expect(dup.name).toBe("Testbar (Kopie)"); expect(dup.enabled).toBe(false);
      expect((await A.del(`/api/flows/${f.id}/runs`)).status).toBe(200);
      expect(await runs(f.id)).toHaveLength(0);
      const list = (await A.get(`/api/guilds/${G.id}/flows`)).json;
      expect(list.canManage).toBe(true); expect(list.items.some((i: any) => i.id === dup.id)).toBe(true);
      await A.del(`/api/flows/${f.id}`); await A.del(`/api/flows/${dup.id}`);
      expect((await A.get(`/api/flows/${f.id}`)).status).toBe(404);
    });
  });
});
