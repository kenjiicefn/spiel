/** HTTP-Routen für Sicherung/Wiederherstellung (Export, Import-Jobs, Zeitplan) und Besitz-Übertragung. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { PassThrough, Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { sql } from "../../lib/db.js";
import { config } from "../../lib/config.js";
import { id } from "../../lib/ids.js";
import { requireUser } from "../../lib/auth.js";
import { HttpError, audit, bad, forbid, notFound } from "../../lib/access.js";
import { diskUsage } from "../../lib/storage.js";
import { emitToGuild, emitToUser, refreshRooms } from "../../lib/realtime.js";
import { ensureClaudeMember } from "../../lib/claudeUser.js";
import { exportGuild } from "./export.js";
import { sinkFromWritable } from "./zip.js";
import { analyzeArchive, runImport, withImportLock, importLimits, ImportError, type Analysis, type ImportResult, type ImportProgress } from "./import.js";
import {
  getSettings, saveSettings, listBackups, deleteBackup, createBackup, effectiveDir, defaultDir, customDirAllowed, recentRuns, runningBackup,
  backupFileRe, startScheduler, stopScheduler,
} from "./service.js";

export async function requireGuildOwner(uid: string, gid: string) {
  const [g] = await sql`SELECT id, name, owner_id FROM guilds WHERE id = ${gid}`;
  if (!g) throw notFound("Server nicht gefunden");
  if (g.owner_id !== uid) throw forbid("Nur der Besitzer kann Sicherungen verwalten");
  return g as { id: string; name: string; owner_id: string };
}

// ---------------------------------------------------------------- Import-Jobs (im Speicher, Datei im temporären Ordner)
interface Job {
  id: string; userId: string; file: string; created: number; state: "uploaded" | "dry-running" | "dry-ok" | "running" | "done" | "failed";
  analysis: Analysis; progress: ImportProgress | null; dry: ImportResult | null; result: ImportResult | null; error: string | null; name: string | null; abort: AbortController;
}
const jobs = new Map<string, Job>();
const tmpDir = () => path.join(config.dataDir, "tmp", "imports");
const JOB_TTL = 2 * 3600_000;
const publicJob = (j: Job) => ({ id: j.id, state: j.state, analysis: j.analysis, progress: j.progress, dry: j.dry, result: j.result, error: j.error });
async function dropJob(j: Job) { jobs.delete(j.id); j.abort.abort(); await fsp.rm(j.file, { force: true }).catch(() => {}); }
const getJob = (uid: string, jid: string) => { const j = jobs.get(jid); if (!j || j.userId !== uid) throw notFound("Import nicht gefunden (abgelaufen?)"); return j; };

export async function routes(app: FastifyInstance) {
  app.addContentTypeParser("application/octet-stream", (_req, payload, done) => done(null, payload));
  await fsp.rm(tmpDir(), { recursive: true, force: true }).catch(() => {});
  await fsp.mkdir(tmpDir(), { recursive: true });
  const sweeper = setInterval(() => { for (const j of jobs.values()) if (Date.now() - j.created > JOB_TTL && !["running", "dry-running"].includes(j.state)) void dropJob(j); }, 10 * 60_000); sweeper.unref();
  app.addHook("onReady", async () => { await startScheduler(app.log); });
  app.addHook("onClose", async () => { stopScheduler(); clearInterval(sweeper); for (const j of [...jobs.values()]) await dropJob(j); });

  // ------------------------------------------------------------ Status / Einstellungen
  app.get("/api/guilds/:gid/backup", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    const g = await requireGuildOwner(uid, gid);
    const st = await getSettings(gid); const dir = effectiveDir(gid, st.dir);
    const [files, runs] = await Promise.all([listBackups(gid, dir), recentRuns(gid, 8)]);
    const disk = await diskUsage().catch(() => null);
    return {
      guild: { id: g.id, name: g.name }, settings: st, dir, defaultDir: defaultDir(gid), customDirAllowed: customDirAllowed(), desktop: process.env.NEXUS_LOCAL === "1",
      running: runningBackup(gid), files, runs, diskFree: disk?.free ?? null, limits: importLimits(),
    };
  });

  app.put("/api/guilds/:gid/backup/settings", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any; await requireGuildOwner(uid, gid);
    const b = z.object({
      enabled: z.boolean(), frequency: z.enum(["daily", "weekly"]), hour: z.number().int().min(0).max(23), weekday: z.number().int().min(0).max(6),
      keep: z.number().int().min(1).max(100), dir: z.string().trim().max(500).nullable().optional(),
    }).parse(req.body);
    if (b.dir && !customDirAllowed()) throw bad("Ein eigener Ordner ist nur in der Desktop-App oder mit BACKUP_ALLOW_CUSTOM_DIR=1 möglich");
    await saveSettings(gid, uid, { ...b, dir: b.dir || null });
    return getSettings(gid);
  });

  // Sicherung jetzt (im Hintergrund; Status über GET /backup)
  app.post("/api/guilds/:gid/backup/run", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any; await requireGuildOwner(uid, gid);
    if (runningBackup(gid)) throw bad("Es läuft bereits eine Sicherung");
    void createBackup(gid, uid, "manual").then(() => emitToUser(uid, "backup:done", { guildId: gid, ok: true }))
      .catch((e) => { app.log.error(e, "Sicherung fehlgeschlagen"); emitToUser(uid, "backup:done", { guildId: gid, ok: false }); });
    return { started: true };
  });

  const fileParam = async (req: any) => {
    const uid = await requireUser(req); const { gid, name } = req.params as any; await requireGuildOwner(uid, gid);
    if (!backupFileRe(gid).test(name)) throw bad("Ungültiger Dateiname");
    const st = await getSettings(gid); const dir = effectiveDir(gid, st.dir);
    return { uid, gid, name, dir, p: path.join(dir, name) };
  };
  app.get("/api/guilds/:gid/backup/files/:name", async (req, reply) => {
    const { p, name, gid, uid } = await fileParam(req);
    const stt = await fsp.stat(p).catch(() => null); if (!stt?.isFile()) throw notFound("Sicherung nicht gefunden");
    await audit(gid, uid, "backup.download", name);
    reply.header("content-type", "application/octet-stream").header("content-length", stt.size).header("content-disposition", `attachment; filename="${name}"`);
    return reply.send(fs.createReadStream(p));
  });
  app.delete("/api/guilds/:gid/backup/files/:name", async (req) => {
    const { gid, name, dir, uid } = await fileParam(req);
    await deleteBackup(gid, dir, name); await audit(gid, uid, "backup.delete", name);
    return { ok: true };
  });

  // ------------------------------------------------------------ Export als Download (Strom, kein Zwischenspeicher)
  app.get("/api/guilds/:gid/backup/export", async (req, reply) => {
    const uid = await requireUser(req); const { gid } = req.params as any; const g = await requireGuildOwner(uid, gid);
    const out = new PassThrough({ highWaterMark: 1 << 20 }); const ac = new AbortController();
    const slug = g.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "server";
    const fname = `nexus-${slug}-${new Date().toISOString().slice(0, 10)}.nexus`;
    const runId = id();
    await sql`INSERT INTO backup_runs (id, guild_id, kind, status, actor_id, file) VALUES (${runId}, ${gid}, 'export', 'running', ${uid}, ${fname})`;
    reply.raw.on("close", () => { if (!reply.raw.writableFinished) { ac.abort(); out.destroy(); } });
    void exportGuild(sinkFromWritable(out), gid, { signal: ac.signal }).then(async (r) => {
      const rows = r.manifest.tables.reduce((a, t) => a + t.rows, 0);
      await sql`UPDATE backup_runs SET status = 'ok', bytes = ${r.bytes}, rows = ${rows}, files = ${r.manifest.files.count}, finished_at = now() WHERE id = ${runId}`;
      await audit(gid, uid, "backup.export", fname, { bytes: r.bytes, rows, files: r.manifest.files.count });
    }).catch(async (e) => {
      app.log.error(e, "Export fehlgeschlagen"); out.destroy(e);
      await sql`UPDATE backup_runs SET status = 'failed', error = ${String(e?.message ?? e).slice(0, 400)}, finished_at = now() WHERE id = ${runId}`.catch(() => {});
    });
    reply.header("content-type", "application/octet-stream").header("content-disposition", `attachment; filename="${fname}"`).header("cache-control", "no-store");
    return reply.send(out);
  });

  // ------------------------------------------------------------ Import
  /** Datei hochladen (roher Strom, kein RAM-Puffer) + Vorprüfung. Jeder angemeldete Nutzer darf importieren – er wird Besitzer des NEUEN Servers. */
  app.post("/api/backup/imports", { config: { rateLimit: { max: 12, timeWindow: "1 minute" } } }, async (req) => {
    const uid = await requireUser(req);
    const [u] = await sql`SELECT is_bot FROM users WHERE id = ${uid}`; if (!u || u.is_bot) throw forbid();
    const limits = importLimits();
    const len = Number(req.headers["content-length"] ?? 0);
    if (len > limits.maxArchiveBytes) throw new HttpError(413, `Datei zu groß (Limit ${(limits.maxArchiveBytes / 1024 ** 3).toFixed(1)} GB)`);
    if ([...jobs.values()].filter((j) => j.userId === uid).length >= 3) throw bad("Du hast schon mehrere offene Importe – bitte erst abschließen oder verwerfen");
    const disk = await diskUsage().catch(() => null);
    if (disk && (len || 0) * 1.05 + 1024 ** 3 > disk.free) throw new HttpError(507, "Nicht genug Speicherplatz für den Import");
    if (!req.body || typeof (req.body as any).pipe !== "function") throw bad("Erwartet wird die .nexus-Datei als Anfrage-Inhalt (application/octet-stream)");
    const jid = id(); const file = path.join(tmpDir(), `${jid}.nexus`); let n = 0;
    const counter = new Transform({ transform(c, _e, cb) { n += c.length; n > limits.maxArchiveBytes ? cb(new HttpError(413, "Datei zu groß")) : cb(null, c); } });
    try {
      await pipeline(req.body as Readable, counter, fs.createWriteStream(file, { mode: 0o600 }));
      if (n === 0) throw bad("Leere Datei");
      const analysis = await analyzeArchive(file, limits);
      const j: Job = { id: jid, userId: uid, file, created: Date.now(), state: "uploaded", analysis, progress: null, dry: null, result: null, error: null, name: null, abort: new AbortController() };
      if (!analysis.ok) { await fsp.rm(file, { force: true }).catch(() => {}); return { ...publicJob(j), id: null, state: "rejected" }; } // nicht importierbar: nichts aufheben
      jobs.set(jid, j);
      return publicJob(j);
    } catch (e: any) {
      await fsp.rm(file, { force: true }).catch(() => {});
      if (e instanceof ImportError) throw bad(e.message);
      throw e;
    }
  });

  app.get("/api/backup/imports/:id", async (req) => publicJob(getJob(await requireUser(req), (req.params as any).id)));
  app.delete("/api/backup/imports/:id", async (req) => { const j = getJob(await requireUser(req), (req.params as any).id); if (["running", "dry-running"].includes(j.state)) j.abort.abort(); await dropJob(j); return { ok: true }; });

  const start = (j: Job, dryRun: boolean) => {
    j.state = dryRun ? "dry-running" : "running"; j.error = null; j.progress = null; j.abort = new AbortController();
    void withImportLock(() => runImport(j.file, { importerId: j.userId, name: j.name ?? undefined, dryRun, signal: j.abort.signal, onProgress: (p) => { j.progress = p; } }))
      .then(async (r) => {
        if (dryRun) { j.dry = r; j.state = "dry-ok"; return; }
        j.result = r; j.state = "done";
        const gid = r.guildId!;
        await ensureClaudeMember(gid).catch(() => {});
        await refreshRooms(j.userId).catch(() => {});
        await sql`INSERT INTO backup_runs (id, guild_id, kind, status, actor_id, file, rows, files, finished_at) VALUES (${id()}, ${gid}, 'import', 'ok', ${j.userId}, ${j.analysis.manifest.guild.name}, ${Object.values(r.counts).reduce((a, b) => a + b, 0)}, ${r.files.count}, now())`.catch(() => {});
        emitToUser(j.userId, "guild:update", { guildId: gid });
        await fsp.rm(j.file, { force: true }).catch(() => {});
      })
      .catch((e: any) => { j.state = "failed"; j.error = e instanceof ImportError ? e.message : String(e?.message ?? e).slice(0, 500); if (!(e instanceof ImportError)) app.log.error(e, "Import fehlgeschlagen"); });
  };
  const nameSchema = z.object({ name: z.string().trim().min(1).max(100).optional() });
  app.post("/api/backup/imports/:id/dry-run", async (req) => {
    const j = getJob(await requireUser(req), (req.params as any).id);
    if (["running", "dry-running"].includes(j.state)) throw bad("Es läuft bereits ein Vorgang");
    if (j.state === "done") throw bad("Dieser Import ist bereits abgeschlossen");
    j.name = nameSchema.parse(req.body ?? {}).name ?? null; start(j, true); return publicJob(j);
  });
  app.post("/api/backup/imports/:id/run", { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } }, async (req) => {
    const j = getJob(await requireUser(req), (req.params as any).id);
    if (j.state === "running" || j.state === "dry-running") throw bad("Es läuft bereits ein Vorgang");
    if (j.state === "done") throw bad("Dieser Import ist bereits abgeschlossen");
    if (j.state !== "dry-ok") throw bad("Bitte zuerst den Trockenlauf durchführen");
    const nm = nameSchema.parse(req.body ?? {}).name ?? null; if (nm !== j.name) throw bad("Der Name wurde seit dem Trockenlauf geändert – bitte Trockenlauf wiederholen");
    start(j, false); return publicJob(j);
  });

  // ------------------------------------------------------------ Mehrere Server: Besitz übertragen (Besitzer kann sonst nur löschen)
  app.post("/api/guilds/:gid/transfer", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any; await requireGuildOwner(uid, gid);
    const b = z.object({ userId: z.string().min(1).max(64) }).parse(req.body);
    if (b.userId === uid) throw bad("Du bist bereits Besitzer");
    const [m] = await sql`SELECT u.id, u.is_bot, u.password_hash IS NULL AS placeholder FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND m.user_id = ${b.userId}`;
    if (!m) throw bad("Diese Person ist kein Mitglied des Servers");
    if (m.is_bot) throw bad("Ein Bot kann nicht Besitzer werden");
    if (m.placeholder) throw bad("Platzhalter-Konten (aus einem Import) können sich nicht anmelden und nicht Besitzer werden");
    await sql`UPDATE guilds SET owner_id = ${b.userId} WHERE id = ${gid}`;
    await audit(gid, uid, "guild.transfer", b.userId);
    await refreshRooms(uid); await refreshRooms(b.userId);
    emitToGuild(gid, "guild:update", { guildId: gid }); emitToGuild(gid, "members:update", { guildId: gid });
    return { ok: true };
  });
}
