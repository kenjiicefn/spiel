/** Sicherungen auf der Platte: Einstellungen, Zeitplan, Aufbewahrung, Verlauf. */
import fsp from "node:fs/promises";
import path from "node:path";
import { sql } from "../../lib/db.js";
import { config } from "../../lib/config.js";
import { id } from "../../lib/ids.js";
import { objectsDir } from "../../lib/storage.js";
import { audit, bad } from "../../lib/access.js";
import { exportToFile } from "./export.js";

export type Frequency = "daily" | "weekly";
export interface BackupSettings { enabled: boolean; frequency: Frequency; hour: number; weekday: number; keep: number; dir: string | null }
export const DEFAULT_SETTINGS: BackupSettings = { enabled: false, frequency: "daily", hour: 3, weekday: 1, keep: 7, dir: null };

/** Nächster Lauf nach `from` (Serverzeit). Reine Funktion. */
export function nextRun(from: Date, s: Pick<BackupSettings, "frequency" | "hour" | "weekday">): Date {
  const d = new Date(from); d.setHours(s.hour, 0, 0, 0);
  if (s.frequency === "weekly") { for (let i = 0; i < 9 && (d.getDay() !== s.weekday || d <= from); i++) d.setDate(d.getDate() + 1); }
  else if (d <= from) d.setDate(d.getDate() + 1);
  return d;
}

const stamp = (d = new Date()) => d.toISOString().replace(/[-:]/g, "").replace(/\..*$/, "").replace("T", "-");
export const backupFileName = (gid: string, kind: "auto" | "manual", d = new Date()) => `nexus-backup-${gid}-${stamp(d)}-${kind}.nexus`;
export const backupFileRe = (gid: string) => new RegExp(`^nexus-backup-${gid.replace(/[^a-z0-9]/gi, "")}-\\d{8}-\\d{6}-(auto|manual)\\.nexus$`);

export const customDirAllowed = () => process.env.NEXUS_LOCAL === "1" || process.env.BACKUP_ALLOW_CUSTOM_DIR === "1";
export const defaultDir = (gid: string) => path.join(config.dataDir, "backups", gid);
export const effectiveDir = (gid: string, dir: string | null | undefined) => (dir && customDirAllowed() ? path.resolve(dir) : defaultDir(gid));

/** Prüft, ob ein Zielordner benutzbar ist (absolut, beschreibbar, nicht im Objektspeicher). */
export async function validateDir(dir: string): Promise<string> {
  if (!path.isAbsolute(dir)) throw bad("Der Ordner muss ein absoluter Pfad sein");
  const abs = path.resolve(dir);
  if (abs === path.parse(abs).root) throw bad("Bitte einen Unterordner wählen, nicht die oberste Ebene");
  const rel = path.relative(objectsDir, abs);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) throw bad("Der Ordner darf nicht im Datenspeicher von Nexus liegen");
  try {
    await fsp.mkdir(abs, { recursive: true });
    const probe = path.join(abs, `.nexus-write-test-${id()}`);
    await fsp.writeFile(probe, "ok"); await fsp.rm(probe, { force: true });
  } catch (e: any) { throw bad(`In diesen Ordner kann nicht geschrieben werden (${e.code ?? e.message})`); }
  return abs;
}

export async function getSettings(gid: string): Promise<BackupSettings & { nextRunAt: string | null; lastRunAt: string | null; lastStatus: string | null; lastError: string | null; lastFile: string | null; lastBytes: number | null }> {
  const [r] = await sql`SELECT * FROM backup_settings WHERE guild_id = ${gid}`;
  if (!r) return { ...DEFAULT_SETTINGS, nextRunAt: null, lastRunAt: null, lastStatus: null, lastError: null, lastFile: null, lastBytes: null };
  return { enabled: r.enabled, frequency: r.frequency, hour: r.hour, weekday: r.weekday, keep: r.keep, dir: r.dir ?? null,
    nextRunAt: r.next_run_at ? new Date(r.next_run_at).toISOString() : null, lastRunAt: r.last_run_at ? new Date(r.last_run_at).toISOString() : null,
    lastStatus: r.last_status, lastError: r.last_error, lastFile: r.last_file, lastBytes: r.last_bytes == null ? null : Number(r.last_bytes) };
}

