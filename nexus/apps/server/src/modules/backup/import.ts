/**
 * Server-Import: liest eine .nexus-Datei und legt daraus immer einen NEUEN Server an (nie Überschreiben).
 *  - alle IDs werden neu vergeben (Fremdschlüssel/Verweise in Texten und JSON werden mitgezogen),
 *  - Prüfsummen jedes Eintrags werden beim Lesen geprüft, Versionen/Größen/Limits vorab,
 *  - Trockenlauf = kompletter Import in einer Transaktion, die am Ende zurückgerollt wird,
 *  - Nutzer werden per Benutzername auf vorhandene Konten gemappt, sonst entstehen Platzhalter ohne Passwort.
 */
import fsp from "node:fs/promises";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { sql } from "../../lib/db.js";
import { id, token } from "../../lib/ids.js";
import { objectPath, diskUsage } from "../../lib/storage.js";
import { ZipReader, ZipFormatError } from "./zip.js";
import { loadSchema, planScope, insertOrder, importOverrides, TRIGGER_NOISE, quoteIdent, type Schema, type Plan, type TablePlan } from "./schema.js";
import { FORMAT, FORMAT_VERSION, MANIFEST_NAME, entriesChecksum, type Manifest } from "./export.js";

export interface ImportLimits { maxArchiveBytes: number; maxUncompressedBytes: number; maxRows: number }
export const importLimits = (): ImportLimits => ({
  maxArchiveBytes: Number(process.env.IMPORT_MAX_BYTES ?? 10 * 1024 ** 3),
  maxUncompressedBytes: Number(process.env.IMPORT_MAX_UNCOMPRESSED ?? 40 * 1024 ** 3),
  maxRows: Number(process.env.IMPORT_MAX_ROWS ?? 20_000_000),
});

export class ImportError extends Error {}

export interface Analysis {
  ok: boolean; errors: string[]; warnings: string[];
  manifest: Pick<Manifest, "formatVersion" | "createdAt" | "app" | "guild" | "files" | "reconnect" | "notices" | "checksum">;
  archiveBytes: number; uncompressedBytes: number;
  tables: { name: string; rows: number; known: boolean }[];
  users: { total: number; matched: { sourceUsername: string; displayName: string }[]; placeholders: { username: string; displayName: string }[] };
  limits: ImportLimits;
}

const ID_RE = /(?<![0-9a-z])[0-9a-z]{18}(?![0-9a-z])/g;
export function remapString(s: string, map: Map<string, string>): string {
  const d = map.get(s); if (d !== undefined) return d;
  return s.length < 18 ? s : s.replace(ID_RE, (m) => map.get(m) ?? m);
}
export function remapValue(v: any, map: Map<string, string>): any {
  if (typeof v === "string") return remapString(v, map);
  if (Array.isArray(v)) return v.map((x) => remapValue(x, map));
  if (v && typeof v === "object") { const o: any = {}; for (const k of Object.keys(v)) o[map.get(k) ?? k] = remapValue(v[k], map); return o; }
  return v;
}

export async function readManifest(zip: ZipReader): Promise<Manifest> {
  if (!zip.entries.has(MANIFEST_NAME)) throw new ImportError("Das ist keine Nexus-Sicherung (manifest.json fehlt).");
  let m: Manifest;
  try { m = JSON.parse((await zip.readAll(MANIFEST_NAME, 256 * 1024 * 1024)).toString("utf8")); } catch (e: any) { throw new ImportError(`Manifest ist unlesbar: ${e.message}`); }
  if (m?.format !== FORMAT) throw new ImportError("Das ist keine Nexus-Server-Sicherung (falsches Format).");
  if (typeof m.formatVersion !== "number" || m.formatVersion > FORMAT_VERSION) throw new ImportError(`Format-Version ${m.formatVersion} wird von diesem Server nicht unterstützt (unterstützt bis ${FORMAT_VERSION}). Bitte Nexus aktualisieren.`);
  if (!Array.isArray(m.entries) || !Array.isArray(m.tables) || !m.guild?.name) throw new ImportError("Manifest ist unvollständig.");
  return m;
}

