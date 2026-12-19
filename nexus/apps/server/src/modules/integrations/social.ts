/** Social-Media-Planer (Modul „social“): Beiträge, Freigabe, Kommentare, Hashtags, Erinnerungen. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { requireUser } from "../../lib/auth.js";
import { P, has } from "../../lib/perms.js";
import { requireGuildPerm, notFound, bad, forbid } from "../../lib/access.js";
import { emitToGuild, emitToUser } from "../../lib/realtime.js";
import { notify as notifyCenter } from "../../lib/notify.js";

export const PLATFORMS = ["instagram", "tiktok", "youtube", "linkedin", "x", "facebook", "pinterest", "bluesky", "mastodon", "telegram", "discord", "wordpress"] as const;
export const STATUSES = ["idee", "entwurf", "in_pruefung", "freigegeben", "geplant", "veroeffentlicht"] as const;
/** Zeichenlimits (YouTube: Titel). */
export const LIMITS: Record<string, number> = { x: 280, instagram: 2200, tiktok: 2200, linkedin: 3000, youtube: 100, facebook: 63206, pinterest: 500, bluesky: 300, mastodon: 500, telegram: 4096, discord: 2000, wordpress: 60000 };

const notify = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "social" });

const mediaItem = z.object({ id: z.string().max(64), name: z.string().max(300), mime: z.string().max(120).optional(), size: z.number().optional() });
export const postInput = z.object({
  title: z.string().max(200).optional(),
  body: z.string().max(70000).optional(),
  variants: z.partialRecord(z.enum(PLATFORMS), z.string().max(70000)).optional(),
  platforms: z.array(z.enum(PLATFORMS)).max(12).optional(),
  media: z.array(mediaItem).max(20).optional(),
  scheduled_at: z.string().datetime({ offset: true }).nullable().optional(),
  status: z.enum(STATUSES).optional(),
  position: z.number().optional(),
  assignee_id: z.string().nullable().optional(),
  campaign: z.string().max(120).optional(),
  tags: z.array(z.string().max(60)).max(30).optional(),
  notes: z.string().max(10000).optional(),
  published_urls: z.record(z.string(), z.string().max(1000)).optional(),
});
export type PostInput = z.infer<typeof postInput>;

