/** Workspace Plus – Dateien: Freigabelinks (Passwort, Ablauf, Download-Limit), Papierkorb, Ordner-Aktionen, Speicher-Übersicht, Textindex. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { sql } from "../lib/db.js";
import { id, token } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { bad, forbid, notFound, requireGuildPerm, guildPerms } from "../lib/access.js";
import { emitToGuild } from "../lib/realtime.js";
import * as storage from "../lib/storage.js";
import { esc, pageShell, sendHtml } from "./workspacePublic.js";
import { canReadFile } from "./files.js";
import { likeEsc } from "./workspaceText.js";
export { likeEsc };

export const TRASH = "/_trash";
export const TRASH_DAYS = 30;
const RESERVED = /^\/_(assets|trash)(\/|$)/;

export const normPath = (f: string) => { const p = path.posix.normalize("/" + (f || "/")).replace(/\/+$/, ""); return p === "" ? "/" : p; };
export const isReserved = (p: string) => RESERVED.test(p);

/** Prüft einen vom Nutzer gewünschten Ordnerpfad. Gibt den normalisierten Pfad zurück oder wirft. */
export function cleanFolder(raw: string): string {
  if (/[\u0000-\u001f]/.test(raw)) throw bad("Ungültiger Ordnername");
  const p = normPath(raw);
  const parts = p.split("/").filter(Boolean);
  if (parts.length > 12) throw bad("Ordner zu tief verschachtelt");
  if (parts.some((s) => s.length > 120)) throw bad("Ordnername zu lang");
  if (isReserved(p)) throw bad("Dieser Ordnername ist reserviert");
  return p;
}

