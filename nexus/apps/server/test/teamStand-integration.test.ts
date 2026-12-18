/**
 * Team-Stand gegen eine echte, frische Postgres-Datenbank (wird angelegt und am Ende gelöscht; übersprungen, wenn kein Postgres erreichbar ist).
 * Geprüft: Freigaben (Standard nur Aufgabenstatus), Feed nur mit Rechten des Betrachters + Freigabe der Person, Mail nur bei Postfach-Zugriff,
 * Wiki nur in sichtbaren Kanälen, Anwesenheit/„zuletzt geöffnet“ nur bei Freigabe, Claude-Aktivität ohne Eingaben, Rückblick-Daten (ohne Mail/Wiki-Titel/versteckte Personen),
 * Rückblick-Vorschau → Freigabe → Post, Übergabe-Notiz (Sichtbarkeit, Benachrichtigung).
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import postgres from "postgres";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";

const ADMIN = process.env.TEST_PG_URL ?? "postgres://nexus:nexus@localhost:5432/postgres";
const DB = "nx_vt_stand_" + Math.random().toString(36).slice(2, 8);
let reachable = false;
try { const a = postgres(ADMIN, { max: 1, connect_timeout: 2 }); await a`select 1`; await a.end(); reachable = true; } catch {}

describe.skipIf(!reachable)("Team-Stand (Datenbank)", () => {
  let app: any, sql: any, close: () => Promise<void>, dig: any, stand: any;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nx-stand-"));
  let anna = "", ben = "", cem = "", fremd = "", gid = "", tA = "", tB = "", tC = "", tF = "";
  let chPublic = "", chSecret = "", docPub = "", docSecret = "", taskB = "", docInvoice = "";
  const call = async (tok: string, method: string, url: string, body?: unknown) => {
    const r = await app.inject({ method, url, headers: { authorization: `Bearer ${tok}`, ...(body ? { "content-type": "application/json" } : {}) }, payload: body ? JSON.stringify(body) : undefined });
    return { status: r.statusCode as number, json: r.body ? JSON.parse(r.body) : null };
  };
  const feed = (tok: string, q = "range=today") => call(tok, "GET", `/api/guilds/${gid}/team/feed?${q}`);
  const setPrefs = (tok: string, b: object) => call(tok, "PUT", `/api/guilds/${gid}/team/stand/prefs`, b);

  beforeAll(async () => {
    const a = postgres(ADMIN, { max: 1 });
    await a.unsafe(`create database ${DB}`);
    await a.end();
    process.env.DATABASE_URL = ADMIN.replace(/\/[^/]*$/, "/" + DB);
    process.env.DATA_DIR = tmp;
    delete process.env.NEXUS_LOCAL;
    const db = await import("../src/lib/db.js");
    sql = db.sql; await db.migrate();
    const { createSession } = await import("../src/lib/auth.js");
    const { HttpError } = await import("../src/lib/access.js");
    const { ZodError } = await import("zod");
    const Fastify = (await import("fastify")).default;
    app = Fastify();
    app.setErrorHandler((err: any, _req: any, reply: any) => {
      if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
      if (err instanceof ZodError) return reply.code(400).send({ error: "zod" });
      return reply.code(500).send({ error: String(err.message) });
    });
    await (await import("../src/modules/team/routes.js")).routes(app);
    dig = await import("../src/modules/team/digests.js");
    stand = await import("../src/modules/team/standService.js");
    close = async () => { await app.close(); await db.sql.end({ timeout: 2 }); };
    const { id } = await import("../src/lib/ids.js");
    const { P, DEFAULT_EVERYONE } = await import("../src/lib/perms.js") as any;
    anna = id(); ben = id(); cem = id(); fremd = id(); gid = id();
    for (const [u, n] of [[anna, "anna"], [ben, "ben"], [cem, "cem"], [fremd, "fremd"]]) await sql`INSERT INTO users (id, username, display_name) VALUES (${u}, ${n + u.slice(0, 4)}, ${n})`;
    await sql`INSERT INTO guilds (id, name, owner_id) VALUES (${gid}, 'T', ${anna})`;
    await sql`INSERT INTO roles (id, guild_id, name, permissions, position, is_everyone) VALUES (${gid}, ${gid}, '@everyone', ${DEFAULT_EVERYONE}, 0, true)`;
    await sql`INSERT INTO members (guild_id, user_id) VALUES (${gid}, ${anna}), (${gid}, ${ben}), (${gid}, ${cem})`;
    [tA, tB, tC, tF] = await Promise.all([anna, ben, cem, fremd].map((u) => createSession(u)));
    await sql`INSERT INTO task_counters (guild_id, last_number, prefix) VALUES (${gid}, 2, 'NX')`;
    taskB = id();
    await sql`INSERT INTO tasks (id, guild_id, number, title, status, assignee_id, created_by, due_date) VALUES (${taskB}, ${gid}, 1, 'Angebot Müller', 'in_progress', ${ben}, ${ben}, current_date - 2)`;
    const t2 = id();
    await sql`INSERT INTO tasks (id, guild_id, number, title, status, assignee_id, created_by) VALUES (${t2}, ${gid}, 2, 'Cems Aufgabe VERSTECKT', 'todo', ${cem}, ${cem})`;
    await sql`INSERT INTO task_activity (id, task_id, actor_id, kind) VALUES (${id()}, ${taskB}, ${ben}, 'created')`;
    await sql`INSERT INTO task_activity (id, task_id, actor_id, kind, field, new_value) VALUES (${id()}, ${taskB}, ${ben}, 'changed', 'status', ${sql.json("in_progress")})`;
    await sql`INSERT INTO task_activity (id, task_id, actor_id, kind) VALUES (${id()}, ${t2}, ${cem}, 'created')`;
    chPublic = id(); chSecret = id();
    await sql`INSERT INTO channels (id, guild_id, type, name) VALUES (${chPublic}, ${gid}, 'docs', 'wiki'), (${chSecret}, ${gid}, 'docs', 'geheim')`;
    await sql`INSERT INTO channel_overrides (channel_id, target_id, deny) VALUES (${chSecret}, ${gid}, ${P.VIEW_CHANNEL})`;   // nur Besitzerin sieht ihn
    docPub = id(); docSecret = id();
    await sql`INSERT INTO docs (id, channel_id, title, content) VALUES (${docPub}, ${chPublic}, 'Onboarding GEHEIM-WIKI', 'x'), (${docSecret}, ${chSecret}, 'Vorstand GEHEIM-WIKI', 'x')`;
    await sql`INSERT INTO doc_versions (doc_id, title, content, by_user) VALUES (${docPub}, 'Onboarding GEHEIM-WIKI', 'x', ${ben}), (${docSecret}, 'Vorstand GEHEIM-WIKI', 'x', ${anna})`;
    docInvoice = id();
    await sql`INSERT INTO biz_documents (id, guild_id, kind, number, status, subject, created_by) VALUES (${docInvoice}, ${gid}, 'invoice', 'RE-2026-001', 'draft', 'Beratung', ${ben})`;
  });
  afterAll(async () => {
    await close?.();
    const a = postgres(ADMIN, { max: 1 });
    await a.unsafe(`drop database if exists ${DB} with (force)`).catch(() => {});
    await a.end();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("alles braucht Anmeldung und Mitgliedschaft", async () => {
    expect((await app.inject({ method: "GET", url: `/api/guilds/${gid}/team/feed` })).statusCode).toBe(401);
    for (const u of [`/team/feed`, `/team/board`, `/team/stand/prefs`, `/team/claude`, `/team/digests`, `/team/handovers`, `/team/handover/draft`]) expect((await call(tF, "GET", `/api/guilds/${gid}${u}`)).status, u).toBe(403);
    expect((await call(tF, "POST", `/api/guilds/${gid}/team/presence`, {})).status).toBe(403);
  });

  it("Standard: nur der Aufgabenstatus ist geteilt; Änderungen werden gespeichert und validiert", async () => {
    expect((await call(tB, "GET", `/api/guilds/${gid}/team/stand/prefs`)).json).toEqual({ tasks: true, presence: false, recent: false, claude: false, activity: false });
    expect((await setPrefs(tB, { presence: "ja" })).status).toBe(400);
    expect((await setPrefs(tB, { foo: true })).status).toBe(400);
    expect((await setPrefs(tB, { presence: true })).json.presence).toBe(true);
    expect((await setPrefs(tB, { presence: false })).json).toEqual({ tasks: true, presence: false, recent: false, claude: false, activity: false });
  });

  it("Feed: Aufgaben sichtbar (Standard), Rechnungen/Wiki erst mit Freigabe, eigene immer", async () => {
    const a = await feed(tA, `range=today&categories=tasks,invoices,wiki&person=${ben}`);
    expect(a.status).toBe(200);
    const kinds = a.json.events.map((e: any) => e.kind);
    expect(kinds).toContain("task.created"); expect(kinds).toContain("task.status");
    expect(kinds).not.toContain("invoice.created"); expect(kinds).not.toContain("wiki.edited");
    expect(a.json.hiddenPeople).toBeGreaterThan(0);
    // Ben sieht seine eigenen Ereignisse immer
    const own = await feed(tB, "range=today&categories=invoices,wiki");
    expect(own.json.events.map((e: any) => e.kind).sort()).toEqual(["invoice.created", "wiki.edited"]);
    // Freigabe erteilen
    await setPrefs(tB, { activity: true });
    const a2 = await feed(tA, "range=today&categories=invoices,wiki");
    expect(a2.json.events.map((e: any) => e.kind)).toEqual(expect.arrayContaining(["invoice.created", "wiki.edited"]));
    // Filter nach Person
    const onlyCem = await feed(tA, `range=today&person=${cem}`);
    expect(onlyCem.json.events.every((e: any) => e.actorId === cem)).toBe(true);
    // Fremde Person ohne Mitgliedschaft
    expect((await feed(tA, `range=today&person=${fremd}`)).status).toBe(404);
  });

  it("Feed: Aufgabenstatus abschalten blendet die Person für andere aus – nicht für sie selbst", async () => {
    expect((await feed(tA, `range=today&person=${cem}`)).json.events.length).toBe(1);
    await setPrefs(tC, { tasks: false });
    expect((await feed(tA, `range=today&person=${cem}`)).json.events.length).toBe(0);
    expect((await feed(tC, `range=today&person=${cem}`)).json.events.length).toBe(1);
    const st = await call(tA, "GET", `/api/guilds/${gid}/team/status`);
    const c = st.json.people.find((p: any) => p.id === cem);
    expect(c.hidden).toBe(true); expect(c.current).toBeNull(); expect(c.openTasks).toBe(0);
    await setPrefs(tC, { tasks: true });
  });

  it("Feed: Wiki-Seite in einem Kanal, den der Betrachter nicht sehen darf, erscheint nie", async () => {
    await setPrefs(tA, { activity: true });
    const ben2 = await feed(tB, "range=today&categories=wiki");     // Ben sieht nur die öffentliche Seite
    expect(ben2.json.events.map((e: any) => e.title)).toEqual(["Onboarding GEHEIM-WIKI"]);
    const anna2 = await feed(tA, "range=today&categories=wiki");    // Anna (Besitzerin) sieht beide
    expect(anna2.json.events.length).toBe(2);
  });

  it("Feed: Mails nur für Betrachter mit Postfach-Zugriff, nur Betreff/Postfach – nie der Text", async () => {
    const { id } = await import("../src/lib/ids.js");
    const acc = id();
    await sql`INSERT INTO mail_accounts (id, guild_id, user_id, label, email, imap_host, smtp_host, username, password_sealed, share_mode) VALUES (${acc}, ${gid}, ${ben}, 'Ben privat', 'ben@example.org', 'i', 's', 'u', 'x', 'none')`;
    await sql`INSERT INTO mail_messages (id, account_id, guild_id, direction, thread_id, subject, snippet, body_text, from_addr, to_addrs) VALUES (${id()}, ${acc}, ${gid}, 'out', 't1', 'GEHEIM-BETREFF Angebot', 'snip', 'GEHEIMER-TEXT', 'ben@example.org', ${sql.json(["kunde@example.com"])})`;
    await setPrefs(tB, { activity: true });
    expect((await feed(tA, "range=today&categories=mail")).json.events.length).toBe(0);           // privat: Anna sieht nichts
    expect((await feed(tB, "range=today&categories=mail")).json.events.length).toBe(1);           // Ben selbst schon
    await sql`UPDATE mail_accounts SET share_mode = 'all' WHERE id = ${acc}`;
    const shared = await feed(tA, "range=today&categories=mail");
    expect(shared.json.events.length).toBe(1);
    expect(JSON.stringify(shared.json)).not.toMatch(/GEHEIMER-TEXT|kunde@example\.com/);
    await setPrefs(tB, { activity: false });
    expect((await feed(tA, "range=today&categories=mail")).json.events.length).toBe(0);           // ohne Freigabe der Person verschwindet es wieder
    await setPrefs(tB, { activity: true });
  });

  it("Feed: Zeiträume, Seiten und Grenzen", async () => {
    expect((await feed(tA, "range=gestern")).status).toBe(400);
    expect((await feed(tA, "range=today&limit=500")).status).toBe(400);
    expect((await feed(tA, "range=yesterday")).json.events.length).toBe(0);
    expect((await feed(tA, "range=today&before=kaputt")).status).toBe(400);
    const p1 = await feed(tA, "range=today&limit=1");
    expect(p1.json.events.length).toBe(1); expect(p1.json.hasMore).toBe(true); expect(p1.json.next).toBeTruthy();
    const p2 = await feed(tA, `range=today&limit=50&before=${encodeURIComponent(p1.json.next)}`);
    expect(p2.json.events.every((e: any) => e.at < p1.json.next)).toBe(true);
  });

  it("Anwesenheit und „zuletzt geöffnet“: ohne Freigabe wird nichts gespeichert oder gezeigt", async () => {
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/presence`, { view: "tasks" })).json.shared).toBe(false);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "task", id: taskB })).json.shared).toBe(false);
    expect((await sql`select count(*)::int n from team_recent`)[0].n).toBe(0);
    let b = (await call(tA, "GET", `/api/guilds/${gid}/team/board`)).json;
    const ben0 = b.people.find((p: any) => p.id === ben);
    expect(ben0.presence).toBeNull(); expect(ben0.recent).toBeNull(); expect(ben0.sharing.presence).toBe(false);
    await setPrefs(tB, { presence: true, recent: true });
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/presence`, { view: "tasks" })).json.shared).toBe(true);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/presence`, { view: "<script>" })).status).toBe(200);
    await call(tB, "POST", `/api/guilds/${gid}/team/presence`, { view: "tasks" });
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "task", id: taskB })).json.stored).toBe(true);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "wiki", id: docPub })).json.stored).toBe(true);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "wiki", id: docSecret })).json.stored).toBe(false);     // nicht sichtbar → nicht gespeichert
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "mail", id: "x" })).status).toBe(400);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/recent`, { kind: "task", id: "gibt-es-nicht" })).json.stored).toBe(false);
    b = (await call(tA, "GET", `/api/guilds/${gid}/team/board`)).json;
    const ben1 = b.people.find((p: any) => p.id === ben);
    expect(ben1.presence.view).toBe("tasks"); expect(ben1.presence.state).toBe("offline");   // kein Socket im Test → offline, aber geteilt
    expect(ben1.recent.map((r: any) => r.title).sort()).toEqual(["NX-1 Angebot Müller", "Onboarding GEHEIM-WIKI"]);
    // Rechte-Wechsel: Der Betrachter verliert den Zugriff auf den Kanal → Eintrag verschwindet beim Lesen, nicht erst beim Schreiben
    await sql`INSERT INTO team_recent (guild_id, user_id, kind, ref_id) VALUES (${gid}, ${ben}, 'wiki', ${docSecret})`;
    b = (await call(tB, "GET", `/api/guilds/${gid}/team/board`)).json;
    expect(b.people.find((p: any) => p.id === ben).recent.some((r: any) => r.title.startsWith("Vorstand"))).toBe(false);
    // Freigabe zurücknehmen löscht die Daten sofort
    await setPrefs(tB, { recent: false, presence: false });
    expect((await sql`select count(*)::int n from team_recent where user_id = ${ben}`)[0].n).toBe(0);
    expect((await call(tA, "GET", `/api/guilds/${gid}/team/board`)).json.people.find((p: any) => p.id === ben).presence).toBeNull();
  });

  it("Claude-Aktivität: nur mit Freigabe, nur Art/Anzahl – keine Eingaben, keine Prompts", async () => {
    const { id } = await import("../src/lib/ids.js");
    await sql`INSERT INTO agent_runs (id, guild_id, channel_id, user_id, trigger, tool_calls, status, finished_at) VALUES (${id()}, ${gid}, ${chPublic}, ${ben}, 'abo', 7, 'ok', now())`;
    const ag = id();
    await sql`INSERT INTO agents (id, guild_id, user_id, name) VALUES (${ag}, ${gid}, ${ben}, 'Buchhalter')`.catch(async () => {
      const bot = id(); await sql`INSERT INTO users (id, username, display_name, is_bot) VALUES (${bot}, ${"bot" + bot.slice(0, 5)}, 'Buchhalter', true)`;
      await sql`INSERT INTO agents (id, guild_id, user_id, name) VALUES (${ag}, ${gid}, ${bot}, 'Buchhalter')`;
    });
    await sql`INSERT INTO agent_log (id, agent_id, run_id, user_id, kind, tool, summary) VALUES (${id()}, ${ag}, 'r1', ${ben}, 'tool', 'create_invoice', '{"to":"GEHEIME-EINGABE sk-ant-oat01-abcdefghijk"}')`;
    await sql`INSERT INTO agent_log (id, agent_id, run_id, user_id, kind, tool, summary) VALUES (${id()}, ${ag}, 'r1', ${ben}, 'tool', 'create_invoice', '{"to":"GEHEIME-EINGABE-2"}')`;
    await setPrefs(tB, { claude: false });
    const no = await call(tA, "GET", `/api/guilds/${gid}/team/claude?range=today&person=${ben}`);
    expect(no.json.shared).toBe(false); expect(no.json.items).toEqual([]);
    expect((await feed(tA, "range=today&categories=claude")).json.events.filter((e: any) => e.actorId === ben).length).toBe(0);
    await setPrefs(tB, { claude: true });
    const yes = await call(tA, "GET", `/api/guilds/${gid}/team/claude?range=today&person=${ben}`);
    expect(yes.json.shared).toBe(true);
    expect(yes.json.summary.runs).toBe(1); expect(yes.json.summary.toolCalls).toBe(7);
    const tool = yes.json.items.find((i: any) => i.kind === "agent_tool");
    expect(tool.count).toBe(2); expect(tool.agent).toBe("Buchhalter");
    expect(JSON.stringify(yes.json)).not.toMatch(/GEHEIME-EINGABE|sk-ant/);
    // Kanalname nur, wenn der Betrachter ihn sehen darf: Ben-Lauf lief im öffentlichen Kanal (sichtbar)
    expect(yes.json.items.find((i: any) => i.kind === "run").detail).toBe("wiki");
    const ov = await call(tC, "GET", `/api/guilds/${gid}/team/claude?range=today`);
    expect(ov.json.people.find((p: any) => p.id === ben).shared).toBe(true);
    expect(ov.json.people.find((p: any) => p.id === anna).shared).toBe(false);
    expect((await feed(tA, "range=today&categories=claude")).json.events.some((e: any) => e.actorId === ben)).toBe(true);
  });

  it("Rückblick-Daten: ohne Mail, ohne Wiki-Titel, ohne versteckte Personen, mit überfälligen Aufgaben", async () => {
    await setPrefs(tC, { tasks: false });
    const { resolveRange } = await import("../src/modules/team/standLogic.js");
    const d = await dig.digestData(gid, anna, "day", resolveRange("today"));
    expect(d.data).not.toMatch(/GEHEIM-BETREFF|GEHEIM-WIKI|VERSTECKT|kunde@example/);
    expect(d.data).toMatch(/RE-2026-001/); expect(d.data).toMatch(/Angebot Müller/); expect(d.data).toMatch(/ÜBERFÄLLIG/);
    expect(d.data).not.toMatch(/sk-ant/);
    expect(d.sources).toContain("tasks");
    await setPrefs(tC, { tasks: true });
  });

  it("Rückblick starten: ohne Claude-Abo wird abgelehnt, nichts läuft an", async () => {
    const r = await call(tA, "POST", `/api/guilds/${gid}/team/digests`, { kind: "day" });
    expect(r.status).toBe(400); expect(r.json.error).toMatch(/Claude-Abo/);
    expect((await sql`select count(*)::int n from team_digests`)[0].n).toBe(0);
    expect((await call(tA, "POST", `/api/guilds/${gid}/team/digests`, { kind: "monat" })).status).toBe(400);
  });

  it("Rückblick-Vorschau: nur die auslösende Person sieht sie; bearbeiten; Posten braucht Schreibrecht im Kanal; danach gepostet", async () => {
    const { id } = await import("../src/lib/ids.js");
    const did = id();
    await sql`INSERT INTO team_digests (id, guild_id, created_by, kind, period_from, period_to, state, text) VALUES (${did}, ${gid}, ${ben}, 'day', now() - interval '1 day', now(), 'ready', 'Entwurf')`;
    expect((await call(tA, "GET", `/api/team/digests/${did}`)).status).toBe(404);
    expect((await call(tA, "POST", `/api/team/digests/${did}/post`, { channelId: chPublic })).status).toBe(404);
    expect((await call(tB, "GET", `/api/guilds/${gid}/team/digests`)).json.map((d: any) => d.id)).toEqual([did]);
    expect((await call(tA, "GET", `/api/guilds/${gid}/team/digests`)).json).toEqual([]);
    expect((await call(tB, "PATCH", `/api/team/digests/${did}`, { text: "Neu mit sk-ant-oat01-abcdefghijk" })).json.text).not.toMatch(/sk-ant/);
    const txt = await call(tB, "PATCH", `/api/team/digests/${did}`, { text: "Bearbeitet" });
    expect(txt.json.text).toBe("Bearbeitet");
    // Kanal, den Ben nicht sehen darf
    expect((await call(tB, "POST", `/api/team/digests/${did}/post`, { channelId: chSecret })).status).toBe(403);
    const { id: mid } = await import("../src/lib/ids.js");
    const text = mid(); await sql`INSERT INTO channels (id, guild_id, type, name) VALUES (${text}, ${gid}, 'text', 'allgemein')`;
    const ok = await call(tB, "POST", `/api/team/digests/${did}/post`, { channelId: text });
    expect(ok.status).toBe(200); expect(ok.json.state).toBe("posted");
    const msg = (await sql`select content, author_id from messages where channel_id = ${text}`)[0];
    expect(msg.author_id).toBe(ben); expect(msg.content).toContain("Bearbeitet"); expect(msg.content).toMatch(/Mit Claude erstellt, von ben geprüft/);
    expect((await call(tB, "POST", `/api/team/digests/${did}/post`, { channelId: text })).status).toBe(400);   // nicht zweimal
    expect((await call(tB, "PATCH", `/api/team/digests/${did}`, { text: "x" })).status).toBe(400);
  });

  it("Rückblick verwerfen löscht den Text", async () => {
    const { id } = await import("../src/lib/ids.js");
    const did = id();
    await sql`INSERT INTO team_digests (id, guild_id, created_by, kind, period_from, period_to, state, text) VALUES (${did}, ${gid}, ${anna}, 'week', now(), now(), 'ready', 'Text')`;
    expect((await call(tA, "DELETE", `/api/team/digests/${did}`)).json.ok).toBe(true);
    const r = (await sql`select state, text from team_digests where id = ${did}`)[0];
    expect(r.state).toBe("discarded"); expect(r.text).toBe("");
  });

  it("Übergabe-Notiz: Entwurf aus eigenen Daten, Speichern, Benachrichtigung, Sichtbarkeit", async () => {
    const d = await call(tB, "GET", `/api/guilds/${gid}/team/handover/draft`);
    expect(d.status).toBe(200);
    expect(d.json.text).toMatch(/# Übergabe von ben/); expect(d.json.text).toMatch(/NX-1 Angebot Müller/); expect(d.json.text).toMatch(/überfällig/); expect(d.json.text).toMatch(/RE-2026-001/);
    expect((await call(tB, "GET", `/api/guilds/${gid}/team/handover/draft?day=2026-13-40`)).status).toBe(400);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "" })).status).toBe(400);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "x", recipientId: ben })).status).toBe(400);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "x", recipientId: fremd })).status).toBe(400);
    expect((await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "x", channelId: chSecret })).status).toBe(403);
    const team = await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "Für alle: Token sk-ant-oat01-abcdefghijk raus" });
    const priv = await call(tB, "POST", `/api/guilds/${gid}/team/handovers`, { text: "Nur für Anna", recipientId: anna });
    expect(team.status).toBe(200); expect(priv.status).toBe(200);
    const forAnna = (await call(tA, "GET", `/api/guilds/${gid}/team/handovers`)).json;
    expect(forAnna.length).toBe(2);
    expect(JSON.stringify(forAnna)).not.toMatch(/sk-ant/);
    const forCem = (await call(tC, "GET", `/api/guilds/${gid}/team/handovers`)).json;
    expect(forCem.map((h: any) => h.text)).not.toContain("Nur für Anna"); expect(forCem.length).toBe(1);
    const n = await sql`select title, category from notifications where user_id = ${anna}`;
    expect(n.some((x: any) => /Übergabe von ben/.test(x.title))).toBe(true);
    expect((await sql`select count(*)::int n from notifications where user_id = ${cem}`)[0].n).toBe(0);
    expect((await call(tC, "DELETE", `/api/team/handovers/${priv.json.id}`)).status).toBe(403);
    expect((await call(tA, "DELETE", `/api/team/handovers/${priv.json.id}`)).status).toBe(200);      // Besitzerin (MANAGE_GUILD)
    expect((await call(tB, "DELETE", `/api/team/handovers/${team.json.id}`)).status).toBe(200);
  });

  it("Claude-Werkzeuge: dieselben Rechte und Freigaben wie die Oberfläche", async () => {
    const { tools } = await import("../src/modules/team.js");
    const names = tools.map((t: any) => t.name);
    expect(names).toEqual(expect.arrayContaining(["team_activity", "team_now", "team_claude_activity", "team_handover_draft", "team_handover_save", "my_work_tasks"]));
    expect(tools.find((t: any) => t.name === "team_handover_save").needsApproval).toBe(true);
    const run = (n: string, uid: string, i: any = {}) => tools.find((t: any) => t.name === n).run({ userId: uid, guildId: gid, channelId: chPublic } as any, i);
    await setPrefs(tB, { activity: false });
    const r: any = await run("team_activity", anna, { range: "today", categories: ["invoices"] });
    expect(r.ereignisse.length).toBe(0); expect(r.hinweis).toMatch(/teilen/);
    await expect(run("team_activity", fremd)).rejects.toThrow();
    await expect(run("team_activity", anna, { person: "Niemand" })).rejects.toThrow(/nicht gefunden/);
    const now: any = await run("team_now", anna);
    expect(now.personen.find((p: any) => p.name === "ben").status).toBe("nicht geteilt");
    const { teamCodeTools } = await import("../src/modules/team/tools.js");
    expect(teamCodeTools.map((t: any) => t.name)).not.toContain("team_activity");
  });
});
