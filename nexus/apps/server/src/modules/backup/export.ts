/** Server-Export: alle Tabellen der Gilde + Dateien als .nexus (ZIP) – gestreamt, in einer konsistenten Momentaufnahme. */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { sql } from "../../lib/db.js";
import { objectPath } from "../../lib/storage.js";
import { ZipWriter, sinkFromWritable, type ZipSink, type EntryResult } from "./zip.js";
import { loadSchema, planScope, exportSelect, usersSelect, RECONNECT_TABLES, SECRET_KEY, type Plan } from "./schema.js";

export const FORMAT = "nexus-guild-export";
export const FORMAT_VERSION = 1;
export const MANIFEST_NAME = "manifest.json";

export interface ManifestEntry { name: string; size: number; sha256: string }
export interface Manifest {
  format: string; formatVersion: number; createdAt: string;
  app: { name: string; version: string };
  schema: { migrations: string[] };
  guild: { id: string; name: string; description: string | null; iconUrl: string | null; ownerUsername: string | null };
  tables: { name: string; entry: string; rows: number }[];
  files: { count: number; bytes: number; missing: string[] };
  members: { id: string; username: string; displayName: string; isBot: boolean }[];
  entries: ManifestEntry[];
  checksum: string;
  reconnect: { table: string; label: string; count: number }[];
  redactedColumns: Record<string, string[]>;
  notices: string[];
}

export const entriesChecksum = (entries: ManifestEntry[]) =>
  crypto.createHash("sha256").update([...entries].sort((a, b) => a.name.localeCompare(b.name)).map((e) => `${e.name}\0${e.size}\0${e.sha256}`).join("\n")).digest("hex");

let appVersion = "0.0.0";
try { appVersion = JSON.parse(fs.readFileSync(new URL("../../../package.json", import.meta.url), "utf8")).version ?? appVersion; } catch { /* ignorieren */ }
export const APP_VERSION = appVersion;

const COMPRESSED_EXT = /\.(jpe?g|png|gif|webp|avif|heic|mp3|m4a|aac|ogg|opus|flac|mp4|m4v|mov|mkv|webm|avi|zip|gz|tgz|bz2|xz|7z|rar|docx|xlsx|pptx|odt|pdf|woff2?)$/i;

export interface ExportProgress { phase: "files" | "tables" | "finish"; name?: string; done: number; total?: number }
export interface ExportOptions { signal?: AbortSignal; onProgress?: (p: ExportProgress) => void }

/** Entfernt geheim aussehende Schlüssel aus JSON-Werten (nur für kleine Konfigurationstabellen). */
export function scrubJson(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(scrubJson);
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) { if (SECRET_KEY.test(k)) continue; o[k] = scrubJson(x); }
    return o;
  }
  return v;
}
const MAYBE_SECRET_LINE = new RegExp(`"[^"]*(${SECRET_KEY.source})[^"]*"\\s*:`, "i");
export function scrubLine(line: string): string {
  if (!MAYBE_SECRET_LINE.test(line)) return line;
  return JSON.stringify(scrubJson(JSON.parse(line)));
}

function checkAbort(signal?: AbortSignal) { if (signal?.aborted) throw new Error("Abgebrochen"); }

