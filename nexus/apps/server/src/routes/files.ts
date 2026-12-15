import type { FastifyInstance } from "fastify";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { sql } from "../lib/db.js";
import { id, token } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { config } from "../lib/config.js";
import { requireGuildPerm, requireChannelPerm, guildPerms, channelPerms, bad, forbid, notFound, HttpError } from "../lib/access.js";
import * as storage from "../lib/storage.js";
import { emitToGuild } from "../lib/realtime.js";
import { cleanFolder, indexFile, indexPendingFiles, trashRows } from "./workspaceFiles.js";
import { likeEsc, snippet } from "./workspaceText.js";

const normFolder = (f: string) => {
  const p = path.posix.normalize("/" + (f || "/")).replace(/\/+$/, "");
  return p === "" ? "/" : p;
};

/** Who may read a file: uploader; members of the guild (drive files); viewers of the channel (attachments); anyone logged in for /_assets. */
export async function canReadFile(uid: string, f: any): Promise<boolean> {
  if (f.uploader_id === uid || f.folder === "/_assets") return true;
  try {
    if (f.channel_id) { const { perms } = await channelPerms(uid, f.channel_id); return has(perms, P.VIEW_CHANNEL); }
    if (f.guild_id) { await guildPerms(uid, f.guild_id); return true; }
  } catch { return false; }
  return false;
}