/** Vorprüfung ohne Schreiben: Format, Version, Prüfsumme, Limits, Tabellen, Nutzer-Zuordnung. */
export async function analyzeArchive(file: string, limits = importLimits()): Promise<Analysis> {
  const errors: string[] = [], warnings: string[] = [];
  const st = await fsp.stat(file);
  if (st.size > limits.maxArchiveBytes) throw new ImportError(`Datei ist zu groß (${fmtBytes(st.size)}, Limit ${fmtBytes(limits.maxArchiveBytes)}).`);
  let zip: ZipReader;
  try { zip = await ZipReader.open(file); } catch (e: any) { throw new ImportError(e instanceof ZipFormatError ? e.message : `Datei ist keine gültige Sicherung: ${e.message}`); }
  try {
    const m = await readManifest(zip);
    const schema = await loadSchema(); const plan = planScope(schema);
    // Version: Die Sicherung darf nicht neuer sein als dieser Server
    const have = new Set((await sql`SELECT name FROM _migrations`).map((r: any) => r.name as string));
    const newer = (m.schema?.migrations ?? []).filter((n) => !have.has(n));
    if (newer.length) errors.push(`Die Sicherung stammt von einer neueren Nexus-Version (unbekannte Datenbank-Migrationen: ${newer.slice(0, 3).join(", ")}${newer.length > 3 ? " …" : ""}). Bitte diesen Server zuerst aktualisieren.`);
    // Prüfsumme + Einträge
    if (entriesChecksum(m.entries) !== m.checksum) errors.push("Die Prüfsumme der Sicherung stimmt nicht – die Datei wurde verändert oder ist beschädigt.");
    let uncompressed = 0; const listed = new Set<string>();
    for (const e of m.entries) {
      listed.add(e.name); uncompressed += e.size;
      const z = zip.entries.get(e.name);
      if (!z) { errors.push(`Eintrag fehlt in der Datei: ${e.name}`); break; }
      if (z.usize !== e.size) { errors.push(`Größe von ${e.name} stimmt nicht mit dem Manifest überein.`); break; }
    }
    for (const n of zip.entries.keys()) if (n !== MANIFEST_NAME && !listed.has(n)) { errors.push(`Unerwarteter Eintrag in der Datei: ${n}`); break; }
    if (uncompressed > limits.maxUncompressedBytes) errors.push(`Entpackt zu groß (${fmtBytes(uncompressed)}, Limit ${fmtBytes(limits.maxUncompressedBytes)}).`);
    const rows = m.tables.reduce((a, t) => a + (t.rows || 0), 0);
    if (rows > limits.maxRows) errors.push(`Zu viele Datensätze (${rows}, Limit ${limits.maxRows}).`);
    const tables = m.tables.map((t) => ({ name: t.name, rows: t.rows, known: t.name === "users" || plan.tables.has(t.name) }));
    for (const t of tables) if (!t.known && t.rows > 0) warnings.push(`Tabelle „${t.name}“ gibt es auf diesem Server nicht – ${t.rows} Datensätze werden übersprungen.`);
    const free = await diskUsage().catch(() => null);
    if (free && m.files.bytes + 1024 ** 3 > free.free) errors.push(`Nicht genug Speicherplatz für die Dateien (${fmtBytes(m.files.bytes)} nötig, ${fmtBytes(free.free)} frei).`);
    if (m.files.missing?.length) warnings.push(`${m.files.missing.length} Datei(en) fehlten schon beim Export und sind nicht enthalten.`);
    // Nutzer
    const users = await userPlan(zip, m).catch(() => ({ total: 0, matched: [], placeholders: [], all: [] as any[] }));
    if (users.placeholders.length) warnings.push(`${users.placeholders.length} Mitglied(er) haben auf diesem Server kein Konto mit gleichem Benutzernamen und werden als Platzhalter (ohne Login) angelegt. Tipp: Konten vorher registrieren, dann importieren.`);
    return {
      ok: errors.length === 0, errors, warnings, archiveBytes: st.size, uncompressedBytes: uncompressed, limits,
      manifest: { formatVersion: m.formatVersion, createdAt: m.createdAt, app: m.app, guild: m.guild, files: m.files, reconnect: m.reconnect ?? [], notices: m.notices ?? [], checksum: m.checksum },
      tables, users: { total: users.total, matched: users.matched, placeholders: users.placeholders },
    };
  } finally { await zip.close(); }
}

