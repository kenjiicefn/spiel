/** Workspace Plus – Wiki: Versionen mit Wiederherstellen, Kommentare, Vorlagen, Rückverweise, Volltextsuche (Wiki, Dateien, Tabellen). */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P } from "../lib/perms.js";
import { bad, notFound, forbid, requireChannelPerm, requireGuildPerm, guildPerms, channelPerms, visibleChannelIds } from "../lib/access.js";
import { emitToChannel } from "../lib/realtime.js";
import * as data from "../lib/dataService.js";
import { has } from "../lib/perms.js";
import { indexPendingFiles } from "./workspaceFiles.js";
import { likeEsc, extractWikiLinks, snippet } from "./workspaceText.js";
export { likeEsc, extractWikiLinks, snippet };

const MAX_VERSIONS = 100;
const COALESCE_MS = 5 * 60_000;

const docOf = async (did: string) => { const [d] = await sql`SELECT * FROM docs WHERE id = ${did}`; if (!d) throw notFound("Seite nicht gefunden"); return d; };

export async function restoreDocVersion(uid: string, did: string, vidRaw: string) {
    const d = await docOf(did);
    await requireChannelPerm(uid, d.channel_id, P.MANAGE_DATA);
    const vid = Number(vidRaw);
    const [v] = await sql`SELECT * FROM doc_versions WHERE doc_id = ${d.id} AND id = ${Number.isInteger(vid) ? vid : -1}`;
    if (!v) throw notFound("Version nicht gefunden");
    // aktuellen Stand sichern, damit die Wiederherstellung selbst rückgängig zu machen ist
    await sql`INSERT INTO doc_versions (doc_id, title, content, label, by_user) VALUES (${d.id}, ${d.title}, ${d.content}, 'Vor Wiederherstellung', ${uid})`;
    await data.updateDoc(uid, d.id, { title: v.title, content: v.content });
    return { ok: true };
}

export async function addDocComment(uid: string, did: string, input: unknown) {
    const d = await docOf(did);
    await requireChannelPerm(uid, d.channel_id, P.SEND_MESSAGES);
    const b = z.object({ body: z.string().trim().min(1).max(4000), quote: z.string().max(300).default("") }).parse(input);
    const [n] = await sql`SELECT count(*)::int AS n FROM doc_comments WHERE doc_id = ${d.id}`;
    if (n.n >= 500) throw bad("Zu viele Kommentare auf dieser Seite");
    const cid = id();
    await sql`INSERT INTO doc_comments (id, doc_id, user_id, body, quote) VALUES (${cid}, ${d.id}, ${uid}, ${b.body}, ${b.quote})`;
    emitToChannel(d.channel_id, "docs:update", { channelId: d.channel_id, docId: d.id, comments: true });
    return { id: cid };
}