export default async function fileRoutes(app: FastifyInstance) {
  app.addContentTypeParser("application/octet-stream", (_req, payload, done) => done(null, payload));

  /** Start (or resume) a resumable upload. Files up to MAX_UPLOAD_BYTES (default 50 GiB). */
  app.post("/api/uploads", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({
      name: z.string().min(1).max(255), size: z.number().int().min(0), mime: z.string().max(200).default("application/octet-stream"),
      guildId: z.string().nullable().optional(), channelId: z.string().nullable().optional(), folder: z.string().max(500).default("/"),
      asset: z.boolean().optional(),
    }).parse(req.body);
    if (b.size > config.maxUploadBytes) throw new HttpError(413, `Datei zu groß (max. ${(config.maxUploadBytes / 1024 ** 3).toFixed(0)} GB)`);
    const { free } = await storage.diskUsage();
    if (b.size > free - 1024 ** 3) throw new HttpError(507, "Nicht genug Speicherplatz auf dem Server");
    // Sicherheit: Der Server kommt immer aus dem Kanal bzw. wird geprüft – nie blind aus dem Request (sonst Dateien in fremde Laufwerke einschleusbar)
    let guildId: string | null = b.guildId ?? null;
    if (b.channelId) { const { channel } = await requireChannelPerm(uid, b.channelId, P.ATTACH_FILES); guildId = channel.guild_id; }
    else if (b.guildId) await requireGuildPerm(uid, b.guildId, P.ATTACH_FILES);
    const mime = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/i.test(b.mime.split(";")[0].trim()) ? b.mime.split(";")[0].trim().toLowerCase() : "application/octet-stream";
    const fid = id();
    const key = fid + "-" + token(8);
    const folder = b.asset ? "/_assets" : cleanFolder(b.folder);
    // versioning: same name in same folder → bump version
    const [prev] = guildId && !b.channelId
      ? await sql`SELECT max(version) AS v FROM files WHERE guild_id = ${guildId} AND folder = ${folder} AND name = ${b.name} AND complete`
      : [{ v: 0 }];
    await storage.createEmpty(key);
    await sql`INSERT INTO files (id, guild_id, channel_id, folder, name, size, mime, storage_key, uploader_id, version, complete)
      VALUES (${fid}, ${guildId}, ${null}, ${folder}, ${b.name}, ${b.size}, ${mime}, ${key}, ${uid}, ${Number(prev?.v ?? 0) + 1}, ${b.size === 0})`;
    return { id: fid, received: 0, chunkSize: config.chunkBytes };
  });

  app.get("/api/uploads/:fid", async (req) => {
    const uid = await requireUser(req);
    const [f] = await sql`SELECT id, received, size, complete FROM files WHERE id = ${(req.params as any).fid} AND uploader_id = ${uid}`;
    if (!f) throw notFound();
    return { id: f.id, received: Number(f.received), size: Number(f.size), complete: f.complete, chunkSize: config.chunkBytes };
  });

  /** Upload one chunk. Must start exactly at the current `received` offset (resume-safe). */
  app.put("/api/uploads/:fid", { bodyLimit: config.chunkBytes * 2 }, async (req) => {
    const uid = await requireUser(req);
    const { fid } = req.params as any;
    const offset = Number((req.query as any).offset ?? -1);
    const [f] = await sql`SELECT * FROM files WHERE id = ${fid} AND uploader_id = ${uid}`;
    if (!f) throw notFound();
    if (f.complete) return { received: Number(f.size), complete: true };
    const received = Number(f.received), size = Number(f.size);
    if (offset !== received) throw new HttpError(409, `Falscher Offset, erwartet ${received}`);
    const max = Math.min(config.chunkBytes * 2, size - received);
    let n: number;
    try {
      n = await storage.writeChunk(f.storage_key, offset, req.body as any, max);
    } catch (e: any) {
      await storage.truncate(f.storage_key, received).catch(() => {});
      throw new HttpError(e.message === "CHUNK_TOO_LARGE" ? 413 : 400, "Chunk fehlgeschlagen, bitte erneut senden");
    }
    const now = received + n;
    const complete = now >= size;
    await sql`UPDATE files SET received = ${now}, complete = ${complete} WHERE id = ${fid}`;
    if (complete) void indexFile({ ...(f as any), size }).catch(() => {});
    if (complete && f.guild_id) emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id, folder: f.folder });
    return { received: now, complete };
  });

  app.get("/api/guilds/:gid/files", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await guildPerms(uid, gid);
    const { folder, q } = z.object({ folder: z.string().default("/"), q: z.string().max(100).optional() }).parse(req.query);
    const f = normFolder(folder);
    let files: any[];
    if (q?.trim()) {
      await indexPendingFiles(gid, 60);
      const like = "%" + likeEsc(q.trim()) + "%";
      files = await sql`SELECT DISTINCT ON (f.folder, f.name) f.*, u.display_name AS uploader_name FROM files f JOIN users u ON u.id = f.uploader_id
        WHERE f.guild_id = ${gid} AND f.complete AND f.deleted_at IS NULL AND f.channel_id IS NULL AND f.folder <> '/_assets' AND (f.name ILIKE ${like} OR f.search_text ILIKE ${like})
        ORDER BY f.folder, f.name, f.version DESC LIMIT 200`;
      files = files.map((x) => ({ ...x, search_text: undefined, match: !x.name.toLowerCase().includes(q.trim().toLowerCase()) && x.search_text ? snippet(x.search_text, q.trim()) : undefined }));
    } else {
      // Versionszähler per Fensterfunktion statt korrelierter Unterabfrage (O(n) statt O(n²))
      files = await sql`SELECT DISTINCT ON (f.name) f.*, u.display_name AS uploader_name
          FROM (SELECT x.*, count(*) OVER (PARTITION BY x.name)::int AS versions FROM files x
                WHERE x.guild_id = ${gid} AND x.folder = ${f} AND x.complete AND x.deleted_at IS NULL AND x.channel_id IS NULL) f
          JOIN users u ON u.id = f.uploader_id ORDER BY f.name, f.version DESC`;
      files = files.map((x) => ({ ...x, search_text: undefined }));
    }
    const prefix = f === "/" ? "/" : f + "/";
    const sub = await sql`SELECT DISTINCT split_part(substr(folder, ${prefix.length + 1}), '/', 1) AS name FROM files
      WHERE guild_id = ${gid} AND deleted_at IS NULL AND folder LIKE ${likeEsc(prefix) + "%"} AND folder <> ${f} AND folder NOT LIKE '/\\_%' ESCAPE '\\'
      UNION SELECT split_part(substr(path, ${prefix.length + 1}), '/', 1) FROM file_folders WHERE guild_id = ${gid} AND path LIKE ${likeEsc(prefix) + "%"} AND path <> ${f}`;
    const [usage] = await sql`SELECT coalesce(sum(size), 0)::text AS bytes, count(*)::int AS count FROM files WHERE guild_id = ${gid} AND complete AND deleted_at IS NULL AND channel_id IS NULL AND folder <> '/_assets'`;
    const [trash] = await sql`SELECT count(*)::int AS count FROM files WHERE guild_id = ${gid} AND complete AND deleted_at IS NOT NULL`;
    const disk = await storage.diskUsage();
    return {
      folder: f, folders: [...new Set(sub.map((s) => s.name).filter(Boolean))], files: files.map((x) => ({ ...x, size: Number(x.size) })),
      usage: { bytes: Number(usage.bytes), count: usage.count, trashCount: trash.count, diskFree: disk.free, diskTotal: disk.total },
    };
  });

  app.get("/api/files/:fid/versions", async (req) => {
    const uid = await requireUser(req);
    const [f] = await sql`SELECT * FROM files WHERE id = ${(req.params as any).fid}`;
    if (!f || !(await canReadFile(uid, f))) throw notFound();
    return sql`SELECT f.id, f.version, f.size::text, f.created_at, u.display_name AS uploader_name FROM files f JOIN users u ON u.id = f.uploader_id
      WHERE guild_id = ${f.guild_id} AND folder = ${f.folder} AND name = ${f.name} AND complete AND deleted_at IS NULL ORDER BY version DESC`;
  });

  app.patch("/api/files/:fid", async (req) => {
    const uid = await requireUser(req);
    const [f] = await sql`SELECT * FROM files WHERE id = ${(req.params as any).fid}`;
    if (!f) throw notFound();
    const b = z.object({ name: z.string().min(1).max(255).optional(), folder: z.string().max(500).optional() }).parse(req.body);
    if (f.uploader_id !== uid) { if (!f.guild_id) throw forbid(); await requireGuildPerm(uid, f.guild_id, P.MANAGE_DATA); }
    if (f.deleted_at) throw bad("Die Datei liegt im Papierkorb");
    const target = b.folder ? cleanFolder(b.folder) : f.folder;
    await sql`UPDATE files SET name = ${b.name ?? f.name}, folder = ${target}
      WHERE guild_id IS NOT DISTINCT FROM ${f.guild_id} AND folder = ${f.folder} AND name = ${f.name} AND deleted_at IS NULL`;
    if (f.guild_id && target !== "/" && target !== f.folder) await sql`INSERT INTO file_folders (guild_id, path, created_by) VALUES (${f.guild_id}, ${target}, ${uid}) ON CONFLICT DO NOTHING`;
    if (f.guild_id) emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
    return { ok: true };
  });

  /** Löscht in den Papierkorb (30 Tage, wiederherstellbar). Chat-Anhänge und Dateien ohne Server werden endgültig entfernt. */
  app.delete("/api/files/:fid", async (req) => {
    const uid = await requireUser(req);
    const [f] = await sql`SELECT * FROM files WHERE id = ${(req.params as any).fid}`;
    if (!f) throw notFound();
    if (f.uploader_id !== uid) { if (!f.guild_id) throw forbid(); await requireGuildPerm(uid, f.guild_id, P.MANAGE_DATA); }
    const allVersions = (req.query as any).allVersions === "1";
    if (f.guild_id && !f.channel_id && f.folder !== "/_assets" && !f.deleted_at) {
      const rows = allVersions
        ? await sql`SELECT id, folder FROM files WHERE guild_id = ${f.guild_id} AND folder = ${f.folder} AND name = ${f.name} AND deleted_at IS NULL AND channel_id IS NULL`
        : [{ id: f.id, folder: f.folder }];
      await trashRows(rows as any, uid);
      emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
      return { ok: true, trashed: rows.length };
    }
    const all = allVersions
      ? await sql`DELETE FROM files WHERE guild_id IS NOT DISTINCT FROM ${f.guild_id} AND folder = ${f.folder} AND name = ${f.name} AND channel_id IS NOT DISTINCT FROM ${f.channel_id} RETURNING storage_key`
      : await sql`DELETE FROM files WHERE id = ${f.id} RETURNING storage_key`;
    for (const r of all) await storage.remove(r.storage_key);
    if (f.guild_id) emitToGuild(f.guild_id, "files:update", { guildId: f.guild_id });
    return { ok: true };
  });

  /** Download / stream with HTTP Range support (videos play instantly, downloads resume). */
  app.get("/api/files/:fid/:name?", async (req, reply) => {
    const { fid } = req.params as any;
    if (fid === "versions") return;
    const [f] = await sql`SELECT * FROM files WHERE id = ${fid}`;
    if (!f || !f.complete || f.deleted_at) throw notFound();
    if (f.folder !== "/_assets") {
      const uid = await requireUser(req);
      if (!(await canReadFile(uid, f))) throw notFound();
    }
    const p = storage.objectPath(f.storage_key);
    const stat = fs.statSync(p);
    const inline = (req.query as any).download !== "1";
    reply.header("Accept-Ranges", "bytes");
    reply.header("Content-Type", f.mime);
    reply.header("Content-Disposition", `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    reply.header("Cache-Control", f.folder === "/_assets" ? "public, max-age=31536000, immutable" : "private, max-age=3600");
    // Nur bekannte, passive Medientypen laufen ohne Sandbox; alles andere (HTML, SVG, XML, JS …) bekommt eine Sandbox-CSP – kein Skript im Ursprung der App
    reply.header("X-Content-Type-Options", "nosniff");
    if (!/^(image\/(png|jpeg|gif|webp|avif|bmp|x-icon)|audio\/|video\/|application\/pdf$|text\/plain$)/.test(f.mime)) reply.header("Content-Security-Policy", "sandbox");
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const start = range[1] ? Number(range[1]) : stat.size - Number(range[2]);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      if (start >= stat.size || start > end) { reply.code(416).header("Content-Range", `bytes */${stat.size}`); return ""; }
      reply.code(206).header("Content-Range", `bytes ${start}-${end}/${stat.size}`).header("Content-Length", end - start + 1);
      return reply.send(fs.createReadStream(p, { start, end }));
    }
    reply.header("Content-Length", stat.size);
    return reply.send(fs.createReadStream(p));
  });

  void bad;
}
