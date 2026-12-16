/**
 * Berichte gegen einen LAUFENDEN Server mit eigener DB (legt Nutzer/Server an):
 *   NEXUS_REPORTS_URL=http://localhost:4490 DATABASE_URL=postgres://nexus:nexus@localhost:5432/nx_p2c pnpm exec vitest run test/reports-integration.test.ts
 * Ohne NEXUS_REPORTS_URL übersprungen.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";

const BASE = process.env.NEXUS_REPORTS_URL;
const run = describe.skipIf(!BASE);

class Client {
  cookie = ""; id = "";
  async req(method: string, p: string, body?: unknown) {
    const h: Record<string, string> = {};
    if (this.cookie) h.cookie = this.cookie;
    if (body !== undefined) h["content-type"] = "application/json";
    const r = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { /* */ }
    return { status: r.status, json, text };
  }
  get(p: string) { return this.req("GET", p); }
  post(p: string, b: unknown = {}) { return this.req("POST", p, b); }
  patch(p: string, b: unknown = {}) { return this.req("PATCH", p, b); }
  del(p: string) { return this.req("DELETE", p); }
}
async function newUser(name: string) {
  const c = new Client();
  const r = await c.post("/api/auth/register", { username: `${name}_${Math.random().toString(36).slice(2, 8)}`, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status} ${r.text}`);
  c.id = r.json.id; return c;
}

run("Berichte (Integration)", () => {
  let A: Client, B: Client, C: Client, gid: string, sql: any, textCh: string, secretCh: string, roleId: string;
  const Q = (c: Client, metrics: string[], preset = "30d") => c.post(`/api/guilds/${gid}/reports/query`, { metrics, preset });
  const rid = () => Math.random().toString(36).slice(2, 12);

  beforeAll(async () => {
    sql = (await import("../src/lib/db.js")).sql;
    A = await newUser("anna"); B = await newUser("ben"); C = await newUser("carl");
    const g = (await A.post("/api/guilds", { name: "ReportCorp", template: "business" })).json;
    gid = g.id; textCh = g.channels.find((c: any) => c.type === "text").id;
    const inv = (await A.post(`/api/guilds/${gid}/invites`, {})).json;
    expect((await B.post(`/api/invites/${inv.code}`)).status).toBe(200);
    secretCh = rid();
    await sql`INSERT INTO channels (id, guild_id, type, name, position) VALUES (${secretCh}, ${gid}, 'text', 'geheim', 99)`;
    await sql`INSERT INTO channel_overrides (channel_id, target_id, allow, deny) VALUES (${secretCh}, ${gid}, 0, 1)`;
    const now = new Date(); const ago = (d: number) => new Date(now.getTime() - d * 86400e3);
    const comp = rid();
    await sql`INSERT INTO crm_companies (id, guild_id, name) VALUES (${comp}, ${gid}, 'Acme GmbH')`;
    const doc = (status: string, net: number, paid: Date | null, due: string) => sql`INSERT INTO biz_documents (id, guild_id, kind, number, status, company_id, net_cents, gross_cents, paid_cents, paid_at, due_date)
      VALUES (${rid()}, ${gid}, 'invoice', ${rid()}, ${status}, ${comp}, ${net}, ${Math.round(net * 1.19)}, ${status === "paid" ? Math.round(net * 1.19) : 0}, ${paid}, ${due}::date)`;
    await doc("paid", 10000, ago(2), "2026-01-01"); await doc("paid", 5000, ago(5), "2026-01-01");
    await doc("paid", 4000, ago(40), "2026-01-01");                       // Vorperiode
    await doc("sent", 20000, null, new Date(now.getTime() - 3 * 86400e3).toISOString().slice(0, 10));  // überfällig
    await sql`INSERT INTO crm_deals (id, guild_id, title, value_cents, stage, probability) VALUES (${rid()}, ${gid}, 'Deal A', 100000, 'angebot', 50), (${rid()}, ${gid}, 'Deal B', 40000, 'lead', 10)`;
    await sql`INSERT INTO crm_deals (id, guild_id, title, value_cents, stage, probability, won_at) VALUES (${rid()}, ${gid}, 'Gewonnen', 7000, 'gewonnen', 100, ${ago(1)})`;
    let n = 0;
    const task = (status: string, due: string | null, done: Date | null) => sql`INSERT INTO tasks (id, guild_id, number, title, status, due_date, completed_at, assignee_id) VALUES (${rid()}, ${gid}, ${++n}, 'T', ${status}, ${due}::date, ${done}, ${A.id})`;
    await task("done", null, ago(1)); await task("done", null, ago(3)); await task("todo", "2020-01-01", null); await task("in_progress", null, null);
    const te = (u: string, minutes: number, label: string, c: string | null) => sql`INSERT INTO time_entries (id, guild_id, user_id, project_label, company_id, start_at, end_at) VALUES (${rid()}, ${gid}, ${u}, ${label}, ${c}, ${ago(2)}, ${new Date(ago(2).getTime() + minutes * 60e3)})`;
    await te(A.id, 120, "Website", comp); await te(B.id, 60, "App", null);
    await sql`INSERT INTO social_posts (id, guild_id, title, status, published_at) VALUES (${rid()}, ${gid}, 'P', 'veroeffentlicht', ${ago(1)})`;
    for (const [ch, k] of [[textCh, 3], [secretCh, 5]] as const) for (let i = 0; i < k; i++) await sql`INSERT INTO messages (id, channel_id, author_id, content) VALUES (${rid()}, ${ch}, ${A.id}, 'hi')`;
    roleId = (await A.post(`/api/guilds/${gid}/roles`, { name: "Buchhaltung", permissions: 0 })).json.id;
  });
  afterAll(async () => { await sql?.end({ timeout: 1 }); });

  it("verlangt Anmeldung und Mitgliedschaft", async () => {
    expect((await new Client().post(`/api/guilds/${gid}/reports/query`, { metrics: ["revenue"] })).status).toBe(401);
    expect((await Q(C, ["revenue"])).status).toBe(403);
    expect((await C.get(`/api/guilds/${gid}/reports/dashboards`)).status).toBe(403);
    expect((await C.post(`/api/guilds/${gid}/reports/export`, { metrics: ["revenue"] })).status).toBe(403);
  });
  it("validiert Eingaben", async () => {
    expect((await A.post(`/api/guilds/${gid}/reports/query`, { metrics: [] })).status).toBe(400);
    expect((await A.post(`/api/guilds/${gid}/reports/query`, { metrics: ["revenue"], preset: "custom", from: "x", to: "y" })).status).toBe(400);
    expect((await Q(A, ["gibtsnicht"])).json.results.gibtsnicht.error).toBeTruthy();
  });
  it("rechnet Umsatz, offene Posten, Pipeline, Aufgaben", async () => {
    const r = (await Q(A, ["revenue", "outstanding_by_customer", "overdue_by_customer", "pipeline_by_stage", "pipeline_weighted", "deals_won_value", "tasks_done", "tasks_overdue_by_assignee", "tasks_open_by_status", "social_published"])).json.results;
    expect(r.revenue.total).toBe(15000); expect(r.revenue.previous).toBe(4000); expect(Math.round(r.revenue.change)).toBe(275);
    expect(r.revenue.series.length).toBe(30); expect(r.revenue.series.reduce((a: number, p: any) => a + p.value, 0)).toBe(15000);
    expect(r.outstanding_by_customer.total).toBe(Math.round(20000 * 1.19)); expect(r.outstanding_by_customer.rows[0].label).toBe("Acme GmbH");
    expect(r.overdue_by_customer.total).toBe(Math.round(20000 * 1.19));
    expect(r.pipeline_by_stage.rows.map((x: any) => [x.label, x.value])).toEqual([["Angebot", 100000], ["Lead", 40000]]);
    expect(r.pipeline_weighted.total).toBe(50000 + 4000);
    expect(r.deals_won_value.total).toBe(7000);
    expect(r.pipeline_weighted.total).toBe((await A.get(`/api/guilds/${gid}/deals/summary`)).json.weightedCents);   // deckt sich mit dem CRM-Vertrag
    expect(r.tasks_done.total).toBe(2); expect(r.tasks_overdue_by_assignee.total).toBe(1);
    expect(r.tasks_open_by_status.rows.find((x: any) => x.key === "in_progress").value).toBe(1);
    expect(r.social_published.total).toBe(1);
  });
  it("Zeiterfassung: Verwaltung sieht alle, normale Mitglieder nur eigene", async () => {
    const a = (await Q(A, ["time_minutes", "time_by_customer", "time_by_user"])).json.results;
    expect(a.time_minutes.total).toBe(180); expect(a.time_minutes.scope).toBe("all"); expect(a.time_by_user.rows).toHaveLength(2);
    const b = (await Q(B, ["time_minutes", "time_by_customer", "time_by_user", "time_by_project"])).json.results;
    expect(b.time_minutes.total).toBe(60); expect(b.time_minutes.scope).toBe("own");
    expect(b.time_by_user.rows.map((x: any) => x.label)).toEqual(["ben"]);
    expect(b.time_by_project.rows.map((x: any) => x.label)).toEqual(["App"]);
  });
  it("Chat: nur Kanäle, die die Person sehen darf", async () => {
    const a = (await Q(A, ["chat_messages", "chat_by_channel"])).json.results;
    expect(a.chat_messages.total).toBeGreaterThanOrEqual(8);
    expect(a.chat_by_channel.rows.map((x: any) => x.label)).toContain("geheim");
    const b = (await Q(B, ["chat_messages", "chat_by_channel"])).json.results;
    expect(b.chat_by_channel.rows.map((x: any) => x.label)).not.toContain("geheim");
    expect(b.chat_messages.total).toBe(a.chat_messages.total - 5);
  });
  it("CSV-Export mit denselben Rechten", async () => {
    const r = await B.post(`/api/guilds/${gid}/reports/export`, { metrics: ["time_by_user", "revenue"], preset: "30d" });
    expect(r.status).toBe(200); expect(r.json.filename).toMatch(/^bericht-.*\.csv$/);
    expect(r.json.csv).toContain("Zeit je Person"); expect(r.json.csv).toContain("ben"); expect(r.json.csv).not.toContain("anna");
  });
  it("Dashboards: privat, geteilt, je Rolle", async () => {
    const tiles = [{ id: "t1", metric: "revenue", kind: "line", w: 2 }, { id: "t2", metric: "tasks_done", kind: "number" }];
    const d = (await B.post(`/api/guilds/${gid}/reports/dashboards`, { name: "Bens Sicht", tiles })).json;
    expect(d.mine).toBe(true); expect(d.tiles).toHaveLength(2);
    expect((await A.get(`/api/guilds/${gid}/reports/dashboards/${d.id}`)).status).toBe(404);          // privat bleibt privat – auch für Admins
    expect((await B.post(`/api/guilds/${gid}/reports/dashboards`, { name: "x", tiles: [{ metric: "revenue", kind: "pie" }] })).status).toBe(400);
    // je Rolle teilen
    const s = (await A.post(`/api/guilds/${gid}/reports/dashboards`, { name: "Finanzen", tiles, visibility: "shared", shared_role_ids: [roleId] })).json;
    expect((await B.get(`/api/guilds/${gid}/reports/dashboards`)).json.map((x: any) => x.id)).not.toContain(s.id);
    expect((await B.get(`/api/guilds/${gid}/reports/dashboards/${s.id}`)).status).toBe(404);
    await A.req("PUT", `/api/guilds/${gid}/roles/${roleId}/members/${B.id}`);
    expect((await B.get(`/api/guilds/${gid}/reports/dashboards`)).json.map((x: any) => x.id)).toContain(s.id);
    const seen = (await B.get(`/api/guilds/${gid}/reports/dashboards`)).json.find((x: any) => x.id === s.id);
    expect(seen.editable).toBe(false);
    expect((await B.patch(`/api/guilds/${gid}/reports/dashboards/${s.id}`, { name: "gekapert" })).status).toBe(403);
    expect((await B.del(`/api/guilds/${gid}/reports/dashboards/${s.id}`)).status).toBe(403);
    expect((await A.patch(`/api/guilds/${gid}/reports/dashboards/${s.id}`, { name: "Finanzen 2" })).json.name).toBe("Finanzen 2");
    expect((await A.post(`/api/guilds/${gid}/reports/dashboards/${s.id}/duplicate`)).json.name).toBe("Finanzen 2 (Kopie)");
    expect((await A.post(`/api/guilds/${gid}/reports/dashboards`, { name: "y", tiles, visibility: "shared", shared_role_ids: ["fremd"] })).status).toBe(400);
    expect((await C.get(`/api/guilds/${gid}/reports/dashboards/${s.id}`)).status).toBe(403);
  });
  it("geplanter Versand: Benachrichtigung, Kanal, Rechte, fällige Pläne", async () => {
    const d = (await B.post(`/api/guilds/${gid}/reports/dashboards`, { name: "Wochenbericht", tiles: [{ id: "a", metric: "tasks_done", kind: "number" }, { id: "b", metric: "time_by_user", kind: "bar" }] })).json;
    const s = (await B.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "weekly", weekday: 1, hour: 8 })).json;
    expect(s.range_preset).toBe("last_week"); expect(new Date(s.next_run_at).getTime()).toBeGreaterThan(Date.now());
    expect((await B.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "monthly", target: "channel", channel_id: textCh })).status).toBe(200); // Standardrolle darf Daten verwalten
    expect((await A.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "weekly" })).status).toBe(404);    // fremdes privates Dashboard
    expect((await B.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "monthly", target: "channel", channel_id: secretCh })).status).toBe(403);
    expect((await A.post(`/api/guilds/${gid}/reports/schedules/${s.id}/run`)).status).toBe(403);   // Admin sieht den Plan, löst ihn aber nicht aus
  });
  it("Fällige Pläne laufen genau einmal und liefern Text mit den Rechten des Anlegers", async () => {
    const { runDueSchedules } = await import("../src/modules/reports/dashboards.js");
    const d = (await B.post(`/api/guilds/${gid}/reports/dashboards`, { name: "Fällig", tiles: [{ id: "b", metric: "time_by_user", kind: "bar" }] })).json;
    const s = (await B.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "weekly", range_preset: "30d", target: "channel", channel_id: textCh })).json;
    await sql`UPDATE report_schedules SET next_run_at = now() - interval '1 minute' WHERE id = ${s.id}`;
    expect(await runDueSchedules()).toBeGreaterThanOrEqual(1);
    expect(await runDueSchedules()).toBe(0);
    const [row] = await sql`SELECT last_run_at, last_error, next_run_at FROM report_schedules WHERE id = ${s.id}`;
    expect(row.last_error).toBeNull(); expect(row.last_run_at).toBeTruthy(); expect(new Date(row.next_run_at).getTime()).toBeGreaterThan(Date.now());
    const [msg] = await sql`SELECT content, author_id FROM messages WHERE channel_id = ${textCh} AND content LIKE '%Fällig%' ORDER BY id DESC LIMIT 1`;
    expect(msg.author_id).toBe("claude"); expect(msg.content).toContain("ben"); expect(msg.content).not.toContain("anna");
    const n = (await B.post(`/api/guilds/${gid}/reports/schedules/${s.id}/run`)).status;
    expect(n).toBe(200);
    const nd = (await B.post(`/api/guilds/${gid}/reports/schedules`, { dashboard_id: d.id, frequency: "monthly" })).json;
    expect((await B.post(`/api/guilds/${gid}/reports/schedules/${nd.id}/run`)).status).toBe(200);
    const [note] = await sql`SELECT title, body FROM notifications WHERE user_id = ${B.id} AND title LIKE 'Bericht:%' ORDER BY created_at DESC LIMIT 1`;
    expect(note.title).toBe("Bericht: Fällig");
  });
});
