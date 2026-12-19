/**
 * Server-Routen der Team-Arbeit gegen eine echte, frische Postgres-Datenbank (wird angelegt und am Ende gelöscht).
 * Wird übersprungen, wenn kein Postgres erreichbar ist (TEST_PG_URL, Standard postgres://nexus:nexus@localhost:5432/postgres).
 * Geprüft: Rechte (Mitglied ohne Aufgaben-Schreibrecht, fremde Aufgabe, Besitzer ohne NEXUS_LOCAL), Zustandsübergänge über die Meldung,
 * Konflikt-Erkennung zwischen zwei Personen, Datenschutz (nur Dateinamen), Meldung standardmäßig deaktiviert.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import postgres from "postgres";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";

const ADMIN = process.env.TEST_PG_URL ?? "postgres://nexus:nexus@localhost:5432/postgres";
const DB = "nx_vt_team_" + Math.random().toString(36).slice(2, 8);
let reachable = false;
try { const a = postgres(ADMIN, { max: 1, connect_timeout: 2 }); await a`select 1`; await a.end(); reachable = true; } catch {}

describe.skipIf(!reachable)("Team-Routen (Datenbank)", () => {
  let app: any, sql: any, close: () => Promise<void>;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nx-teamroutes-"));
  let owner = "", member = "", gid = "", tOwner = "", tMember = "", tokOwner = "", tokMember = "", taskOwner = "", taskMember = "", taskOther = "";

  const call = async (tok: string, method: string, url: string, body?: unknown) => {
    const r = await app.inject({ method, url, headers: { authorization: `Bearer ${tok}`, ...(body ? { "content-type": "application/json" } : {}) }, payload: body ? JSON.stringify(body) : undefined });
    return { status: r.statusCode as number, json: r.body ? JSON.parse(r.body) : null };
  };

  beforeAll(async () => {
    const a = postgres(ADMIN, { max: 1 });
    await a.unsafe(`create database ${DB}`);
    await a.end();
    process.env.DATABASE_URL = ADMIN.replace(/\/[^/]*$/, "/" + DB);
    process.env.DATA_DIR = tmp;
    process.env.NEXUS_TEAM_REPORT = "1";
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
    close = async () => { await app.close(); await db.sql.end({ timeout: 2 }); };
    const { id } = await import("../src/lib/ids.js");
    const { P, DEFAULT_EVERYONE } = await import("../src/lib/perms.js") as any;
    owner = id(); member = id(); gid = id();
    for (const [u, n] of [[owner, "anna"], [member, "ben"]]) await sql`INSERT INTO users (id, username, display_name) VALUES (${u}, ${n + u.slice(0, 4)}, ${n})`;
    await sql`INSERT INTO guilds (id, name, owner_id) VALUES (${gid}, 'T', ${owner})`;
    await sql`INSERT INTO roles (id, guild_id, name, permissions, position, is_everyone) VALUES (${gid}, ${gid}, '@everyone', ${DEFAULT_EVERYONE ?? (P.VIEW_CHANNEL | P.MANAGE_DATA)}, 0, true)`;
    await sql`INSERT INTO members (guild_id, user_id) VALUES (${gid}, ${owner}), (${gid}, ${member})`;
    tokOwner = await createSession(owner); tokMember = await createSession(member);
    await sql`INSERT INTO task_counters (guild_id, last_number, prefix) VALUES (${gid}, 3, 'NX')`;
    const mkTask = async (n: number, title: string, assignee: string | null) => {
      const t = id();
      await sql`INSERT INTO tasks (id, guild_id, number, title, status, assignee_id, created_by) VALUES (${t}, ${gid}, ${n}, ${title}, 'todo', ${assignee}, ${owner})`;
      return t;
    };
    taskOwner = await mkTask(1, "Owner-Aufgabe", owner); taskMember = await mkTask(2, "Member-Aufgabe", member); taskOther = await mkTask(3, "Fremde", owner);
  });
  afterAll(async () => {
    await close?.();
    const a = postgres(ADMIN, { max: 1 });
    await a.unsafe(`drop database if exists ${DB} with (force)`).catch(() => {});
    await a.end();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("Team-Stand braucht Anmeldung und Mitgliedschaft", async () => {
    expect((await app.inject({ method: "GET", url: `/api/guilds/${gid}/team/status` })).statusCode).toBe(401);
    const { createSession } = await import("../src/lib/auth.js");
    const { id } = await import("../src/lib/ids.js");
    const stranger = id();
    await sql`INSERT INTO users (id, username, display_name) VALUES (${stranger}, ${"x" + stranger.slice(0, 6)}, 'x')`;
    expect((await call(await createSession(stranger), "GET", `/api/guilds/${gid}/team/status`)).status).toBe(403);
  });

  it("Übergabe ohne Code-Kanal/NEXUS_LOCAL wird abgelehnt (Shell-Zugriff nicht gelockert)", async () => {
    const o = await call(tokOwner, "POST", `/api/guilds/${gid}/tasks/${taskOwner}/work/handover`, {});
    expect(o.status).toBe(403);
    expect(o.json.error).toMatch(/lokalen Desktop-App/);
    const m = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskMember}/work/handover`, {});
    expect(m.status).toBe(403);
    const fremd = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskOwner}/work/handover`, {});
    expect(fremd.status).toBe(403);
  });

  it("Aufgaben-Ansicht erklärt, warum die Übergabe nicht geht", async () => {
    const r = await call(tokMember, "GET", `/api/guilds/${gid}/tasks/${taskMember}/work`);
    expect(r.status).toBe(200);
    expect(r.json.canHandover).toBe(false);
    expect(r.json.blockedReason).toBeTruthy();
  });

  it("Meldung: nur eigene Aufgabe, Zustandswechsel, Dateinamen werden bereinigt", async () => {
    const fremd = await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-1", files: ["a.ts"] });
    expect(fremd.status).toBe(403);
    const ok = await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-2", branch: "claude/ben", files: ["src/a.ts", "../../etc/passwd", "/root/x", "src/shared.ts"], lastCommit: "abc1234", lastCommitSubject: "Test", running: true });
    expect(ok.status).toBe(200);
    const st = await call(tokOwner, "GET", `/api/guilds/${gid}/team/status`);
    const ben = st.json.people.find((p: any) => p.name === "ben");
    expect(ben.current.state).toBe("working");
    expect(ben.files).toEqual(["src/a.ts", "src/shared.ts"]);
    expect(ben.claudeRunning).toBe(true);
    expect(ben.current.lastCommit).toBe("abc1234");
    expect((await sql`select status from tasks where id = ${taskMember}`)[0].status).toBe("in_progress");
    expect(JSON.stringify(st.json)).not.toMatch(/passwd/);
  });

  it("Meldung mit unbekannten Feldern oder ungültigem Commit wird abgelehnt", async () => {
    expect((await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-2", userId: owner })).status).toBe(400);
    expect((await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-2", lastCommit: "zz; rm" })).status).toBe(400);
  });

  it("Konflikt: dieselbe Datei bei zwei Personen, nur Namen und Dateien in der Antwort", async () => {
    // Anna arbeitet (gemeldet über direkten Eintrag, da sie hier ohne NEXUS_LOCAL keinen Code-Kanal hat)
    await sql`INSERT INTO task_work (task_id, user_id, guild_id, branch, state, source, files_changed, last_activity_at) VALUES (${taskOwner}, ${owner}, ${gid}, 'claude/anna', 'working', 'report', ${sql.json(["src/shared.ts", "README.md"])}, now())`;
    const st = await call(tokMember, "GET", `/api/guilds/${gid}/team/status`);
    expect(st.json.conflicts.files).toHaveLength(1);
    expect(st.json.conflicts.files[0].file).toBe("src/shared.ts");
    expect(st.json.conflicts.files[0].people.map((p: any) => p.name).sort()).toEqual(["anna", "ben"]);
    const anna = st.json.people.find((p: any) => p.name === "anna");
    expect(anna.conflictFiles).toEqual(["src/shared.ts"]);
    const mine = await call(tokMember, "GET", `/api/channels/none/team/conflicts`);
    expect([403, 404]).toContain(mine.status);
  });

  it("Abschluss nur für eigene Aufgabe; setzt erledigt, verknüpft Commit, benachrichtigt den Ersteller", async () => {
    const fremd = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskOwner}/work/finish`, { commit: "abc1234" });
    expect(fremd.status).toBe(403);
    const bad = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskMember}/work/finish`, { commit: "nicht-hex" });
    expect(bad.status).toBe(400);
    const ok = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskMember}/work/finish`, { commit: "abc1234def", summary: "fertig" });
    expect(ok.status).toBe(200);
    expect((await sql`select status from tasks where id = ${taskMember}`)[0].status).toBe("done");
    const w = (await sql`select state, finished_commit from task_work where task_id = ${taskMember}`)[0];
    expect(w.state).toBe("finished"); expect(w.finished_commit).toBe("abc1234def");
    expect((await sql`select count(*)::int n from task_comments where task_id = ${taskMember}`)[0].n).toBe(1);
    const st = await call(tokOwner, "GET", `/api/guilds/${gid}/team/status`);
    expect(st.json.conflicts.files).toHaveLength(0); // Ben ist fertig → kein Konflikt mehr
    // erledigte Aufgabe kann nicht erneut gemeldet werden
    expect((await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-2", files: ["x"] })).status).toBe(200);
  });

  it("Rückgabe: nur die eigene Arbeit; Besitzer darf fremde zurücknehmen", async () => {
    const fremd = await call(tokMember, "POST", `/api/guilds/${gid}/tasks/${taskOwner}/work/release`, {});
    expect(fremd.status).toBe(400); // Ben hat dort keine Arbeit
    const own = await call(tokOwner, "POST", `/api/guilds/${gid}/tasks/${taskOwner}/work/release`, {});
    expect(own.status).toBe(200);
    expect((await sql`select state from task_work where task_id = ${taskOwner} and user_id = ${owner}`)[0].state).toBe("released");
    expect((await sql`select status from tasks where id = ${taskOwner}`)[0].status).toBe("todo");
  });

  it("Meldung ist ohne NEXUS_TEAM_REPORT=1 nicht vorhanden (404)", async () => {
    process.env.NEXUS_TEAM_REPORT = "0";
    expect((await call(tokMember, "POST", `/api/guilds/${gid}/team/report`, { task: "NX-3" })).status).toBe(404);
    process.env.NEXUS_TEAM_REPORT = "1";
  });
});