export const fmtBytes = (n: number) => n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`;

// ---------------------------------------------------------------- Nutzer-Zuordnung
interface SrcUser { id: string; username: string; display_name: string; avatar_url: string | null; banner_url: string | null; accent_color: string | null; bio: string | null; is_bot: boolean; pronouns: string | null; created_at: string }
async function readUsers(zip: ZipReader, m: Manifest): Promise<SrcUser[]> {
  const t = m.tables.find((x) => x.name === "users"); if (!t) return [];
  const out: SrcUser[] = [];
  for await (const l of zip.lines(t.entry)) out.push(JSON.parse(l));
  return out;
}
async function userPlan(zip: ZipReader, m: Manifest) {
  const all = await readUsers(zip, m);
  const names = all.map((u) => u.username);
  const found = names.length ? await sql`SELECT id, username FROM users WHERE username IN ${sql(names)} AND password_hash IS NOT NULL` : [];
  const byName = new Map(found.map((r: any) => [r.username as string, r.id as string]));
  const matched = all.filter((u) => byName.has(u.username)).map((u) => ({ sourceUsername: u.username, displayName: u.display_name }));
  const placeholders = all.filter((u) => !byName.has(u.username)).map((u) => ({ username: u.username, displayName: u.display_name }));
  return { total: all.length, matched, placeholders, all, byName };
}

// ---------------------------------------------------------------- Lauf
export interface ImportProgress { phase: "verify" | "ids" | "insert" | "files" | "finish"; name?: string; done: number; total?: number }
export interface ImportOptions { importerId: string; name?: string; dryRun: boolean; onProgress?: (p: ImportProgress) => void; signal?: AbortSignal; limits?: ImportLimits }
export interface ImportResult {
  dryRun: boolean; guildId: string | null; name: string;
  counts: Record<string, number>; files: { count: number; bytes: number }; users: { matched: number; placeholders: number };
  warnings: string[]; durationMs: number; verified: { entries: number; bytes: number };
}
class DryRunDone extends Error {}

async function* verified(zip: ZipReader, name: string, expect: { size: number; sha256: string }, tick?: (n: number) => void): AsyncGenerator<Buffer> {
  const sha = crypto.createHash("sha256"); let n = 0;
  for await (const c of zip.read(name)) { sha.update(c); n += c.length; tick?.(c.length); yield c; }
  if (n !== expect.size || sha.digest("hex") !== expect.sha256) throw new ImportError(`Prüfsumme von ${name} stimmt nicht – die Datei ist beschädigt.`);
}
async function* splitLines(chunks: AsyncIterable<Buffer>, maxLine = 16 * 1024 * 1024): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const c of chunks) {
    const buf: Buffer = rest.length ? Buffer.concat([rest, c]) : c; let from = 0, i: number;
    while ((i = buf.indexOf(0x0a, from)) >= 0) { if (i > from) yield buf.toString("utf8", from, i); from = i + 1; }
    rest = from < buf.length ? Buffer.from(buf.subarray(from)) : Buffer.alloc(0);
    if (rest.length > maxLine) throw new ImportError("Zeile ist zu lang");
  }
  if (rest.length) yield rest.toString("utf8");
}

function parseLine(line: string, table: string): any {
  try { return JSON.parse(line); } catch { throw new ImportError(`Datensatz in ${table} ist beschädigt (Prüfsumme/Format) – die Datei wurde verändert oder unvollständig übertragen.`); }
}

let importLock: Promise<unknown> = Promise.resolve();
/** Es läuft immer nur ein Import gleichzeitig (schont Datenbank und Platte). */
export function withImportLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = importLock.then(fn, fn); importLock = run.catch(() => {}); return run;
}

const RANDOM_FILL: Record<string, () => unknown> = { text: () => token(24), varchar: () => token(24), bool: () => false, int4: () => 0, int8: () => 0, int2: () => 0, numeric: () => 0, timestamptz: () => new Date().toISOString(), jsonb: () => ({}), _text: () => [] };

export async function runImport(file: string, opts: ImportOptions): Promise<ImportResult> {
  const t0 = Date.now(); const limits = opts.limits ?? importLimits();
  const warnings: string[] = [];
  const check = () => { if (opts.signal?.aborted) throw new ImportError("Abgebrochen"); };
  const zip = await ZipReader.open(file);
  const written: string[] = [];
  try {
    const m = await readManifest(zip);
    const an = await analyzeArchive(file, limits);
    if (!an.ok) throw new ImportError(an.errors[0] ?? "Sicherung ist nicht importierbar");
    const schema: Schema = await loadSchema(); const plan: Plan = planScope(schema);
    const entryOf = new Map(m.entries.map((e) => [e.name, e]));
    const tableList = m.tables.filter((t) => t.name !== "users" && plan.tables.has(t.name));
    const { order, deferred, problems } = insertOrder(schema, tableList.map((t) => t.name));
    if (problems.length) throw new ImportError(problems[0]);
    const srcTable = new Map(tableList.map((t) => [t.name, t]));
    const idMap = new Map<string, string>();
    let verifiedBytes = 0, verifiedEntries = 0; const tick = (n: number) => { verifiedBytes += n; };

    // ---- Nutzer zuordnen
    const up = await userPlan(zip, m);
    const usedNames = new Set<string>();
    const placeholderRows: any[] = [];
    for (const u of up.all) {
      const hit = up.byName!.get(u.username);
      if (hit) { idMap.set(u.id, hit); continue; }
      const nid = id(); idMap.set(u.id, nid);
      let uname = `${u.username}~${token(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
      while (usedNames.has(uname)) uname = `${u.username}~${token(3).toLowerCase().replace(/[^a-z0-9]/g, "x")}`;
      usedNames.add(uname);
      const avatar = u.avatar_url && /^\/api\/files\//.test(u.avatar_url) ? null : u.avatar_url; // interne Datei-URLs gehören dem Quell-Server
      placeholderRows.push({ id: nid, username: uname, display_name: u.display_name, avatar_url: avatar, accent_color: u.accent_color ?? "#5865f2", bio: u.bio ?? "", is_bot: !!u.is_bot, pronouns: u.pronouns, created_at: u.created_at });
    }

    // ---- Pass 1: Prüfsummen + neue IDs
    const newGid = id(); idMap.set(m.guild.id, newGid);
    const rowsSeen: Record<string, number> = {};
    let ti = 0;
    for (const t of tableList) {
      check(); opts.onProgress?.({ phase: "ids", name: t.name, done: ti++, total: tableList.length });
      const tp = plan.tables.get(t.name)!; const e = entryOf.get(t.entry);
      if (!e) throw new ImportError(`Eintrag fehlt im Manifest: ${t.entry}`);
      const pkCol = tp.info.pk.length === 1 ? tp.info.pk[0] : null;
      const pkInfo = pkCol ? tp.info.cols.find((c) => c.name === pkCol) : null;
      const fkCols = new Set(tp.info.fks.flatMap((f) => f.cols));
      const genId = !!pkCol && pkInfo?.udt === "text" && !pkInfo.serial && !fkCols.has(pkCol);
      let n = 0;
      for await (const line of splitLines(verified(zip, t.entry, e, tick))) {
        n++; if (!genId) continue;
        const row = parseLine(line, t.name); const old = row[pkCol!];
        if (typeof old === "string" && !idMap.has(old)) idMap.set(old, id());
      }
      rowsSeen[t.name] = n;
      if (n !== t.rows) throw new ImportError(`Anzahl der Datensätze in ${t.name} stimmt nicht (${n} statt ${t.rows}).`);
      verifiedEntries++;
    }
    { const ue = m.tables.find((t) => t.name === "users"); if (ue) { const e = entryOf.get(ue.entry); if (e) { for await (const _ of verified(zip, ue.entry, e, tick)) { /* nur prüfen */ } verifiedEntries++; } } }

    // ---- Pass 2: Einfügen in einer Transaktion
    const counts: Record<string, number> = {};
    const blobs = new Map<string, { newId: string; newKey: string; size: number }>(); // alte Datei-ID → Ziel
    const deferredUpdates = new Map<string, { table: string; col: string; udt: string; pk: string[]; items: { pk: any[]; v: any }[] }>();
    let fileCount = 0, fileBytes = 0;
    let newGuildId = null as string | null;
    try {
      await sql.begin(async (tx) => {
        if (placeholderRows.length) {
          await tx.unsafe(`INSERT INTO users (id, username, display_name, avatar_url, accent_color, bio, is_bot, pronouns, created_at)
            SELECT id, username, display_name, avatar_url, accent_color, bio, is_bot, pronouns, created_at FROM jsonb_populate_recordset(NULL::users, $1::text::jsonb)`, [JSON.stringify(placeholderRows)]);
        }
        let done = 0;
        for (const name of order) {
          check(); opts.onProgress?.({ phase: "insert", name, done: done++, total: order.length });
          const src = srcTable.get(name)!; const tp = plan.tables.get(name)!; const e = entryOf.get(src.entry)!;
          const defer = deferred.get(name) ?? new Set<string>();
          const targetCols = new Map(tp.info.cols.map((c) => [c.name, c]));
          const overrides = Object.entries(importOverrides(tp.info)).filter(([c]) => targetCols.has(c));
          let cols: string[] | null = null; let fill: { name: string; udt: string }[] = [];
          const batch: any[] = []; let batchBytes = 0; let inserted = 0;
          const flush = async () => {
            if (!batch.length) return;
            const list = cols!.map(quoteIdent).join(", ");
            try {
              await tx.unsafe(`INSERT INTO ${quoteIdent(name)} (${list}) SELECT ${list} FROM jsonb_populate_recordset(NULL::${quoteIdent(name)}, $1::text::jsonb)`, [JSON.stringify(batch)]);
            } catch (er: any) { throw new ImportError(`Import von „${name}“ fehlgeschlagen: ${er.message}`); }
            inserted += batch.length; batch.length = 0; batchBytes = 0;
          };
          for await (const line of splitLines(verified(zip, src.entry, e))) {
            check();
            const raw = parseLine(line, name);
            if (!cols) {
              cols = Object.keys(raw).filter((c) => targetCols.has(c) && !targetCols.get(c)!.generated && !targetCols.get(c)!.serial);
              for (const c of tp.info.cols) if (c.notNull && !c.hasDefault && !c.serial && !c.generated && !cols.includes(c.name) && !raw.hasOwnProperty(c.name)) {
                if (!RANDOM_FILL[c.udt]) throw new ImportError(`Pflichtspalte ${name}.${c.name} fehlt in der Sicherung.`);
                fill.push({ name: c.name, udt: c.udt }); cols.push(c.name);
              }
            }
            const row: any = {};
            for (const c of cols) row[c] = raw[c] === undefined ? undefined : remapValue(raw[c], idMap);
            for (const f of fill) if (row[f.name] === undefined) row[f.name] = RANDOM_FILL[f.udt]();
            // Nutzer-Fremdschlüssel ohne Zuordnung (sollte nicht vorkommen) → NULL bzw. Importeur
            for (const fk of tp.info.fks) {
              if (fk.refTable === "users" && fk.cols.length === 1) {
                const c = fk.cols[0]; const orig = raw[c];
                if (orig != null && !idMap.has(orig) && orig !== "claude") {
                  if (targetCols.get(c)?.notNull) { row[c] = opts.importerId; warnings.push(`${name}.${c}: unbekannter Nutzer, auf dich gesetzt`); } else row[c] = null;
                }
              }
              if (fk.refTable !== "users" && fk.refTable !== "guilds" && !srcTable.has(fk.refTable) && fk.cols.length === 1) {
                const c = fk.cols[0]; if (row[c] != null && !targetCols.get(c)?.notNull) row[c] = null;
              }
            }
            if (name === "guilds") { row.owner_id = opts.importerId; if (opts.name) row.name = opts.name; newGuildId = row.id; }
            if (name === "files") {
              const nk = `${row.id}-${token(8)}`; blobs.set(raw.id, { newId: row.id, newKey: nk, size: Number(raw.size) });
              row.storage_key = nk; row.received = row.size; row.complete = true;
            }
            for (const [c, v] of overrides) row[c] = v;
            for (const c of defer) if (row[c] != null) {
              const key = `${name}.${c}`; let d = deferredUpdates.get(key);
              if (!d) deferredUpdates.set(key, d = { table: name, col: c, udt: targetCols.get(c)!.udt, pk: tp.info.pk, items: [] });
              d.items.push({ pk: tp.info.pk.map((p) => row[p]), v: row[c] }); row[c] = null;
            }
            batch.push(row); batchBytes += line.length + 64;
            if (batch.length >= 500 || batchBytes > 4_000_000) await flush();
          }
          await flush();
          counts[name] = inserted;
        }
        if (!newGuildId) throw new ImportError("Die Sicherung enthält keinen Server-Datensatz.");
        // aufgeschobene Verweise (Selbstbezüge/Zyklen) nachtragen
        for (const d of deferredUpdates.values()) {
          if (d.pk.length === 1) {
            for (let i = 0; i < d.items.length; i += 1000) {
              const part = d.items.slice(i, i + 1000).map((x) => ({ k: x.pk[0], v: x.v }));
              await tx.unsafe(`UPDATE ${quoteIdent(d.table)} x SET ${quoteIdent(d.col)} = d.v::${quoteIdent(d.udt)} FROM jsonb_to_recordset($1::text::jsonb) AS d(k text, v text) WHERE x.${quoteIdent(d.pk[0])} = d.k`, [JSON.stringify(part)]);
            }
          } else for (const it of d.items) {
            await tx.unsafe(`UPDATE ${quoteIdent(d.table)} SET ${quoteIdent(d.col)} = $1 WHERE ${d.pk.map((p, i) => `${quoteIdent(p)} = $${i + 2}`).join(" AND ")}`, [it.v, ...it.pk]);
          }
        }
        // Importeur ist Besitzer und Mitglied
        await tx.unsafe(`INSERT INTO members (guild_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [newGuildId, opts.importerId]);
        await tx.unsafe(`INSERT INTO members (guild_id, user_id) VALUES ($1, 'claude') ON CONFLICT DO NOTHING`, [newGuildId]);
        // Von Datenbank-Triggern erzeugte Ereigniszeilen (Zeitstempel = Transaktionsbeginn) wieder entfernen
        for (const n of TRIGGER_NOISE) if (schema.has(n.table)) await tx.unsafe(`DELETE FROM ${quoteIdent(n.table)} WHERE guild_id = $1 AND ${quoteIdent(n.col)} = now()`, [newGuildId]);
        // Dateien (Objekte) kopieren bzw. im Trockenlauf nur prüfen
        let fi = 0;
        for (const [oldId, b] of blobs) {
          check(); if (fi++ % 20 === 0) opts.onProgress?.({ phase: "files", done: fi, total: blobs.size });
          const en = entryOf.get(`files/${oldId}`);
          if (!en) throw new ImportError(`Datei fehlt in der Sicherung: ${oldId}`);
          if (opts.dryRun) { for await (const _ of verified(zip, en.name, en, tick)) { /* nur prüfen */ } }
          else {
            const dest = objectPath(b.newKey); await fsp.mkdir(path.dirname(dest), { recursive: true });
            const tmp = dest + ".part"; const ws = fs.createWriteStream(tmp, { mode: 0o600 }); written.push(dest, tmp);
            try {
              for await (const c of verified(zip, en.name, en, tick)) if (!ws.write(c)) await new Promise<void>((r) => ws.once("drain", r));
              await new Promise<void>((res, rej) => { ws.once("error", rej); ws.end(() => res()); });
              await fsp.rename(tmp, dest);
            } catch (er) { ws.destroy(); throw er; }
          }
          fileCount++; fileBytes += en.size; verifiedEntries++;
        }
        counts.files_blobs = fileCount;
        await tx.unsafe(`INSERT INTO audit_log (guild_id, actor_id, action, target, data) VALUES ($1, $2, 'backup.import', $1, $3::text::jsonb)`,
          [newGuildId, opts.importerId, JSON.stringify({ source: m.guild.name, sourceCreatedAt: m.createdAt, format: m.formatVersion, appVersion: m.app?.version, tables: Object.keys(counts).length, files: fileCount })]);
        opts.onProgress?.({ phase: "finish", done: 1 });
        if (opts.dryRun) throw new DryRunDone();
      });
    } catch (e) {
      if (!(e instanceof DryRunDone)) { for (const p of written) await fsp.rm(p, { force: true }).catch(() => {}); throw e; }
    }
    if (opts.dryRun) for (const p of written) await fsp.rm(p, { force: true }).catch(() => {});
    return {
      dryRun: opts.dryRun, guildId: opts.dryRun ? null : newGuildId, name: opts.name ?? m.guild.name, counts, files: { count: fileCount, bytes: fileBytes },
      users: { matched: up.matched.length, placeholders: up.placeholders.length }, warnings: [...new Set(warnings)], durationMs: Date.now() - t0,
      verified: { entries: verifiedEntries, bytes: verifiedBytes },
    };
  } catch (e) {
    if (e instanceof ZipFormatError) throw new ImportError(`Die Sicherung ist beschädigt: ${e.message}`);
    throw e;
  } finally { await zip.close(); }
}
