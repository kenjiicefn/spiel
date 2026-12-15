/** Social-Planer plus: Hashtag-Sets, Kampagnen, Medienbibliothek, Auswertung. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { requireUser } from "../../lib/auth.js";
import { P } from "../../lib/perms.js";
import { requireGuildPerm, notFound, bad } from "../../lib/access.js";
import { emitToGuild } from "../../lib/realtime.js";
import { topHashtags } from "./social.js";
import { SPECS, API_PLATFORMS, checkForPlatform } from "./publishers.js";

const notify = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "social" });

/** Hashtag-Liste normalisieren: ohne #, klein, eindeutig, nur Buchstaben/Ziffern/_ . */
export function normalizeTags(list: string[]): string[] {
  const out = new Set<string>();
  for (const t of list) { const x = t.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase(); if (x.length >= 2 && x.length <= 60) out.add(x); }
  return [...out].slice(0, 40);
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();

export async function createHashtagSet(uid: string, gid: string, name: string, tags: string[]) {
  await requireGuildPerm(uid, gid, P.MANAGE_DATA);
  const t = normalizeTags(tags);
  if (!t.length) throw bad("Mindestens ein gültiger Hashtag nötig");
  const sid = id();
  try { await sql`INSERT INTO social_hashtag_sets (id, guild_id, name, tags, created_by) VALUES (${sid}, ${gid}, ${name.trim()}, ${t}, ${uid})`; }
  catch (e: any) { if (e.code === "23505") throw bad("Ein Set mit diesem Namen gibt es schon"); throw e; }
  notify(gid);
  const [r] = await sql`SELECT * FROM social_hashtag_sets WHERE id = ${sid}`;
  return r;
}
export async function createCampaign(uid: string, gid: string, b: { name: string; color?: string; starts_on?: string | null; ends_on?: string | null; goal?: string; notes?: string }) {
  await requireGuildPerm(uid, gid, P.MANAGE_DATA);
  if (b.starts_on && b.ends_on && b.ends_on < b.starts_on) throw bad("Das Ende liegt vor dem Start");
  const cid = id();
  try { await sql`INSERT INTO social_campaigns (id, guild_id, name, color, starts_on, ends_on, goal, notes, created_by) VALUES (${cid}, ${gid}, ${b.name.trim()}, ${b.color ?? "#bf5af2"}, ${b.starts_on ?? null}, ${b.ends_on ?? null}, ${b.goal ?? ""}, ${b.notes ?? ""}, ${uid})`; }
  catch (e: any) { if (e.code === "23505") throw bad("Eine Kampagne mit diesem Namen gibt es schon"); throw e; }
  notify(gid);
  const [r] = await sql`SELECT * FROM social_campaigns WHERE id = ${cid}`;
  return r;
}

export async function listCampaigns(uid: string, gid: string) {
  await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
  const camps = await sql`SELECT id, name, color, starts_on::text, ends_on::text, goal, notes, created_at FROM social_campaigns WHERE guild_id = ${gid} ORDER BY starts_on NULLS LAST, name`;
  const stats = await sql`SELECT campaign AS name, count(*)::int AS total,
      count(*) FILTER (WHERE status = 'veroeffentlicht')::int AS published, count(*) FILTER (WHERE status IN ('geplant', 'freigegeben'))::int AS planned,
      count(*) FILTER (WHERE status IN ('idee', 'entwurf', 'in_pruefung'))::int AS open, min(scheduled_at) FILTER (WHERE scheduled_at > now() AND status <> 'veroeffentlicht') AS next_at,
      array_agg(DISTINCT pl) FILTER (WHERE pl IS NOT NULL) AS platforms
    FROM social_posts p LEFT JOIN LATERAL unnest(p.platforms) AS pl ON true WHERE p.guild_id = ${gid} AND p.campaign <> '' GROUP BY campaign`;
  const by = new Map(stats.map((s) => [s.name as string, s]));
  const known = new Set(camps.map((c) => c.name as string));
  const rows = camps.map((c) => ({ ...c, ...(by.get(c.name) ?? { total: 0, published: 0, planned: 0, open: 0, next_at: null, platforms: [] }), platforms: by.get(c.name)?.platforms ?? [] }));
  // Kampagnennamen aus Beiträgen ohne eigene Kampagne (alte Daten) trotzdem zeigen
  for (const s of stats) if (!known.has(s.name)) rows.push({ id: "", name: s.name, color: "#8e8e93", starts_on: null, ends_on: null, goal: "", notes: "", created_at: null, ...s, platforms: s.platforms ?? [] } as any);
  return rows;
}

/** Auswertung der letzten `days` Tage aus den Daten von Nexus (keine Reichweiten der Plattformen – dafür fehlen die Insights-APIs). */
export async function analytics(uid: string, gid: string, days = 90) {
  await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
  const since = new Date(Date.now() - days * 86400_000);
  const [tot] = await sql`SELECT count(*)::int AS posts, count(*) FILTER (WHERE status = 'veroeffentlicht')::int AS published,
    count(*) FILTER (WHERE status IN ('geplant', 'freigegeben'))::int AS planned, count(*) FILTER (WHERE status IN ('idee', 'entwurf', 'in_pruefung'))::int AS open
    FROM social_posts WHERE guild_id = ${gid} AND created_at >= ${since}`;
  const perPlatform = await sql`SELECT pl AS platform, count(*)::int AS posts, count(*) FILTER (WHERE p.published_urls ? pl)::int AS published
    FROM social_posts p, unnest(p.platforms) AS pl WHERE p.guild_id = ${gid} AND p.created_at >= ${since} GROUP BY pl ORDER BY posts DESC`;
  const weekly = await sql`SELECT to_char(date_trunc('week', published_at), 'YYYY-MM-DD') AS week, count(*)::int AS n FROM social_posts
    WHERE guild_id = ${gid} AND published_at >= ${since} GROUP BY 1 ORDER BY 1`;
  const [del] = await sql`SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'sent')::int AS sent, count(*) FILTER (WHERE status = 'failed')::int AS failed,
    count(*) FILTER (WHERE status IN ('queued', 'sending'))::int AS pending, coalesce(round(avg(attempts) FILTER (WHERE status = 'sent'), 2), 0)::float8 AS avg_attempts
    FROM social_deliveries WHERE guild_id = ${gid} AND created_at >= ${since}`;
  const [appr] = await sql`SELECT count(*)::int AS n, coalesce(round(avg(extract(epoch FROM (approved_at - approval_requested_at)) / 3600)::numeric, 1), 0)::float8 AS avg_hours
    FROM social_posts WHERE guild_id = ${gid} AND approved_at IS NOT NULL AND approval_requested_at IS NOT NULL AND approved_at >= ${since}`;
  const slots = await sql`SELECT extract(isodow FROM scheduled_at AT TIME ZONE 'Europe/Berlin')::int AS dow, extract(hour FROM scheduled_at AT TIME ZONE 'Europe/Berlin')::int AS hour, count(*)::int AS n
    FROM social_posts WHERE guild_id = ${gid} AND scheduled_at >= ${since} AND scheduled_at IS NOT NULL GROUP BY 1, 2 ORDER BY n DESC LIMIT 6`;
  const texts = await sql`SELECT body, variants FROM social_posts WHERE guild_id = ${gid} AND created_at >= ${since} ORDER BY updated_at DESC LIMIT 500`;
  const hashtags = topHashtags(texts.flatMap((r) => [r.body, ...Object.values(r.variants ?? {}).map(String)]), 10);
  const failures = await sql`SELECT platform, count(*)::int AS n FROM social_deliveries WHERE guild_id = ${gid} AND status = 'failed' AND created_at >= ${since} GROUP BY platform ORDER BY n DESC`;
  return { days, totals: tot, perPlatform, weekly, deliveries: del, approvals: appr, bestSlots: slots, hashtags, failures,
    note: "Reichweite, Likes und Klicks liefern die Plattformen nur über eigene Insights-APIs, die Nexus noch nicht anbindet. Diese Auswertung zeigt Planung, Freigabe und Zustellung." };
}

/** Medienbibliothek: Bilder/Videos des Servers mit Verwendung in Beiträgen und Eignung je Plattform. */
export async function mediaLibrary(uid: string, gid: string, q = "") {
  await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
  const files = await sql`SELECT id, name, mime, size::float8 AS size, folder, created_at FROM files WHERE guild_id = ${gid} AND channel_id IS NULL AND complete AND folder <> '/_assets'
    AND (mime LIKE 'image/%' OR mime LIKE 'video/%') ${q ? sql`AND name ILIKE ${"%" + q.replace(/[%_\\]/g, "\\$&") + "%"}` : sql``} ORDER BY created_at DESC LIMIT 300`;
  const posts = await sql`SELECT id, title, media FROM social_posts WHERE guild_id = ${gid} AND jsonb_array_length(media) > 0`;
  const usage = new Map<string, { id: string; title: string }[]>();
  for (const p of posts) for (const m of p.media as { id: string }[]) usage.set(m.id, [...(usage.get(m.id) ?? []), { id: p.id, title: p.title }]);
  return files.map((f) => ({
    ...f, usedIn: usage.get(f.id) ?? [],
    fits: Object.fromEntries(API_PLATFORMS.map((pl) => [pl, SPECS[pl].media.maxCount > 0 && !checkForPlatform(pl, "x", [{ id: f.id, name: f.name, mime: f.mime, size: f.size }]).some((i) => i.level === "error")])),
  }));
}

export async function socialPlusRoutes(app: FastifyInstance) {
  // Hashtag-Sets
  app.get("/api/guilds/:gid/social/hashtag-sets", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
    return sql`SELECT id, name, tags, created_at FROM social_hashtag_sets WHERE guild_id = ${gid} ORDER BY name`;
  });
  app.post("/api/guilds/:gid/social/hashtag-sets", async (req) => {
    const uid = await requireUser(req); const { gid } = req.params as any;
    const b = z.object({ name: z.string().trim().min(1).max(60), tags: z.array(z.string().max(80)).min(1).max(60) }).parse(req.body);
    return createHashtagSet(uid, gid, b.name, b.tags);
  });
  app.patch("/api/social/hashtag-sets/:sid", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT * FROM social_hashtag_sets WHERE id = ${(req.params as any).sid}`;
    if (!s) throw notFound("Set nicht gefunden");
    await requireGuildPerm(uid, s.guild_id, P.MANAGE_DATA);
    const b = z.object({ name: z.string().trim().min(1).max(60).optional(), tags: z.array(z.string().max(80)).min(1).max(60).optional() }).parse(req.body);
    const tags = b.tags ? normalizeTags(b.tags) : s.tags;
    if (!tags.length) throw bad("Mindestens ein gültiger Hashtag nötig");
    try { await sql`UPDATE social_hashtag_sets SET name = ${b.name ?? s.name}, tags = ${tags} WHERE id = ${s.id}`; }
    catch (e: any) { if (e.code === "23505") throw bad("Ein Set mit diesem Namen gibt es schon"); throw e; }
    notify(s.guild_id);
    return { ok: true };
  });
  app.delete("/api/social/hashtag-sets/:sid", async (req) => {
    const uid = await requireUser(req);
    const [s] = await sql`SELECT * FROM social_hashtag_sets WHERE id = ${(req.params as any).sid}`;
    if (!s) throw notFound("Set nicht gefunden");
    await requireGuildPerm(uid, s.guild_id, P.MANAGE_DATA);
    await sql`DELETE FROM social_hashtag_sets WHERE id = ${s.id}`;
    notify(s.guild_id);
    return { ok: true };
  });

  // Kampagnen
  app.get("/api/guilds/:gid/social/campaigns", async (req) => { const uid = await requireUser(req); return listCampaigns(uid, (req.params as any).gid); });
  const campBody = z.object({ name: z.string().trim().min(1).max(120), color: hex.optional(), starts_on: dateOnly, ends_on: dateOnly, goal: z.string().max(1000).optional(), notes: z.string().max(5000).optional() });
  app.post("/api/guilds/:gid/social/campaigns", async (req) => { const uid = await requireUser(req); return createCampaign(uid, (req.params as any).gid, campBody.parse(req.body)); });
  app.patch("/api/social/campaigns/:cid", async (req) => {
    const uid = await requireUser(req);
    const [c] = await sql`SELECT *, starts_on::text AS s, ends_on::text AS e FROM social_campaigns WHERE id = ${(req.params as any).cid}`;
    if (!c) throw notFound("Kampagne nicht gefunden");
    await requireGuildPerm(uid, c.guild_id, P.MANAGE_DATA);
    const b = campBody.partial().parse(req.body);
    const s = b.starts_on !== undefined ? b.starts_on : c.s, e = b.ends_on !== undefined ? b.ends_on : c.e;
    if (s && e && e < s) throw bad("Das Ende liegt vor dem Start");
    const name = b.name ?? c.name;
    try {
      await sql`UPDATE social_campaigns SET name = ${name}, color = ${b.color ?? c.color}, starts_on = ${s}, ends_on = ${e}, goal = ${b.goal ?? c.goal}, notes = ${b.notes ?? c.notes} WHERE id = ${c.id}`;
      if (name !== c.name) await sql`UPDATE social_posts SET campaign = ${name} WHERE guild_id = ${c.guild_id} AND campaign = ${c.name}`;
    } catch (er: any) { if (er.code === "23505") throw bad("Eine Kampagne mit diesem Namen gibt es schon"); throw er; }
    notify(c.guild_id);
    return { ok: true };
  });
  app.delete("/api/social/campaigns/:cid", async (req) => {
    const uid = await requireUser(req);
    const [c] = await sql`SELECT * FROM social_campaigns WHERE id = ${(req.params as any).cid}`;
    if (!c) throw notFound("Kampagne nicht gefunden");
    await requireGuildPerm(uid, c.guild_id, P.MANAGE_DATA);
    await sql`DELETE FROM social_campaigns WHERE id = ${c.id}`; // Beiträge behalten ihren Kampagnennamen
    notify(c.guild_id);
    return { ok: true };
  });

  app.get("/api/guilds/:gid/social/media", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ q: z.string().max(100).optional() }).parse(req.query);
    return mediaLibrary(uid, (req.params as any).gid, q.q);
  });
  app.get("/api/guilds/:gid/social/analytics", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ days: z.coerce.number().int().min(7).max(365).default(90) }).parse(req.query);
    return analytics(uid, (req.params as any).gid, q.days);
  });
}