export default async function workspaceDocs(app: FastifyInstance) {
  // ---------------------------------------------------------- Versionen (automatisch bei jeder Änderung, Autosave-Serien werden gebündelt)
  data.docHooks.push((e) => {
    void (async () => {
      const { doc, actor, prev } = e;
      const [last] = await sql`SELECT id, by_user, at, label FROM doc_versions WHERE doc_id = ${doc.id} ORDER BY id DESC LIMIT 1`;
      if (!last && prev && e.kind === "update") await sql`INSERT INTO doc_versions (doc_id, title, content, label, by_user, at) VALUES (${doc.id}, ${prev.title}, ${prev.content}, 'Ursprüngliche Fassung', ${prev.updated_by ?? null}, ${prev.updated_at ?? new Date()})`;
      const again = last && last.by_user === actor && !last.label && Date.now() - +new Date(last.at) < COALESCE_MS && e.kind === "update";
      if (again) await sql`UPDATE doc_versions SET title = ${doc.title}, content = ${doc.content}, at = now() WHERE id = ${last.id}`;
      else await sql`INSERT INTO doc_versions (doc_id, title, content, by_user) VALUES (${doc.id}, ${doc.title}, ${doc.content}, ${actor})`;
      await sql`DELETE FROM doc_versions WHERE doc_id = ${doc.id} AND id NOT IN (SELECT id FROM doc_versions WHERE doc_id = ${doc.id} ORDER BY id DESC LIMIT ${MAX_VERSIONS})`;
    })().catch(() => {});
  });


  app.get("/api/docs/:did/versions", async (req) => {
    const uid = await requireUser(req); const d = await docOf((req.params as any).did);
    await requireChannelPerm(uid, d.channel_id, P.VIEW_CHANNEL);
    return sql`SELECT v.id::text, v.title, v.label, v.at, length(v.content) AS size, u.display_name AS by_name FROM doc_versions v LEFT JOIN users u ON u.id = v.by_user
      WHERE v.doc_id = ${d.id} ORDER BY v.id DESC`;
  });
  app.get("/api/docs/:did/versions/:vid", async (req) => {
    const uid = await requireUser(req); const d = await docOf((req.params as any).did);
    await requireChannelPerm(uid, d.channel_id, P.VIEW_CHANNEL);
    const vid = Number((req.params as any).vid);
    if (!Number.isInteger(vid)) throw notFound();
    const [v] = await sql`SELECT v.id::text, v.title, v.content, v.label, v.at, u.display_name AS by_name FROM doc_versions v LEFT JOIN users u ON u.id = v.by_user WHERE v.doc_id = ${d.id} AND v.id = ${vid}`;
    if (!v) throw notFound("Version nicht gefunden");
    return v;
  });
  app.post("/api/docs/:did/versions/:vid/restore", async (req) => restoreDocVersion(await requireUser(req), (req.params as any).did, (req.params as any).vid));

  // ---------------------------------------------------------- Kommentare
  app.get("/api/docs/:did/comments", async (req) => {
    const uid = await requireUser(req); const d = await docOf((req.params as any).did);
    await requireChannelPerm(uid, d.channel_id, P.VIEW_CHANNEL);
    return sql`SELECT c.id, c.body, c.quote, c.resolved, c.created_at, c.user_id, u.display_name, u.is_bot FROM doc_comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.doc_id = ${d.id} ORDER BY c.created_at`;
  });
  app.post("/api/docs/:did/comments", async (req) => addDocComment(await requireUser(req), (req.params as any).did, req.body));
  app.patch("/api/doc-comments/:cid", async (req) => {
    const uid = await requireUser(req);
    const [c] = await sql`SELECT c.*, d.channel_id FROM doc_comments c JOIN docs d ON d.id = c.doc_id WHERE c.id = ${(req.params as any).cid}`;
    if (!c) throw notFound();
    await requireChannelPerm(uid, c.channel_id, P.VIEW_CHANNEL);
    const b = z.object({ resolved: z.boolean().optional(), body: z.string().trim().min(1).max(4000).optional() }).parse(req.body);
    if (b.body !== undefined && c.user_id !== uid) throw forbid("Nur eigene Kommentare bearbeiten");
    await sql`UPDATE doc_comments SET resolved = ${b.resolved ?? c.resolved}, body = ${b.body ?? c.body} WHERE id = ${c.id}`;
    emitToChannel(c.channel_id, "docs:update", { channelId: c.channel_id, docId: c.doc_id, comments: true });
    return { ok: true };
  });
  app.delete("/api/doc-comments/:cid", async (req) => {
    const uid = await requireUser(req);
    const [c] = await sql`SELECT c.*, d.channel_id FROM doc_comments c JOIN docs d ON d.id = c.doc_id WHERE c.id = ${(req.params as any).cid}`;
    if (!c) throw notFound();
    const { perms } = await channelPerms(uid, c.channel_id);
    if (c.user_id !== uid && !has(perms, P.MANAGE_DATA)) throw forbid();
    await sql`DELETE FROM doc_comments WHERE id = ${c.id}`;
    emitToChannel(c.channel_id, "docs:update", { channelId: c.channel_id, docId: c.doc_id, comments: true });
    return { ok: true };
  });

  // ---------------------------------------------------------- Vorlagen
  app.get("/api/guilds/:gid/doc-templates", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await guildPerms(uid, gid);
    return sql`SELECT id, name, description, content, created_at FROM doc_templates WHERE guild_id = ${gid} ORDER BY name`;
  });
  app.post("/api/guilds/:gid/doc-templates", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_DATA);
    const b = z.object({ name: z.string().trim().min(1).max(80), description: z.string().max(200).default(""), content: z.string().max(100_000) }).parse(req.body);
    const [n] = await sql`SELECT count(*)::int AS n FROM doc_templates WHERE guild_id = ${gid}`;
    if (n.n >= 50) throw bad("Maximal 50 Vorlagen");
    const tid = id();
    await sql`INSERT INTO doc_templates (id, guild_id, name, description, content, created_by) VALUES (${tid}, ${gid}, ${b.name}, ${b.description}, ${b.content}, ${uid})`;
    return { id: tid };
  });
  app.delete("/api/doc-templates/:tid", async (req) => {
    const uid = await requireUser(req);
    const [t] = await sql`SELECT * FROM doc_templates WHERE id = ${(req.params as any).tid}`; if (!t) throw notFound();
    await requireGuildPerm(uid, t.guild_id, P.MANAGE_DATA);
    await sql`DELETE FROM doc_templates WHERE id = ${t.id}`;
    return { ok: true };
  });

  // ---------------------------------------------------------- Rückverweise + Seitensuche
  app.get("/api/docs/:did/backlinks", async (req) => {
    const uid = await requireUser(req); const d = await docOf((req.params as any).did);
    await requireChannelPerm(uid, d.channel_id, P.VIEW_CHANNEL);
    return backlinksOf(d);
  });
  app.get("/api/channels/:cid/docs/links", async (req) => {
    // Titel-Verzeichnis für [[Wikilinks]] (id + Titel aller Seiten des Kanals)
    const uid = await requireUser(req); const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    return sql`SELECT id, title FROM docs WHERE channel_id = ${cid} ORDER BY title`;
  });
  app.get("/api/channels/:cid/docs/search", async (req) => {
    const uid = await requireUser(req); const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    const { q } = z.object({ q: z.string().trim().min(1).max(100) }).parse(req.query);
    const rows = await sql`SELECT id, title, content FROM docs WHERE channel_id = ${cid} AND (title ILIKE ${"%" + likeEsc(q) + "%"} OR content ILIKE ${"%" + likeEsc(q) + "%"}) ORDER BY (title ILIKE ${"%" + likeEsc(q) + "%"}) DESC, updated_at DESC LIMIT 30`;
    return rows.map((r) => ({ id: r.id, title: r.title, snippet: snippet(r.content, q) }));
  });

  // ---------------------------------------------------------- Suche über Wiki, Dateien und Tabellen
  app.get("/api/guilds/:gid/search", async (req) => searchWorkspace(await requireUser(req), (req.params as any).gid, z.object({ q: z.string().trim().min(2).max(100) }).parse(req.query).q));
}