/** Hashtags aus Text (rein, getestet). */
export function extractHashtags(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(^|[^\p{L}\p{N}_&])#([\p{L}\p{N}_]{2,60})/gu)) out.add(m[2].toLowerCase());
  return [...out];
}
/** Häufigste Hashtags über mehrere Texte. */
export function topHashtags(texts: string[], limit = 20): { tag: string; count: number }[] {
  const c = new Map<string, number>();
  for (const t of texts) for (const h of extractHashtags(t)) c.set(h, (c.get(h) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([tag, count]) => ({ tag, count }));
}
export { countChars } from "./publishers.js";

const SELECT = sql`p.*, (SELECT count(*)::int FROM social_comments c WHERE c.post_id = p.id) AS comment_count`;

async function loadPost(pid: string) {
  const [p] = await sql`SELECT ${SELECT} FROM social_posts p WHERE p.id = ${pid}`;
  if (!p) throw notFound("Beitrag nicht gefunden");
  return p;
}
async function assertMember(gid: string, uid: string | null | undefined) {
  if (!uid) return;
  const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${uid}`;
  if (!m) throw bad("Diese Person ist kein Mitglied des Servers");
}
async function addComment(postId: string, authorId: string | null, body: string, kind = "comment") {
  const cid = id();
  await sql`INSERT INTO social_comments (id, post_id, author_id, body, kind) VALUES (${cid}, ${postId}, ${authorId}, ${body}, ${kind})`;
  return cid;
}

/** Wird auch vom Claude-Werkzeug benutzt. */
export async function createPost(uid: string, gid: string, b: PostInput) {
  await requireGuildPerm(uid, gid, P.MANAGE_DATA);
  await assertMember(gid, b.assignee_id);
  const pid = id();
  const [{ max }] = await sql`SELECT coalesce(max(position), 0) AS max FROM social_posts WHERE guild_id = ${gid}`;
  await sql`INSERT INTO social_posts (id, guild_id, title, body, variants, platforms, media, scheduled_at, status, position, assignee_id, campaign, tags, notes, published_urls, created_by)
    VALUES (${pid}, ${gid}, ${b.title ?? ""}, ${b.body ?? ""}, ${sql.json((b.variants ?? {}) as any)}, ${b.platforms ?? []}, ${sql.json((b.media ?? []) as any)},
      ${b.scheduled_at ?? null}, ${b.status ?? (b.body ? "entwurf" : "idee")}, ${b.position ?? Number(max) + 1}, ${b.assignee_id ?? null}, ${b.campaign ?? ""},
      ${b.tags ?? []}, ${b.notes ?? ""}, ${sql.json((b.published_urls ?? {}) as any)}, ${uid})`;
  notify(gid);
  return loadPost(pid);
}

export async function listPosts(uid: string, gid: string, q: { from?: string; to?: string; status?: string; limit?: number } = {}) {
  await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
  return sql`SELECT ${SELECT} FROM social_posts p WHERE p.guild_id = ${gid}
    ${q.from ? sql`AND (p.scheduled_at IS NULL OR p.scheduled_at >= ${q.from})` : sql``}
    ${q.to ? sql`AND (p.scheduled_at IS NULL OR p.scheduled_at < ${q.to})` : sql``}
    ${q.status ? sql`AND p.status = ${q.status}` : sql``}
    ORDER BY p.scheduled_at NULLS LAST, p.position LIMIT ${Math.min(q.limit ?? 1000, 2000)}`;
}

export async function socialRoutes(app: FastifyInstance) {
  app.get("/api/guilds/:gid/social/posts", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ from: z.string().optional(), to: z.string().optional(), status: z.enum(STATUSES).optional() }).parse(req.query);
    return listPosts(uid, (req.params as any).gid, q);
  });
  app.post("/api/guilds/:gid/social/posts", async (req) => {
    const uid = await requireUser(req);
    return createPost(uid, (req.params as any).gid, postInput.parse(req.body ?? {}));
  });
  app.get("/api/social/posts/:pid", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    await requireGuildPerm(uid, p.guild_id, P.VIEW_CHANNEL);
    const comments = await sql`SELECT c.*, u.display_name, u.avatar_url, u.accent_color FROM social_comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.post_id = ${p.id} ORDER BY c.created_at`;
    return { ...p, comments };
  });
  app.patch("/api/social/posts/:pid", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    await requireGuildPerm(uid, p.guild_id, P.MANAGE_DATA);
    const b = postInput.parse(req.body ?? {});
    if (b.assignee_id !== undefined) await assertMember(p.guild_id, b.assignee_id);
    // Statuswechsel nach „freigegeben“ nur über den Freigabe-Ablauf
    if (b.status === "freigegeben" && p.status !== "freigegeben" && !p.approved_by) throw bad("Freigabe bitte über „Freigeben“ erteilen");
    const content = b.body !== undefined && b.body !== p.body || b.variants !== undefined && JSON.stringify(b.variants) !== JSON.stringify(p.variants);
    // Inhalt nach Freigabe geändert → Freigabe verfällt
    const revoke = content && p.approved_by && ["freigegeben", "geplant"].includes(p.status);
    const ts = (v: any) => (v ? new Date(v).getTime() : 0);
    const schedChanged = b.scheduled_at !== undefined && ts(b.scheduled_at) !== ts(p.scheduled_at);
    let status = b.status ?? p.status;
    if (revoke) status = "entwurf";
    const nextSched = b.scheduled_at !== undefined ? b.scheduled_at : p.scheduled_at;
    // Automatisches Veröffentlichen gilt nur für den freigegebenen Stand: Inhaltsänderung, Status- oder Terminverlust heben es auf
    const keepAuto = !!p.auto_publish && !revoke && status === "geplant" && !!nextSched;
    await sql`UPDATE social_posts SET
      title = ${b.title ?? p.title}, body = ${b.body ?? p.body}, variants = ${sql.json((b.variants ?? p.variants) as any)},
      platforms = ${b.platforms ?? p.platforms}, media = ${sql.json((b.media ?? p.media) as any)},
      scheduled_at = ${b.scheduled_at !== undefined ? b.scheduled_at : p.scheduled_at}, status = ${status}, position = ${b.position ?? p.position},
      assignee_id = ${b.assignee_id !== undefined ? b.assignee_id : p.assignee_id}, campaign = ${b.campaign ?? p.campaign}, tags = ${b.tags ?? p.tags},
      notes = ${b.notes ?? p.notes}, published_urls = ${sql.json((b.published_urls ?? p.published_urls) as any)},
      approved_by = ${revoke ? null : p.approved_by}, approved_at = ${revoke ? null : p.approved_at}, auto_publish = ${keepAuto},
      reminded_at = ${schedChanged ? null : p.reminded_at},
      published_at = ${status === "veroeffentlicht" ? p.published_at ?? new Date() : null},
      updated_at = now() WHERE id = ${p.id}`;
    if (revoke) await addComment(p.id, uid, "Inhalt nach der Freigabe geändert – Freigabe zurückgesetzt.", "changes_requested");
    notify(p.guild_id);
    return { ...(await loadPost(p.id)), approvalRevoked: !!revoke };
  });
  app.delete("/api/social/posts/:pid", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    await requireGuildPerm(uid, p.guild_id, P.MANAGE_DATA);
    await sql`DELETE FROM social_posts WHERE id = ${p.id}`;
    notify(p.guild_id);
    return { ok: true };
  });

  // ------------------------------------------------------------ Freigabe-Workflow
  app.post("/api/social/posts/:pid/approval", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    const perms = await requireGuildPerm(uid, p.guild_id, P.MANAGE_DATA);
    const b = z.object({ action: z.enum(["request", "approve", "changes", "withdraw"]), note: z.string().max(2000).optional(), reviewerId: z.string().optional() }).parse(req.body);
    const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
    const title = p.title || p.body.slice(0, 60) || "Beitrag";
    if (b.action === "request") {
      if (!p.body.trim() && !Object.values(p.variants ?? {}).some((v: any) => String(v).trim())) throw bad("Schreib erst einen Text");
      if (b.reviewerId) await assertMember(p.guild_id, b.reviewerId);
      await sql`UPDATE social_posts SET status = 'in_pruefung', approval_requested_by = ${uid}, approval_requested_at = now(), approved_by = NULL, approved_at = NULL, updated_at = now() WHERE id = ${p.id}`;
      await addComment(p.id, uid, b.note?.trim() || "Bitte um Freigabe.", "approval_request");
      const targets = b.reviewerId ? [b.reviewerId] : (await sql`SELECT m.user_id FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${p.guild_id} AND m.user_id <> ${uid} AND NOT u.is_bot`).map((r) => r.user_id);
      for (const t of targets) { emitToUser(t, "social:notify", { kind: "approval_request", guildId: p.guild_id, postId: p.id, title, by: me?.display_name }); void notifyCenter(t, "approval", { title: `${me?.display_name ?? "Jemand"} bittet um Freigabe`, body: title, guildId: p.guild_id, actorId: uid, link: { guildId: p.guild_id, hub: "social", postId: p.id }, dedupeKey: `social-appr:${p.id}:${Date.now()}`, toast: false }); }
    } else if (b.action === "approve") {
      if (p.status !== "in_pruefung") throw bad("Dieser Beitrag wartet nicht auf Freigabe");
      if (p.approval_requested_by === uid && !has(perms, P.MANAGE_GUILD)) throw forbid("Eine Kollegin oder ein Kollege muss freigeben");
      const next = p.scheduled_at ? "geplant" : "freigegeben";
      await sql`UPDATE social_posts SET status = ${next}, approved_by = ${uid}, approved_at = now(), updated_at = now() WHERE id = ${p.id}`;
      await addComment(p.id, uid, b.note?.trim() || "Freigegeben ✓", "approved");
      const to = new Set([p.approval_requested_by, p.assignee_id, p.created_by].filter((x) => x && x !== uid));
      for (const t of to) { emitToUser(t, "social:notify", { kind: "approved", guildId: p.guild_id, postId: p.id, title, by: me?.display_name }); void notifyCenter(t, "approval", { title: `${me?.display_name ?? "Jemand"} hat deinen Beitrag freigegeben`, body: title, guildId: p.guild_id, actorId: uid, link: { guildId: p.guild_id, hub: "social", postId: p.id }, toast: false }); }
    } else if (b.action === "changes") {
      if (p.status !== "in_pruefung") throw bad("Dieser Beitrag wartet nicht auf Freigabe");
      if (!b.note?.trim()) throw bad("Beschreib kurz, was geändert werden soll");
      await sql`UPDATE social_posts SET status = 'entwurf', updated_at = now() WHERE id = ${p.id}`;
      await addComment(p.id, uid, b.note.trim(), "changes_requested");
      const to = new Set([p.approval_requested_by, p.assignee_id].filter((x) => x && x !== uid));
      for (const t of to) { emitToUser(t, "social:notify", { kind: "changes", guildId: p.guild_id, postId: p.id, title, by: me?.display_name, note: b.note.trim() }); void notifyCenter(t, "approval", { title: `${me?.display_name ?? "Jemand"} wünscht Änderungen`, body: `${title}: ${b.note.trim()}`, guildId: p.guild_id, actorId: uid, link: { guildId: p.guild_id, hub: "social", postId: p.id }, toast: false }); }
    } else {
      if (p.status !== "in_pruefung") throw bad("Keine offene Freigabe-Anfrage");
      await sql`UPDATE social_posts SET status = 'entwurf', updated_at = now() WHERE id = ${p.id}`;
      await addComment(p.id, uid, "Freigabe-Anfrage zurückgezogen.");
    }
    notify(p.guild_id);
    return loadPost(p.id);
  });

  /** Als veröffentlicht markieren (nach „Kopieren & öffnen“), optional mit URL je Plattform. */
  app.post("/api/social/posts/:pid/published", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    await requireGuildPerm(uid, p.guild_id, P.MANAGE_DATA);
    const b = z.object({ platform: z.enum(PLATFORMS), url: z.string().url().max(1000).optional().or(z.literal("")) }).parse(req.body);
    const urls = { ...(p.published_urls ?? {}), [b.platform]: b.url || "" };
    const allDone = (p.platforms as string[]).every((pl) => pl in urls);
    await sql`UPDATE social_posts SET published_urls = ${sql.json(urls as any)}, status = ${allDone ? "veroeffentlicht" : p.status},
      published_at = ${allDone ? sql`coalesce(published_at, now())` : sql`published_at`}, updated_at = now() WHERE id = ${p.id}`;
    await addComment(p.id, uid, `Veröffentlicht auf ${b.platform}${b.url ? `: ${b.url}` : ""}`, "published");
    notify(p.guild_id);
    return loadPost(p.id);
  });

  app.post("/api/social/posts/:pid/comments", async (req) => {
    const uid = await requireUser(req);
    const p = await loadPost((req.params as any).pid);
    await requireGuildPerm(uid, p.guild_id, P.VIEW_CHANNEL);
    const b = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
    const cid = await addComment(p.id, uid, b.body);
    notify(p.guild_id);
    return { id: cid };
  });

  app.get("/api/guilds/:gid/social/hashtags", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    const rows = await sql`SELECT body, variants FROM social_posts WHERE guild_id = ${gid} ORDER BY updated_at DESC LIMIT 500`;
    return topHashtags(rows.flatMap((r) => [r.body, ...Object.values(r.variants ?? {}).map(String)]), 24);
  });
}

// ------------------------------------------------------------ Erinnerungen zum Planzeitpunkt
let timer: NodeJS.Timeout | null = null;
export async function runSocialReminders() {
  const due = await sql`UPDATE social_posts SET reminded_at = now()
    WHERE scheduled_at <= now() AND scheduled_at > now() - interval '1 day' AND reminded_at IS NULL AND status <> 'veroeffentlicht'
    RETURNING id, guild_id, title, body, status, platforms, assignee_id, created_by, scheduled_at`;
  for (const p of due) {
    const to = p.assignee_id ?? p.created_by;
    if (to) { emitToUser(to, "social:notify", { kind: "due", guildId: p.guild_id, postId: p.id, title: p.title || String(p.body).slice(0, 60) || "Beitrag", status: p.status, platforms: p.platforms }); void notifyCenter(to, "due", { title: "Beitrag ist zur Veröffentlichung geplant", body: p.title || String(p.body).slice(0, 60) || "Beitrag", guildId: p.guild_id, link: { guildId: p.guild_id, hub: "social", postId: p.id }, dedupeKey: `social-due:${p.id}`, toast: false }); }
    notify(p.guild_id);
  }
  return due.length;
}
export function startSocialReminders() {
  if (timer || process.env.VITEST || process.env.NODE_ENV === "test") return;
  const tick = () => runSocialReminders().catch((e) => console.error("[social] Erinnerungen", e));
  timer = setInterval(tick, 30_000);
  timer.unref();
  setTimeout(tick, 5_000).unref();
}