/** Schreibt den kompletten Export der Gilde in die Senke. */
export async function exportGuild(sink: ZipSink, gid: string, opts: ExportOptions = {}): Promise<{ manifest: Manifest; bytes: number }> {
  const schema = await loadSchema();
  const plan: Plan = planScope(schema);
  const zip = new ZipWriter(sink);
  const entries: ManifestEntry[] = [];
  const add = (r: EntryResult) => entries.push({ name: r.name, size: r.size, sha256: r.sha256 });

  const result = await sql.begin("ISOLATION LEVEL REPEATABLE READ READ ONLY", async (tx) => {
    const [g] = await tx.unsafe(`SELECT g.id, g.name, g.description, g.icon_url, u.username AS owner_username FROM guilds g LEFT JOIN users u ON u.id = g.owner_id WHERE g.id = $1`, [gid]);
    if (!g) throw new Error("Server nicht gefunden");
    const migrations = (await tx.unsafe(`SELECT name FROM _migrations ORDER BY name`)).map((r: any) => r.name as string);

    // 1) Dateien (zuerst, damit fehlende Objekte aus der Dateitabelle herausgefiltert werden können)
    const missing: string[] = []; let fileCount = 0, fileBytes = 0;
    const filesPlan = plan.tables.get("files");
    if (filesPlan) {
      const cur = tx.unsafe(`SELECT t.id, t.storage_key FROM files t WHERE ${filesPlan.scope} AND t.complete ORDER BY t.id`, [gid]).cursor(200);
      for await (const batch of cur) {
        for (const f of batch as any[]) {
          checkAbort(opts.signal);
          const p = objectPath(f.storage_key);
          let st: fs.Stats | null = null; try { st = await fsp.stat(p); } catch { /* fehlt */ }
          if (!st?.isFile()) { missing.push(f.id); continue; }
          try {
            const r = await zip.addStream(`files/${f.id}`, fs.createReadStream(p, { highWaterMark: 256 * 1024 }), { level: COMPRESSED_EXT.test(f.storage_key) ? 0 : 1, mtime: st.mtime });
            add(r); fileCount++; fileBytes += r.size;
          } catch (e: any) { if (e?.code === "ENOENT") { missing.push(f.id); continue; } throw e; }
          if (fileCount % 20 === 0) opts.onProgress?.({ phase: "files", done: fileCount });
        }
      }
      opts.onProgress?.({ phase: "files", done: fileCount });
    }

    // 2) Tabellen
    const tables: Manifest["tables"] = []; const redactedColumns: Record<string, string[]> = {}; const reconnect: Manifest["reconnect"] = [];
    const names = [...plan.tables.keys()]; let ti = 0;
    for (const name of names) {
      const tp = plan.tables.get(name)!;
      checkAbort(opts.signal); opts.onProgress?.({ phase: "tables", name, done: ti++, total: names.length + 1 });
      const useMissing = name === "files" && missing.length > 0;
      const q = exportSelect(tp, useMissing ? "NOT (t.id = ANY($2::text[]))" : "");
      let rows = 0;
      const gen = async function* () {
        const cur = tx.unsafe(q, useMissing ? [gid, missing] : [gid]).cursor(500);
        for await (const batch of cur) {
          checkAbort(opts.signal);
          for (const r of batch as any[]) { rows++; yield (tp.raw ? r.j : scrubLine(r.j)) + "\n"; }
        }
      };
      const r = await zip.addStream(`tables/${name}.ndjson`, gen());
      add(r); tables.push({ name, entry: r.name, rows });
      if (tp.redacted.length) redactedColumns[name] = tp.redacted;
    }
    // 3) Nutzer (nur Profilfelder, nie Passwort-Hashes/TOTP/Tokens)
    const userRows = await tx.unsafe(usersSelect(plan), [gid]);
    {
      const r = await zip.addStream("tables/users.ndjson", (function* () { for (const u of userRows as any[]) yield JSON.stringify(u) + "\n"; })());
      add(r); tables.push({ name: "users", entry: r.name, rows: userRows.length });
    }
    // Hinweis „neu verbinden“: Zahl der ausgeschlossenen Zugangsdaten-Datensätze
    for (const [table, label] of Object.entries(RECONNECT_TABLES)) {
      if (!schema.has(table)) continue;
      const t = schema.get(table)!; let where = "";
      if (t.cols.some((c) => c.name === "guild_id")) where = "WHERE guild_id = $1";
      else if (table === "file_shares") where = "WHERE guild_id = $1";
      else if (table === "db_api_keys") where = "WHERE table_id IN (SELECT id FROM db_tables WHERE guild_id = $1)";
      else continue;
      const [c] = await tx.unsafe(`SELECT count(*)::int AS n FROM ${table} ${where}`, [gid]);
      if (c.n > 0) reconnect.push({ table, label, count: c.n });
    }
    const members = (userRows as any[]).filter((u) => true).slice(0, 5000).map((u) => ({ id: u.id, username: u.username, displayName: u.display_name, isBot: !!u.is_bot }));
    return { g, migrations, tables, redactedColumns, reconnect, members, missing, fileCount, fileBytes };
  });

  opts.onProgress?.({ phase: "finish", done: 1 });
  const notices = [
    "Enthält keine Passwörter, Sitzungen, Tokens, 2FA-Geheimnisse oder Zugangsdaten von Konnektoren/Integrationen – diese müssen nach dem Import neu verbunden werden.",
    "Automationen, geplante Claude-Aufgaben, Webhooks und automatisches Veröffentlichen sind nach dem Import ausgeschaltet.",
  ];
  const manifest: Manifest = {
    format: FORMAT, formatVersion: FORMAT_VERSION, createdAt: new Date().toISOString(),
    app: { name: "Nexus", version: APP_VERSION },
    schema: { migrations: result.migrations },
    guild: { id: result.g.id, name: result.g.name, description: result.g.description ?? null, iconUrl: result.g.icon_url ?? null, ownerUsername: result.g.owner_username ?? null },
    tables: result.tables, files: { count: result.fileCount, bytes: result.fileBytes, missing: result.missing },
    members: result.members, entries, checksum: entriesChecksum(entries), reconnect: result.reconnect, redactedColumns: result.redactedColumns, notices,
  };
  await zip.addBuffer(MANIFEST_NAME, JSON.stringify(manifest, null, 1));
  const bytes = await zip.finish();
  return { manifest, bytes };
}

/** Export in eine Datei (erst .part, dann umbenennen) samt SHA-256 der Gesamtdatei und Prüfsummen-Datei. */
export async function exportToFile(gid: string, file: string, opts: ExportOptions = {}): Promise<{ manifest: Manifest; bytes: number; sha256: string }> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const part = file + ".part";
  const out = fs.createWriteStream(part, { flags: "w", mode: 0o600 });
  const hash = crypto.createHash("sha256");
  const sink = sinkFromWritable(out, undefined);
  const hashing: ZipSink = { write: async (c) => { hash.update(c); await sink.write(c); }, end: () => sink.end() };
  try {
    const r = await exportGuild(hashing, gid, opts);
    const sha256 = hash.digest("hex");
    await fsp.rename(part, file);
    await fsp.writeFile(file + ".sha256", `${sha256}  ${path.basename(file)}\n`).catch(() => {});
    return { manifest: r.manifest, bytes: r.bytes, sha256 };
  } catch (e) {
    out.destroy(); await fsp.rm(part, { force: true }).catch(() => {});
    throw e;
  }
}