export async function backlinksOf(d: any) {
  const last = d.title.split("/").pop()!.trim();
  const cands = new Set([d.title.trim(), last].filter(Boolean));
  const rows = await sql`SELECT id, title, content FROM docs WHERE channel_id = ${d.channel_id} AND id <> ${d.id} AND content LIKE '%[[%' ORDER BY title`;
  const out: { id: string; title: string; snippet: string }[] = [];
  for (const r of rows) {
    const links = extractWikiLinks(r.content).filter((l) => [...cands].some((c) => c.toLowerCase() === l.toLowerCase()));
    if (links.length) out.push({ id: r.id, title: r.title, snippet: snippet(r.content, "[[" + links[0]) });
  }
  return out;
}

export async function searchWorkspace(uid: string, gid: string, q: string) {
  await guildPerms(uid, gid);
  const like = "%" + likeEsc(q) + "%";
  const visible = new Set(await visibleChannelIds(uid));
  const guildChans = (await sql`SELECT id, name, type FROM channels WHERE guild_id = ${gid} AND type IN ('docs', 'database')`).filter((c) => visible.has(c.id));
  const docChans = guildChans.filter((c) => c.type === "docs");
  const docs = docChans.length ? await sql`SELECT id, channel_id, title, content FROM docs WHERE channel_id IN ${sql(docChans.map((c) => c.id))} AND (title ILIKE ${like} OR content ILIKE ${like}) ORDER BY updated_at DESC LIMIT 20` : [];
  await indexPendingFiles(gid, 100);
  const files = await sql`SELECT DISTINCT ON (f.folder, f.name) f.id, f.name, f.folder, f.search_text FROM files f WHERE f.guild_id = ${gid} AND f.complete AND f.deleted_at IS NULL AND f.channel_id IS NULL AND f.folder <> '/_assets'
    AND (f.name ILIKE ${like} OR f.search_text ILIKE ${like}) ORDER BY f.folder, f.name, f.version DESC LIMIT 20`;
  const tables = await sql`SELECT id, name, channel_id FROM db_tables WHERE guild_id = ${gid}`;
  const rowHits: any[] = [];
  for (const t of tables) {
    if (t.channel_id && !visible.has(t.channel_id)) continue;
    const rs = await sql`SELECT id, data FROM db_rows WHERE table_id = ${t.id} AND data::text ILIKE ${like} LIMIT 5`;
    for (const r of rs) rowHits.push({ id: r.id, tableId: t.id, table: t.name, channelId: t.channel_id, title: String(Object.values(r.data)[0] ?? "Eintrag"), snippet: snippet(JSON.stringify(r.data), q) });
  }
  return {
    docs: docs.map((d) => ({ id: d.id, channelId: d.channel_id, channel: docChans.find((c) => c.id === d.channel_id)?.name, title: d.title, snippet: snippet(d.content, q) })),
    files: files.map((f) => ({ id: f.id, name: f.name, folder: f.folder, snippet: f.search_text && f.search_text.toLowerCase().includes(q.toLowerCase()) ? snippet(f.search_text, q) : "" })),
    rows: rowHits.slice(0, 20),
  };
}