export async function saveSettings(gid: string, by: string, s: BackupSettings) {
  const dir = s.dir ? await validateDir(s.dir) : null;
  const next = s.enabled ? nextRun(new Date(), s) : null;
  await sql`INSERT INTO backup_settings (guild_id, enabled, frequency, hour, weekday, keep, dir, next_run_at, updated_by, updated_at)
    VALUES (${gid}, ${s.enabled}, ${s.frequency}, ${s.hour}, ${s.weekday}, ${s.keep}, ${dir}, ${next}, ${by}, now())
    ON CONFLICT (guild_id) DO UPDATE SET enabled = EXCLUDED.enabled, frequency = EXCLUDED.frequency, hour = EXCLUDED.hour, weekday = EXCLUDED.weekday,
      keep = EXCLUDED.keep, dir = EXCLUDED.dir, next_run_at = EXCLUDED.next_run_at, updated_by = EXCLUDED.updated_by, updated_at = now()`;
  await audit(gid, by, "backup.settings", gid, { ...s, dir });
}

export interface BackupFile { name: string; bytes: number; at: string; kind: "auto" | "manual"; sha256: string | null }
export async function listBackups(gid: string, dir: string): Promise<BackupFile[]> {
  let names: string[] = []; try { names = await fsp.readdir(dir); } catch { return []; }
  const re = backupFileRe(gid); const out: BackupFile[] = [];
  for (const n of names.filter((x) => re.test(x)).sort().reverse()) {
    try {
      const st = await fsp.stat(path.join(dir, n));
      const sha = await fsp.readFile(path.join(dir, n + ".sha256"), "utf8").then((t) => t.split(/\s/)[0] || null).catch(() => null);
      out.push({ name: n, bytes: st.size, at: st.mtime.toISOString(), kind: n.endsWith("-auto.nexus") ? "auto" : "manual", sha256: sha });
    } catch { /* verschwunden */ }
  }
  return out;
}
export async function deleteBackup(gid: string, dir: string, name: string) {
  if (!backupFileRe(gid).test(name)) throw bad("Ungültiger Dateiname");
  await fsp.rm(path.join(dir, name), { force: true }); await fsp.rm(path.join(dir, name + ".sha256"), { force: true });
}
/** Behält die `keep` neuesten automatischen Sicherungen, löscht ältere. Manuelle bleiben unangetastet. */
export async function applyRetention(gid: string, dir: string, keep: number): Promise<string[]> {
  const autos = (await listBackups(gid, dir)).filter((f) => f.kind === "auto");
  const gone: string[] = [];
  for (const f of autos.slice(Math.max(1, keep))) { await deleteBackup(gid, dir, f.name).catch(() => {}); gone.push(f.name); }
  return gone;
}

// ---------------------------------------------------------------- Läufe
const running = new Map<string, { since: number; kind: string }>();
export const runningBackup = (gid: string) => running.get(gid) ?? null;

export interface BackupResult { file: string; dir: string; bytes: number; sha256: string; rows: number; files: number; durationMs: number; removed: string[] }