// ------------------------------------------------------------------ Passwörter (scrypt)
export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  return `s1:${salt.toString("base64url")}:${crypto.scryptSync(pw, salt, 32).toString("base64url")}`;
}
export function verifyPassword(pw: string, stored: string): boolean {
  const [v, s, h] = stored.split(":");
  if (v !== "s1" || !s || !h) return false;
  const a = crypto.scryptSync(pw, Buffer.from(s, "base64url"), 32), b = Buffer.from(h, "base64url");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ------------------------------------------------------------------ Freigabe-Status
export type ShareProblem = null | "expired" | "limit" | "gone" | "locked";
export function shareProblem(s: any, fileOk: boolean, now = new Date()): ShareProblem {
  if (!fileOk) return "gone";
  if (s.expires_at && new Date(s.expires_at) <= now) return "expired";
  if (s.max_downloads != null && s.downloads >= s.max_downloads) return "limit";
  if (s.locked_until && new Date(s.locked_until) > now) return "locked";
  return null;
}
const PROBLEM_TEXT: Record<Exclude<ShareProblem, null>, [string, string]> = {
  expired: ["Link abgelaufen", "Dieser Freigabelink ist nicht mehr gültig."],
  limit: ["Download-Limit erreicht", "Diese Datei wurde bereits so oft heruntergeladen, wie der Absender erlaubt hat."],
  gone: ["Datei nicht mehr verfügbar", "Die Datei wurde entfernt oder der Link wurde deaktiviert."],
  locked: ["Vorübergehend gesperrt", "Zu viele falsche Passwörter. Bitte versuch es in einigen Minuten erneut."],
};

const fmtSize = (n: number) => (n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(1) + " GB" : n >= 1024 ** 2 ? (n / 1024 ** 2).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B");

// ------------------------------------------------------------------ Volltextindex für Textdateien
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|ya?ml|xml|html?|css|scss|js|mjs|cjs|ts|tsx|jsx|py|rb|go|rs|java|kt|c|h|cpp|cs|php|sh|sql|log|ini|toml|conf|tex|rtf|svg|env)$/i;
export const isTextual = (name: string, mime: string) => mime.startsWith("text/") || /json|xml|javascript|yaml|csv|markdown|x-sh/.test(mime) || TEXT_EXT.test(name);
const INDEX_BYTES = 256 * 1024;

export async function indexFile(f: { id: string; name: string; mime: string; size: any; storage_key: string }) {
  let text: string | null = null;
  try {
    if (isTextual(f.name, f.mime) && Number(f.size) <= 20 * 1024 * 1024) {
      const raw = await storage.readText(f.storage_key, INDEX_BYTES);
      if (!raw.slice(0, 4000).includes("\u0000")) text = raw.replace(/\u0000/g, "");
    }
  } catch { /* nicht lesbar */ }
  await sql`UPDATE files SET search_text = ${text}, indexed = true WHERE id = ${f.id}`;
}
export async function indexPendingFiles(gid: string, limit = 100) {
  const rows = await sql`SELECT id, name, mime, size, storage_key FROM files WHERE guild_id = ${gid} AND complete AND NOT indexed AND deleted_at IS NULL LIMIT ${limit}`;
  for (const r of rows) await indexFile(r as any);
}

// ------------------------------------------------------------------ Kategorien für die Speicher-Übersicht
export function storageKind(name: string, mime: string): "images" | "video" | "audio" | "documents" | "archives" | "other" {
  if (mime.startsWith("image/")) return "images";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (/\.(zip|tar|gz|tgz|rar|7z|bz2)$/i.test(name) || /zip|tar|gzip|compressed/.test(mime)) return "archives";
  if (mime === "application/pdf" || mime.startsWith("text/") || isTextual(name, mime) || /\.(docx?|xlsx?|pptx?|odt|ods|odp|pdf|pages|numbers|key)$/i.test(name) || /officedocument|msword|ms-excel|powerpoint/.test(mime)) return "documents";
  return "other";
}
const KIND_LABEL = { images: "Bilder", video: "Videos", audio: "Audio", documents: "Dokumente", archives: "Archive", other: "Sonstiges" } as const;

export async function purgeTrash(gid?: string, olderThanDays = TRASH_DAYS): Promise<number> {
  const rows = await sql`DELETE FROM files WHERE deleted_at IS NOT NULL AND deleted_at < now() - ${olderThanDays + " days"}::interval ${gid ? sql`AND guild_id = ${gid}` : sql``} RETURNING storage_key`;
  for (const r of rows) await storage.remove(r.storage_key).catch(() => {});
  return rows.length;
}

export async function trashRows(rows: { id: string; folder: string }[], uid: string) {
  if (!rows.length) return 0;
  await sql`UPDATE files SET trashed_from = folder, folder = ${TRASH}, deleted_at = now(), deleted_by = ${uid} WHERE id IN ${sql(rows.map((r) => r.id))}`;
  return rows.length;
}

async function loadFile(fid: string) { const [f] = await sql`SELECT * FROM files WHERE id = ${fid}`; if (!f) throw notFound("Datei nicht gefunden"); return f; }
async function requireFileManage(uid: string, f: any) {
  if (f.uploader_id === uid) return;
  if (!f.guild_id) throw forbid();
  await requireGuildPerm(uid, f.guild_id, P.MANAGE_DATA);
}

const shareOut = (s: any, f?: any) => ({
    id: s.id, token: s.token, path: `/api/public/share/${s.token}`, hasPassword: !!s.password_hash, expiresAt: s.expires_at, maxDownloads: s.max_downloads, downloads: s.downloads,
    note: s.note, createdAt: s.created_at, problem: shareProblem(s, true), ...(f ? { file: { id: f.id, name: f.name, folder: f.folder } } : {}),
  });

export async function createShare(uid: string, fid: string, input: unknown) {
    const f = await loadFile(fid);
    if (!f.guild_id || f.channel_id || f.folder === "/_assets" || f.deleted_at || !f.complete) throw bad("Diese Datei kann nicht freigegeben werden");
    if (!(await canReadFile(uid, f))) throw notFound();
    await requireFileManage(uid, f);
    const b = z.object({
      password: z.string().min(4, "Das Passwort braucht mindestens 4 Zeichen").max(100).optional(),
      expiresAt: z.string().datetime({ offset: true }).optional(), maxDownloads: z.number().int().min(1).max(1_000_000).optional(), note: z.string().max(200).default(""),
    }).parse(input);
    if (b.expiresAt && new Date(b.expiresAt) <= new Date()) throw bad("Das Ablaufdatum liegt in der Vergangenheit");
    const [n] = await sql`SELECT count(*)::int AS n FROM file_shares WHERE file_id = ${f.id}`;
    if (n.n >= 20) throw bad("Maximal 20 Freigabelinks pro Datei");
    const sid = id(), tok = token(24);
    await sql`INSERT INTO file_shares (id, file_id, guild_id, token, password_hash, expires_at, max_downloads, note, created_by)
      VALUES (${sid}, ${f.id}, ${f.guild_id}, ${tok}, ${b.password ? hashPassword(b.password) : null}, ${b.expiresAt ?? null}, ${b.maxDownloads ?? null}, ${b.note}, ${uid})`;
    return shareOut({ id: sid, token: tok, password_hash: b.password, expires_at: b.expiresAt ?? null, max_downloads: b.maxDownloads ?? null, downloads: 0, note: b.note, created_at: new Date() });
}

export async function restoreFile(uid: string, fid: string) {
    const f = await loadFile(fid);
    await requireFileManage(uid, f);
    if (!f.deleted_at || !f.guild_id) throw bad("Die Datei liegt nicht im Papierkorb");
    const group = await sql`SELECT id, version FROM files WHERE guild_id = ${f.guild_id} AND deleted_at IS NOT NULL AND trashed_from = ${f.trashed_from} AND name = ${f.name} ORDER BY version`;
    const [live] = await sql`SELECT coalesce(max(version), 0)::int AS v FROM files WHERE guild_id = ${f.guild_id} AND folder = ${f.trashed_from} AND name = ${f.name} AND deleted_at IS NULL`;
    await sql`UPDATE files SET folder = trashed_from, trashed_from = NULL, deleted_at = NULL, deleted_by = NULL, version = version + ${live.v} WHERE id IN ${sql(group.map((g) => g.id))}`;
    if (f.trashed_from && f.trashed_from !== "/") await sql`INSERT INTO file_folders (guild_id, path, created_by) VALUES (${f.guild_id}, ${f.trashed_from}, ${uid}) ON CONFLICT DO NOTHING`;
    emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
    return { ok: true, folder: f.trashed_from };
}

export async function storageOverview(uid: string, gid: string) {
    await guildPerms(uid, gid);
    const rows = await sql`SELECT id, name, mime, size::text, folder, version, deleted_at, trashed_from,
        (version < max(version) OVER (PARTITION BY coalesce(trashed_from, folder), name)) AS old
      FROM files WHERE guild_id = ${gid} AND complete AND channel_id IS NULL AND folder <> '/_assets'`;
    const cats: Record<string, { bytes: number; count: number }> = {};
    let total = 0, count = 0, trashB = 0, trashN = 0, oldB = 0, oldN = 0;
    const biggest: any[] = [];
    for (const r of rows) {
      const size = Number(r.size);
      if (r.deleted_at) { trashB += size; trashN++; continue; }
      total += size; count++;
      if (r.old) { oldB += size; oldN++; }
      const k = storageKind(r.name, r.mime);
      (cats[k] ??= { bytes: 0, count: 0 }).bytes += size; cats[k].count++;
      biggest.push({ id: r.id, name: r.name, folder: r.folder, size });
    }
    biggest.sort((a, b) => b.size - a.size);
    const disk = await storage.diskUsage();
    return {
      totalBytes: total, count, trash: { bytes: trashB, count: trashN }, oldVersions: { bytes: oldB, count: oldN },
      categories: (Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => ({ kind: k, label: KIND_LABEL[k], bytes: cats[k]?.bytes ?? 0, count: cats[k]?.count ?? 0 })),
      biggest: biggest.slice(0, 8), disk,
    };
}

export async function listTrash(uid: string, gid: string) {
    await guildPerms(uid, gid);
    await purgeTrash(gid).catch(() => {});
    const rows = await sql`SELECT DISTINCT ON (f.trashed_from, f.name) f.id, f.name, f.trashed_from AS folder, f.size::text, f.mime, f.deleted_at, f.uploader_id, u.display_name AS deleted_by_name,
        (SELECT count(*)::int FROM files x WHERE x.guild_id = f.guild_id AND x.deleted_at IS NOT NULL AND x.trashed_from = f.trashed_from AND x.name = f.name) AS versions,
        (SELECT coalesce(sum(size), 0)::text FROM files x WHERE x.guild_id = f.guild_id AND x.deleted_at IS NOT NULL AND x.trashed_from = f.trashed_from AND x.name = f.name) AS total_size
      FROM files f LEFT JOIN users u ON u.id = f.deleted_by WHERE f.guild_id = ${gid} AND f.deleted_at IS NOT NULL AND f.complete ORDER BY f.trashed_from, f.name, f.version DESC`;
    return { days: TRASH_DAYS, items: rows.map((r) => ({ ...r, size: Number(r.size), total_size: Number(r.total_size) })).sort((a: any, b: any) => +new Date(b.deleted_at) - +new Date(a.deleted_at)) };
}

export async function createFolder(uid: string, gid: string, input: unknown) {
    await requireGuildPerm(uid, gid, P.ATTACH_FILES);
    const b = z.object({ path: z.string().min(1).max(500) }).parse(input);
    const p = cleanFolder(b.path);
    if (p === "/") throw bad("Ungültiger Ordnername");
    const [n] = await sql`SELECT count(*)::int AS n FROM file_folders WHERE guild_id = ${gid}`;
    if (n.n >= 5000) throw bad("Zu viele Ordner");
    await sql`INSERT INTO file_folders (guild_id, path, created_by) VALUES (${gid}, ${p}, ${uid}) ON CONFLICT DO NOTHING`;
    emitToGuild(gid, "files:update", { guildId: gid });
    return { path: p };
}

export default async function workspaceFiles(app: FastifyInstance) {
  const timer = setInterval(() => { void purgeTrash().catch(() => {}); }, 3600_000);
  timer.unref();
  app.addHook("onClose", async () => clearInterval(timer));

  // ---------------------------------------------------------- Freigabelinks
  app.get("/api/files/:fid/shares", async (req) => {
    const uid = await requireUser(req); const f = await loadFile((req.params as any).fid);
    if (!(await canReadFile(uid, f))) throw notFound();
    await requireFileManage(uid, f);
    return (await sql`SELECT * FROM file_shares WHERE file_id = ${f.id} ORDER BY created_at DESC`).map((s) => shareOut(s));
  });
  app.post("/api/files/:fid/shares", async (req) => createShare(await requireUser(req), (req.params as any).fid, req.body));
  app.get("/api/guilds/:gid/shares", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_DATA);
    const rows = await sql`SELECT s.*, f.name AS f_name, f.folder AS f_folder, f.id AS f_id FROM file_shares s JOIN files f ON f.id = s.file_id WHERE s.guild_id = ${gid} ORDER BY s.created_at DESC LIMIT 200`;
    return rows.map((s) => shareOut(s, { id: s.f_id, name: s.f_name, folder: s.f_folder }));
  });
  app.delete("/api/shares/:sid", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT s.*, f.uploader_id FROM file_shares s JOIN files f ON f.id = s.file_id WHERE s.id = ${(req.params as any).sid}`;
    if (!s) throw notFound();
    if (s.created_by !== uid && s.uploader_id !== uid) await requireGuildPerm(uid, s.guild_id, P.MANAGE_DATA);
    await sql`DELETE FROM file_shares WHERE id = ${s.id}`;
    return { ok: true };
  });

  // ---------------------------------------------------------- Öffentliche Freigabe (ohne Login)
  const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
  const loadShare = async (tok: string) => {
    if (!TOKEN_RE.test(tok)) return null;
    const [s] = await sql`SELECT s.*, f.name AS f_name, f.size AS f_size, f.mime AS f_mime, f.storage_key AS f_key, f.folder AS f_folder, f.deleted_at AS f_deleted, f.complete AS f_complete
      FROM file_shares s JOIN files f ON f.id = s.file_id WHERE s.token = ${tok}`;
    return s ?? null;
  };
  const gone = (reply: any, code: Exclude<ShareProblem, null>) => sendHtml(reply, code === "locked" ? 429 : code === "gone" ? 404 : 410, pageShell(PROBLEM_TEXT[code][0], `<h1>${esc(PROBLEM_TEXT[code][0])}</h1><p class="lead">${esc(PROBLEM_TEXT[code][1])}</p>`));
  const fileOk = (s: any) => !!s.f_complete && !s.f_deleted && s.f_folder !== TRASH && s.f_folder !== "/_assets";
  const ext = (n: string) => (n.includes(".") ? n.split(".").pop()!.slice(0, 4).toUpperCase() : "DATEI");
  const landing = (s: any, error?: string) => pageShell(s.f_name, `<h1>Dir wurde eine Datei freigegeben</h1><p class="lead"></p>
    ${error ? `<div class="err" role="alert">${esc(error)}</div>` : ""}
    <div class="file"><div class="ico">${esc(ext(s.f_name))}</div><div><b>${esc(s.f_name)}</b><span class="meta">${esc(fmtSize(Number(s.f_size)))}${s.expires_at ? ` · gültig bis ${esc(new Date(s.expires_at).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }))}` : ""}${s.max_downloads != null ? ` · noch ${Math.max(0, s.max_downloads - s.downloads)} Download${s.max_downloads - s.downloads === 1 ? "" : "s"}` : ""}</span></div></div>
    <form method="post" action="/api/public/share/${esc(s.token)}/download" autocomplete="off">
      ${s.password_hash ? `<label for="pw">Passwort</label><input type="password" id="pw" name="password" required autofocus autocomplete="off">` : ""}
      <button type="submit">Herunterladen</button></form><div class="foot">Bereitgestellt mit Nexus</div>`);

  app.get("/api/public/share/:token", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req, reply) => {
    const s = await loadShare((req.params as any).token);
    if (!s) return gone(reply, "gone");
    const p = shareProblem(s, fileOk(s));
    if (p) return gone(reply, p);
    return sendHtml(reply, 200, landing(s));
  });

  const doDownload = async (req: any, reply: any, password: string | undefined) => {
    const s = await loadShare(req.params.token);
    if (!s) return gone(reply, "gone");
    const p = shareProblem(s, fileOk(s));
    if (p) return gone(reply, p);
    if (s.password_hash) {
      if (!password || !verifyPassword(password, s.password_hash)) {
        await sql`UPDATE file_shares SET fails = fails + 1, locked_until = CASE WHEN fails + 1 >= 10 THEN now() + interval '15 minutes' ELSE locked_until END WHERE id = ${s.id}`;
        return sendHtml(reply, 403, landing(s, password ? "Das Passwort stimmt nicht." : "Bitte gib das Passwort ein."));
      }
    }
    // Zähler atomar erhöhen – gleichzeitige Anfragen können das Limit nicht überschreiten
    const [ok] = await sql`UPDATE file_shares SET downloads = downloads + 1, fails = 0, locked_until = NULL WHERE id = ${s.id}
      AND (max_downloads IS NULL OR downloads < max_downloads) AND (expires_at IS NULL OR expires_at > now()) RETURNING downloads`;
    if (!ok) return gone(reply, shareProblem({ ...s, downloads: s.max_downloads ?? 0 }, true) ?? "limit");
    const p2 = storage.objectPath(s.f_key);
    let stat: fs.Stats;
    try { stat = await fsp.stat(p2); } catch { return gone(reply, "gone"); }
    reply.header("Content-Type", "application/octet-stream")
      .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(s.f_name)}`)
      .header("Content-Length", stat.size).header("X-Content-Type-Options", "nosniff").header("Cache-Control", "no-store").header("Referrer-Policy", "no-referrer")
      .header("Content-Security-Policy", "sandbox");
    return reply.send(fs.createReadStream(p2));
  };
  app.post("/api/public/share/:token/download", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } }, bodyLimit: 16 * 1024 }, async (req, reply) =>
    doDownload(req, reply, ((req.body as any)?.password?.[0] as string | undefined)));
  app.get("/api/public/share/:token/download", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const s = await loadShare((req.params as any).token);
    if (s?.password_hash) return reply.redirect(`/api/public/share/${s.token}`);
    return doDownload(req, reply, undefined);
  });

  // ---------------------------------------------------------- Papierkorb
  app.get("/api/guilds/:gid/trash", async (req) => listTrash(await requireUser(req), (req.params as any).gid));
  app.post("/api/files/:fid/restore", async (req) => restoreFile(await requireUser(req), (req.params as any).fid));
  app.delete("/api/files/:fid/permanent", async (req) => {
    const uid = await requireUser(req); const f = await loadFile((req.params as any).fid);
    await requireFileManage(uid, f); // erst Rechte, dann Zustand – sonst verrät die Antwort fremden Personen den Zustand der Datei
    if (!f.deleted_at || !f.guild_id) throw bad("Nur Dateien im Papierkorb können endgültig gelöscht werden");
    const rows = await sql`DELETE FROM files WHERE guild_id = ${f.guild_id} AND deleted_at IS NOT NULL AND trashed_from = ${f.trashed_from} AND name = ${f.name} RETURNING storage_key`;
    for (const r of rows) await storage.remove(r.storage_key).catch(() => {});
    emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
    return { deleted: rows.length };
  });
  app.post("/api/guilds/:gid/trash/empty", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_DATA);
    const n = await purgeTrash(gid, -1);
    emitToGuild(gid, "files:update", { guildId: gid });
    return { deleted: n };
  });

  // ---------------------------------------------------------- Ordner
  app.post("/api/guilds/:gid/folders", async (req) => createFolder(await requireUser(req), (req.params as any).gid, req.body));
  app.patch("/api/guilds/:gid/folders", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_DATA);
    const b = z.object({ path: z.string().min(1).max(500), to: z.string().min(1).max(500) }).parse(req.body);
    const from = cleanFolder(b.path), to = cleanFolder(b.to);
    if (from === "/" || to === "/") throw bad("Der oberste Ordner kann nicht verschoben werden");
    if (to === from) return { ok: true, path: to };
    if (to.startsWith(from + "/")) throw bad("Ein Ordner kann nicht in sich selbst verschoben werden");
    const like = likeEsc(from) + "/%";
    await sql.begin(async (tx) => {
      await tx`UPDATE files SET folder = ${to} || substr(folder, ${from.length + 1}) WHERE guild_id = ${gid} AND deleted_at IS NULL AND (folder = ${from} OR folder LIKE ${like})`;
      await tx`DELETE FROM file_folders WHERE guild_id = ${gid} AND (path = ${from} OR path LIKE ${like}) AND (${to} || substr(path, ${from.length + 1})) IN (SELECT path FROM file_folders WHERE guild_id = ${gid})`;
      await tx`UPDATE file_folders SET path = ${to} || substr(path, ${from.length + 1}) WHERE guild_id = ${gid} AND (path = ${from} OR path LIKE ${like})`;
      await tx`INSERT INTO file_folders (guild_id, path, created_by) VALUES (${gid}, ${to}, ${uid}) ON CONFLICT DO NOTHING`;
    });
    emitToGuild(gid, "files:update", { guildId: gid });
    return { ok: true, path: to };
  });
  app.delete("/api/guilds/:gid/folders", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_DATA);
    const p = cleanFolder(z.object({ path: z.string().min(1).max(500) }).parse(req.query).path);
    if (p === "/") throw bad("Der oberste Ordner kann nicht gelöscht werden");
    const like = likeEsc(p) + "/%";
    const rows = await sql`SELECT id, folder FROM files WHERE guild_id = ${gid} AND deleted_at IS NULL AND channel_id IS NULL AND (folder = ${p} OR folder LIKE ${like})`;
    await trashRows(rows as any, uid);
    await sql`DELETE FROM file_folders WHERE guild_id = ${gid} AND (path = ${p} OR path LIKE ${like})`;
    emitToGuild(gid, "files:update", { guildId: gid });
    return { trashed: rows.length };
  });

  // ---------------------------------------------------------- Mehrfachaktionen
  app.post("/api/guilds/:gid/files/bulk", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    const perms = await guildPerms(uid, gid);
    const b = z.object({ ids: z.array(z.string().max(40)).min(1).max(500), action: z.enum(["move", "trash"]), folder: z.string().max(500).optional() }).parse(req.body);
    const rows = await sql`SELECT id, name, folder, uploader_id FROM files WHERE guild_id = ${gid} AND id IN ${sql(b.ids)} AND deleted_at IS NULL AND channel_id IS NULL AND folder <> '/_assets'`;
    const canAll = has(perms, P.MANAGE_DATA);
    const mine = rows.filter((r) => canAll || r.uploader_id === uid);
    if (!mine.length) throw forbid();
    if (b.action === "trash") {
      // alle Versionen der gewählten Dateien in den Papierkorb
      const all: any[] = [];
      for (const m of mine) all.push(...(await sql`SELECT id, folder FROM files WHERE guild_id = ${gid} AND folder = ${m.folder} AND name = ${m.name} AND deleted_at IS NULL AND channel_id IS NULL`));
      await trashRows(all as any, uid);
    } else {
      const to = cleanFolder(b.folder ?? "/");
      for (const m of mine) await sql`UPDATE files SET folder = ${to} WHERE guild_id = ${gid} AND folder = ${m.folder} AND name = ${m.name} AND deleted_at IS NULL AND channel_id IS NULL`;
      if (to !== "/") await sql`INSERT INTO file_folders (guild_id, path, created_by) VALUES (${gid}, ${to}, ${uid}) ON CONFLICT DO NOTHING`;
    }
    emitToGuild(gid, "files:update", { guildId: gid });
    return { ok: true, count: mine.length, skipped: rows.length - mine.length };
  });

  // ---------------------------------------------------------- Speicher-Übersicht
  app.get("/api/guilds/:gid/files/storage", async (req) => storageOverview(await requireUser(req), (req.params as any).gid));
}
