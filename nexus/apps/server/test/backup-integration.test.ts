/**
 * Integrationstest gegen einen LAUFENDEN Server (BACKUP_TICK_MS=1000 setzen):
 *   NEXUS_BACKUP_URL=http://localhost:4500 DATABASE_URL=postgres://nexus:nexus@localhost:5432/nx_p2d pnpm exec vitest run test/backup-integration.test.ts
 * Export → Import (Vorschau, Trockenlauf, echter Lauf), ID-Neuvergabe, keine Geheimnisse, Beschädigung/Version, Zeitplan/Aufbewahrung, Besitz-Übertragung.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import postgres from "postgres";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { ZipReader, ZipWriter, sinkFromWritable } from "../src/modules/backup/zip.js";

const BASE = process.env.NEXUS_BACKUP_URL;
const run = describe.skipIf(!BASE || !process.env.DATABASE_URL);

class Client {
  cookie = ""; id = ""; username = "";
  async req(method: string, p: string, body?: unknown, raw?: Buffer) {
    const h: Record<string, string> = {}; if (this.cookie) h.cookie = this.cookie;
    let b: any; if (raw) { b = raw; h["content-type"] = "application/octet-stream"; } else if (body !== undefined) { b = JSON.stringify(body); h["content-type"] = "application/json"; }
    const r = await fetch(BASE + p, { method, headers: h, body: b });
    for (const c of r.headers.getSetCookie?.() ?? []) { const kv = c.split(";")[0]; if (kv.startsWith("nexus_session=")) this.cookie = kv; }
    const buf = Buffer.from(await r.arrayBuffer()); let json: any; try { json = JSON.parse(buf.toString("utf8")); } catch { /* */ }
    return { status: r.status, json, buf, headers: r.headers };
  }
  get(p: string) { return this.req("GET", p); } post(p: string, b: unknown = {}) { return this.req("POST", p, b); } put(p: string, b: unknown = {}) { return this.req("PUT", p, b); } del(p: string) { return this.req("DELETE", p); }
}
async function newUser(name: string) {
  const c = new Client(); c.username = `${name}_${Math.random().toString(36).slice(2, 8)}`;
  const r = await c.post("/api/auth/register", { username: c.username, password: "passwort-1234", displayName: name });
  if (r.status !== 200) throw new Error(`Registrierung: ${r.status}`); c.id = r.json.id; return c;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const r6 = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");

run("Sicherung & Wiederherstellung", () => {
  let db: ReturnType<typeof postgres>; let A: Client, B: Client, C: Client, G: any, gid: string, text: string, exportBuf: Buffer, exportFile: string, fileId: string, bytes: Buffer;
  beforeAll(async () => {
    db = postgres(process.env.DATABASE_URL!);
    A = await newUser("owner"); B = await newUser("member"); C = await newUser("gast");
    G = (await A.post("/api/guilds", { name: "Testfirma", template: "business" })).json; gid = G.id; text = G.channels.find((c: any) => c.type === "text").id;
    const inv = (await A.post(`/api/guilds/${gid}/invites`, {})).json.code; await B.post(`/api/invites/${inv}`); await C.post(`/api/invites/${inv}`);
    const m1 = (await A.post(`/api/channels/${text}/messages`, { content: `Hi <@${B.id}>` })).json;
    await B.post(`/api/channels/${text}/messages`, { content: "Antwort", replyTo: m1.id });
    await C.post(`/api/channels/${text}/messages`, { content: "Gast schreibt" });
    const proj = (await A.post(`/api/guilds/${gid}/projects`, { name: "P" })).json;
    const t1 = (await A.post(`/api/guilds/${gid}/tasks`, { title: "Haupt", project_id: proj.id, assignee_id: B.id })).json;
    await A.post(`/api/guilds/${gid}/tasks/${t1.id}/subtasks`, { title: "Unter" });
    const co = (await A.post(`/api/guilds/${gid}/companies`, { name: "Kunde AG" })).json;
    const dl = (await A.post(`/api/guilds/${gid}/deals`, { title: "Deal", company_id: co.id, value_cents: 5000 })).json;
    await A.post(`/api/guilds/${gid}/documents`, { kind: "invoice", company_id: co.id, deal_id: dl.id, subject: "R1", items: [{ title: "X", quantity: 1, unit_price_cents: 1000, tax_rate: 19 }] });
    bytes = crypto.randomBytes(150_000);
    const up = (await A.post("/api/uploads", { name: "blob.bin", size: bytes.length, guildId: gid, folder: "/" })).json; fileId = up.id;
    await A.req("PUT", `/api/uploads/${up.id}?offset=0`, undefined, bytes);
    await db`INSERT INTO automations (id, guild_id, channel_id, name, trigger, prompt, token, enabled) VALUES (${"it" + r6() + "autox0000"}, ${gid}, ${text}, 'A', '{"type":"webhook"}', 'p', 'GEHEIM-TOKEN-ABC', true)`;
    await db`INSERT INTO integration_connections (id, guild_id, provider, kind, secrets, created_by) VALUES (${"it" + r6() + "connx0000"}, ${gid}, 'github', 'oauth2', 'GEHEIM-ZUGANG-XYZ', ${A.id})`;
  });
  afterAll(async () => { await db.end(); });

  it("Export: nur Besitzer, gültiges .nexus, ohne Geheimnisse, mit Manifest/Prüfsumme", async () => {
    expect((await B.get(`/api/guilds/${gid}/backup/export`)).status).toBe(403);
    expect((await B.get(`/api/guilds/${gid}/backup`)).status).toBe(403);
    const r = await A.get(`/api/guilds/${gid}/backup/export`); expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toMatch(/\.nexus"/);
    exportBuf = r.buf; exportFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nx-exp-")), "e.nexus"); fs.writeFileSync(exportFile, exportBuf);
    const zip = await ZipReader.open(exportFile);
    const m = JSON.parse((await zip.readAll("manifest.json")).toString());
    expect(m.format).toBe("nexus-guild-export"); expect(m.formatVersion).toBe(1); expect(m.checksum).toHaveLength(64);
    expect(m.files.count).toBe(1); expect(m.reconnect.map((x: any) => x.table)).toContain("integration_connections");
    for (const e of m.entries) { const h = crypto.createHash("sha256"); for await (const c of zip.read(e.name)) h.update(c); expect(h.digest("hex")).toBe(e.sha256); }
    let all = ""; for (const name of zip.entries.keys()) if (name.startsWith("tables/")) all += (await zip.readAll(name, 1e9)).toString("utf8");
    for (const s of ["GEHEIM-TOKEN-ABC", "GEHEIM-ZUGANG-XYZ", "password_hash", "totp_secret"]) expect(all).not.toContain(s);
    expect(all).toContain("Gast schreibt");
    await zip.close();
  });

  it("Import: Vorschau, Trockenlauf ohne Nebenwirkung, echter Lauf mit neuen IDs und Konsistenz", async () => {
    const before = (await db`SELECT count(*)::int n FROM guilds`)[0].n;
    const up = await A.req("POST", "/api/backup/imports", undefined, exportBuf); expect(up.status).toBe(200);
    expect(up.json.analysis.ok).toBe(true); expect(up.json.analysis.users.placeholders).toHaveLength(0);
    const jid = up.json.id;
    expect((await A.post(`/api/backup/imports/${jid}/run`, { name: "Kopie" })).status).toBe(400); // erst Trockenlauf
    expect((await B.get(`/api/backup/imports/${jid}`)).status).toBe(404); // fremder Job
    await A.post(`/api/backup/imports/${jid}/dry-run`, { name: "Kopie" });
    const wait = async () => { for (let i = 0; i < 200; i++) { const s = (await A.get(`/api/backup/imports/${jid}`)).json; if (!["running", "dry-running"].includes(s.state)) return s; await sleep(150); } throw new Error("Timeout"); };
    let st = await wait(); expect(st.state).toBe("dry-ok"); expect(st.dry.counts.messages).toBe(3);
    expect((await db`SELECT count(*)::int n FROM guilds`)[0].n).toBe(before);
    expect((await db`SELECT count(*)::int n FROM channels WHERE guild_id IS NOT NULL AND guild_id NOT IN (SELECT id FROM guilds)`)[0].n).toBe(0);
    await A.post(`/api/backup/imports/${jid}/run`, { name: "Kopie" }); st = await wait(); expect(st.state).toBe("done");
    const ng = st.result.guildId; expect(ng).not.toBe(gid);
    // Zähler gleich, keine alten IDs
    const cnt = async (q: string) => (await db.unsafe(q))[0].n as number;
    for (const [tbl, via] of [["channels", "guild_id"], ["tasks", "guild_id"], ["crm_companies", "guild_id"], ["crm_deals", "guild_id"], ["biz_documents", "guild_id"], ["roles", "guild_id"], ["members", "guild_id"]] as const)
      expect(await cnt(`SELECT count(*)::int n FROM ${tbl} WHERE ${via} = '${ng}'`), tbl).toBe(await cnt(`SELECT count(*)::int n FROM ${tbl} WHERE ${via} = '${gid}'`));
    expect(await cnt(`SELECT count(*)::int n FROM messages m JOIN channels c ON c.id = m.channel_id WHERE c.guild_id = '${ng}'`)).toBe(3);
    const oldIds = (await db`SELECT id FROM channels WHERE guild_id = ${gid} UNION SELECT id FROM tasks WHERE guild_id = ${gid} UNION SELECT id FROM messages WHERE channel_id IN (SELECT id FROM channels WHERE guild_id = ${gid})`).map((r) => r.id as string);
    const blob = (await db`SELECT string_agg(to_jsonb(m)::text, ' ') AS s FROM messages m JOIN channels c ON c.id = m.channel_id WHERE c.guild_id = ${ng}`)[0].s as string;
    for (const o of oldIds) expect(blob).not.toContain(o);
    // Verweise: Mention zeigt auf B, Antwort auf neue Nachricht, Unteraufgabe auf neue Aufgabe
    const msgs = await db`SELECT m.id, m.content, m.reply_to FROM messages m JOIN channels c ON c.id = m.channel_id WHERE c.guild_id = ${ng} ORDER BY m.created_at`;
    expect(msgs[0].content).toContain(`<@${B.id}>`); expect(msgs[1].reply_to).toBe(msgs[0].id);
    const subs = await db`SELECT t.parent_id, p.guild_id AS pg FROM tasks t JOIN tasks p ON p.id = t.parent_id WHERE t.guild_id = ${ng}`; expect(subs).toHaveLength(1); expect(subs[0].pg).toBe(ng);
    // Besitzer, Geheimnisse, Nebenwirkungen
    const [g] = await db`SELECT owner_id, name FROM guilds WHERE id = ${ng}`; expect(g.owner_id).toBe(A.id); expect(g.name).toBe("Kopie");
    expect((await db`SELECT enabled, token FROM automations WHERE guild_id = ${ng}`).map((a) => [a.enabled, a.token === "GEHEIM-TOKEN-ABC"])).toEqual([[false, false]]);
    expect(await cnt(`SELECT count(*)::int n FROM integration_connections WHERE guild_id = '${ng}'`)).toBe(0);
    // Datei identisch, neuer Schlüssel
    const [f] = await db`SELECT id, complete, received, size FROM files WHERE guild_id = ${ng}`; expect(f.complete).toBe(true); expect(f.id).not.toBe(fileId);
    const dl = await A.get(`/api/files/${f.id}/blob.bin`); expect(dl.status).toBe(200); expect(dl.buf.equals(bytes)).toBe(true);
    // Audit + Zugriff
    expect(await cnt(`SELECT count(*)::int n FROM audit_log WHERE guild_id = '${ng}' AND action = 'backup.import'`)).toBe(1);
    expect((await A.get(`/api/guilds/${ng}`)).status).toBe(200);
    expect((await B.get(`/api/guilds/${ng}`)).status).toBe(200); // Mitglieder per Benutzername zugeordnet
    expect(await cnt(`SELECT count(*)::int n FROM flow_events WHERE guild_id = '${ng}'`)).toBe(0);
    await A.del(`/api/backup/imports/${jid}`);
  });

  it("Nicht zugeordnete Mitglieder werden Platzhalter ohne Login", async () => {
    const old = C.username; await db`UPDATE users SET username = ${old + "_alt"} WHERE id = ${C.id}`;
    try {
      const up = await A.req("POST", "/api/backup/imports", undefined, exportBuf); expect(up.json.analysis.users.placeholders.map((p: any) => p.username)).toEqual([old]);
      const jid = up.json.id; await A.post(`/api/backup/imports/${jid}/dry-run`, {}); let st: any;
      for (let i = 0; i < 100; i++) { st = (await A.get(`/api/backup/imports/${jid}`)).json; if (st.state !== "dry-running") break; await sleep(150); }
      await A.post(`/api/backup/imports/${jid}/run`, {}); for (let i = 0; i < 100; i++) { st = (await A.get(`/api/backup/imports/${jid}`)).json; if (st.state !== "running") break; await sleep(150); }
      expect(st.state).toBe("done"); expect(st.result.users.placeholders).toBe(1);
      const ph = (await db`SELECT u.id, u.username, u.password_hash FROM users u JOIN messages m ON m.author_id = u.id JOIN channels c ON c.id = m.channel_id WHERE c.guild_id = ${st.result.guildId} AND m.content = 'Gast schreibt'`)[0];
      expect(ph.username).toMatch(/~/); expect(ph.password_hash).toBeNull(); expect(ph.id).not.toBe(C.id);
      const bad = new Client(); expect((await bad.post("/api/auth/login", { username: ph.username, password: "irgendwas" })).status).toBeGreaterThanOrEqual(400);
      expect((await A.post(`/api/guilds/${st.result.guildId}/transfer`, { userId: ph.id })).status).toBe(400); // Platzhalter kann nicht Besitzer werden
      await A.del(`/api/backup/imports/${jid}`);
    } finally { await db`UPDATE users SET username = ${old} WHERE id = ${C.id}`; }
  });

  it("Beschädigte, manipulierte, zu neue und fremde Dateien werden abgelehnt – ohne Reste", async () => {
    const before = (await db`SELECT count(*)::int n FROM guilds`)[0].n;
    expect((await A.req("POST", "/api/backup/imports", undefined, Buffer.from("kein zip".repeat(100)))).status).toBe(400);
    expect((await A.req("POST", "/api/backup/imports", undefined, exportBuf.subarray(0, exportBuf.length - 40))).status).toBe(400);
    // manipulierter Inhalt: ein Byte in der Tabellendatei der Nachrichten ändern (Datenbereich, nicht Verzeichnis)
    const zip = await ZipReader.open(exportFile); const e = zip.entries.get("tables/messages.ndjson")!; await zip.close();
    const flipped = Buffer.from(exportBuf); flipped[e.offset + 30 + "tables/messages.ndjson".length + 20 + Math.floor(e.csize / 2)] ^= 0x55;
    const up = await A.req("POST", "/api/backup/imports", undefined, flipped);
    if (up.status === 200) { const jid = up.json.id; expect(jid).toBeTruthy(); await A.post(`/api/backup/imports/${jid}/dry-run`, {}); let st: any; for (let i = 0; i < 100; i++) { st = (await A.get(`/api/backup/imports/${jid}`)).json; if (st.state !== "dry-running") break; await sleep(100); } expect(st.state).toBe("failed"); expect(st.error).toMatch(/Prüfsumme|beschädigt|CRC/); await A.del(`/api/backup/imports/${jid}`); } else expect(up.status).toBe(400);
    // zu neue Version / zu neue Migration / gefälschte Gesamtprüfsumme
    const rewrite = async (mut: (m: any) => void) => {
      const src = await ZipReader.open(exportFile); const m = JSON.parse((await src.readAll("manifest.json")).toString()); mut(m);
      const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nx-rw-")), "x.nexus"); const z = new ZipWriter(sinkFromWritable(fs.createWriteStream(f)));
      for (const n of src.entries.keys()) if (n !== "manifest.json") await z.addStream(n, src.read(n));
      await z.addBuffer("manifest.json", JSON.stringify(m)); await z.finish(); await src.close(); return fs.readFileSync(f);
    };
    let r = await A.req("POST", "/api/backup/imports", undefined, await rewrite((m) => { m.formatVersion = 99; })); expect(r.status).toBe(400); expect(r.json.error).toMatch(/Version/);
    r = await A.req("POST", "/api/backup/imports", undefined, await rewrite((m) => { m.schema.migrations.push("999_zukunft.sql"); })); expect(r.status).toBe(200); expect(r.json.analysis.ok).toBe(false); expect(r.json.analysis.errors[0]).toMatch(/neueren Nexus-Version/);
    expect(r.json.state).toBe("rejected"); expect(r.json.id).toBeNull();
    r = await A.req("POST", "/api/backup/imports", undefined, await rewrite((m) => { m.checksum = "0".repeat(64); })); expect(r.json.analysis.ok).toBe(false); expect(r.json.analysis.errors.join(" ")).toMatch(/Prüfsumme/);
    expect((await db`SELECT count(*)::int n FROM guilds`)[0].n).toBe(before);
    expect((await new Client().req("POST", "/api/backup/imports", undefined, exportBuf)).status).toBe(401);
  });

  it("Zeitplan, Aufbewahrung, Download/Löschen, Status", async () => {
    expect((await B.put(`/api/guilds/${gid}/backup/settings`, { enabled: true, frequency: "daily", hour: 3, weekday: 1, keep: 2 })).status).toBe(403);
    expect((await A.put(`/api/guilds/${gid}/backup/settings`, { enabled: true, frequency: "daily", hour: 99, weekday: 1, keep: 2 })).status).toBe(400);
    expect((await A.put(`/api/guilds/${gid}/backup/settings`, { enabled: true, frequency: "daily", hour: 3, weekday: 1, keep: 2, dir: "/tmp/nx-fremd" })).status).toBe(400); // eigener Ordner nur lokal
    const s = (await A.put(`/api/guilds/${gid}/backup/settings`, { enabled: true, frequency: "daily", hour: 3, weekday: 1, keep: 2 })).json; expect(s.nextRunAt).toBeTruthy();
    expect((await A.post(`/api/guilds/${gid}/backup/run`, {})).json.started).toBe(true);
    let info: any; for (let i = 0; i < 100; i++) { info = (await A.get(`/api/guilds/${gid}/backup`)).json; if (!info.running && info.files.length === 1) break; await sleep(150); }
    expect(info.files).toHaveLength(1); expect(info.files[0].kind).toBe("manual"); expect(info.files[0].sha256).toHaveLength(64);
    // drei automatische Läufe nacheinander → nur 2 bleiben (manuell bleibt zusätzlich)
    for (let k = 0; k < 3; k++) {
      await db`UPDATE backup_settings SET next_run_at = now() - interval '1 minute' WHERE guild_id = ${gid}`;
      const n0 = (await A.get(`/api/guilds/${gid}/backup`)).json.runs.filter((r: any) => r.kind === "auto" && r.status === "ok").length;
      for (let i = 0; i < 80; i++) { await sleep(250); const x = (await A.get(`/api/guilds/${gid}/backup`)).json; if (x.runs.filter((r: any) => r.kind === "auto" && r.status === "ok").length > n0) break; }
      await sleep(1100); // Zeitstempel im Dateinamen ist sekundengenau
    }
    info = (await A.get(`/api/guilds/${gid}/backup`)).json;
    expect(info.files.filter((f: any) => f.kind === "auto")).toHaveLength(2); expect(info.files.filter((f: any) => f.kind === "manual")).toHaveLength(1);
    expect(info.settings.lastStatus).toBe("ok"); expect(new Date(info.settings.nextRunAt).getTime()).toBeGreaterThan(Date.now());
    const name = info.files[0].name; const dl = await A.get(`/api/guilds/${gid}/backup/files/${name}`); expect(dl.status).toBe(200);
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nx-dl-")), "d.nexus"); fs.writeFileSync(f, dl.buf); const z = await ZipReader.open(f); expect(z.entries.has("manifest.json")).toBe(true); await z.close();
    expect((await A.get(`/api/guilds/${gid}/backup/files/..%2F..%2Fetc%2Fpasswd`)).status).toBe(400);
    expect((await B.get(`/api/guilds/${gid}/backup/files/${name}`)).status).toBe(403);
    expect((await A.del(`/api/guilds/${gid}/backup/files/${name}`)).status).toBe(200);
    expect((await A.get(`/api/guilds/${gid}/backup`)).json.files.map((x: any) => x.name)).not.toContain(name);
    expect((await db`SELECT count(*)::int n FROM audit_log WHERE guild_id = ${gid} AND action LIKE 'backup.%'`)[0].n).toBeGreaterThanOrEqual(4);
  }, 60_000);

  it("Besitz übertragen (Besitzer kann sonst nur löschen)", async () => {
    expect((await B.post(`/api/guilds/${gid}/transfer`, { userId: B.id })).status).toBe(403);
    expect((await A.post(`/api/guilds/${gid}/transfer`, { userId: "gibtsnicht" })).status).toBe(400);
    expect((await A.post(`/api/guilds/${gid}/transfer`, { userId: B.id })).status).toBe(200);
    expect((await db`SELECT owner_id FROM guilds WHERE id = ${gid}`)[0].owner_id).toBe(B.id);
    expect((await A.del(`/api/guilds/${gid}/members/${A.id}`)).status).toBe(200); // ehemaliger Besitzer kann jetzt verlassen
    expect((await A.get(`/api/guilds/${gid}`)).status).toBe(403);
  });
});