export async function createBackup(gid: string, actorId: string | null, kind: "auto" | "manual"): Promise<BackupResult> {
  if (running.has(gid)) throw bad("Für diesen Server läuft bereits eine Sicherung");
  const st = await getSettings(gid);
  const dir = effectiveDir(gid, st.dir);
  const file = backupFileName(gid, kind);
  const runId = id(); const t0 = Date.now();
  running.set(gid, { since: t0, kind });
  await sql`INSERT INTO backup_runs (id, guild_id, kind, status, actor_id, file) VALUES (${runId}, ${gid}, ${kind}, 'running', ${actorId}, ${file})`;
  try {
    const r = await exportToFile(gid, path.join(dir, file));
    const rows = r.manifest.tables.reduce((a, t) => a + t.rows, 0);
    const removed = kind === "auto" ? await applyRetention(gid, dir, st.keep) : [];
    await sql`UPDATE backup_runs SET status = 'ok', bytes = ${r.bytes}, sha256 = ${r.sha256}, rows = ${rows}, files = ${r.manifest.files.count}, finished_at = now() WHERE id = ${runId}`;
    const next = st.enabled ? nextRun(new Date(), st) : null;
    await sql`INSERT INTO backup_settings (guild_id, last_run_at, last_status, last_error, last_file, last_bytes, next_run_at)
      VALUES (${gid}, now(), 'ok', NULL, ${file}, ${r.bytes}, ${next}::timestamptz)
      ON CONFLICT (guild_id) DO UPDATE SET last_run_at = now(), last_status = 'ok', last_error = NULL, last_file = ${file}, last_bytes = ${r.bytes},
        next_run_at = CASE WHEN backup_settings.enabled THEN ${next}::timestamptz ELSE NULL END`;
    await audit(gid, actorId, kind === "auto" ? "backup.auto" : "backup.create", file, { bytes: r.bytes, rows, files: r.manifest.files.count });
    return { file, dir, bytes: r.bytes, sha256: r.sha256, rows, files: r.manifest.files.count, durationMs: Date.now() - t0, removed };
  } catch (e: any) {
    const msg = String(e?.code === "ENOSPC" ? "Kein Speicherplatz mehr im Zielordner" : e?.message ?? e).slice(0, 500);
    await sql`UPDATE backup_runs SET status = 'failed', error = ${msg}, finished_at = now() WHERE id = ${runId}`.catch(() => {});
    const next = st.enabled ? nextRun(new Date(), st) : null;
    await sql`INSERT INTO backup_settings (guild_id, last_run_at, last_status, last_error, next_run_at) VALUES (${gid}, now(), 'failed', ${msg}, ${next}::timestamptz)
      ON CONFLICT (guild_id) DO UPDATE SET last_run_at = now(), last_status = 'failed', last_error = ${msg}, next_run_at = CASE WHEN backup_settings.enabled THEN ${next}::timestamptz ELSE NULL END`.catch(() => {});
    throw e;
  } finally { running.delete(gid); }
}

export async function recentRuns(gid: string, limit = 10) {
  return (await sql`SELECT id, kind, status, file, bytes, rows, files, error, started_at, finished_at FROM backup_runs WHERE guild_id = ${gid} ORDER BY started_at DESC LIMIT ${limit}`)
    .map((r) => ({ ...r, bytes: r.bytes == null ? null : Number(r.bytes), rows: r.rows == null ? null : Number(r.rows) }));
}

// ---------------------------------------------------------------- Zeitgeber
let timer: NodeJS.Timeout | null = null; let ticking = false;
export async function schedulerTick(log?: { error: (...a: any[]) => void }) {
  if (ticking) return; ticking = true;
  try {
    const due = await sql`SELECT s.guild_id FROM backup_settings s JOIN guilds g ON g.id = s.guild_id
      WHERE s.enabled AND (s.next_run_at IS NULL OR s.next_run_at <= now()) ORDER BY s.next_run_at NULLS FIRST LIMIT 3`;
    for (const d of due) {
      if (running.has(d.guild_id)) continue;
      try { await createBackup(d.guild_id, null, "auto"); } catch (e) { log?.error(e, "Automatische Sicherung fehlgeschlagen"); }
    }
  } catch (e) { log?.error(e, "Sicherungs-Zeitgeber"); } finally { ticking = false; }
}
export async function startScheduler(log?: { error: (...a: any[]) => void }) {
  await sql`UPDATE backup_runs SET status = 'failed', error = 'Server wurde währenddessen neu gestartet', finished_at = now() WHERE status = 'running'`.catch(() => {});
  if (timer) return;
  const every = Number(process.env.BACKUP_TICK_MS ?? 60_000);
  timer = setInterval(() => { void schedulerTick(log); }, every); timer.unref();
  setTimeout(() => { void schedulerTick(log); }, Math.min(15_000, every)).unref();
}
export function stopScheduler() { if (timer) clearInterval(timer); timer = null; }
