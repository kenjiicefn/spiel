/** Benachrichtigungszentrale: Posteingang, Einstellungen, Fokus, Web-Push-Abos, Claude-Werkzeuge, Erwähnungs-Hook. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../lib/auth.js";
import { sql } from "../lib/db.js";
import { channelPerms, bad, notFound, HttpError } from "../lib/access.js";
import { P, has } from "../lib/perms.js";
import { onMessage } from "../lib/messages.js";
import * as n from "../lib/notify.js";
import { CATEGORIES, CATEGORY_LABEL, clip, describeLink, isValidTz, queryBool } from "../lib/notifyLogic.js";
import { AttemptLimiter } from "../lib/authSecurity.js";
import { validateSubscription, vapidPublicKey } from "../lib/notifyPush.js";
import type { ToolDef } from "../lib/tools.js";

/** Pro Person: Testbenachrichtigungen, Test-Push und Geräte-Registrierungen sind teuer bzw. erzeugen Daten – jede Anfrage zählt. */
export const notifyLimiter = new AttemptLimiter({ test: { max: 10, windowMs: 60_000 }, push: { max: 5, windowMs: 60_000 }, subscribe: { max: 10, windowMs: 60_000 } });
export function takeNotifySlot(kind: "test" | "push" | "subscribe", userId: string) {
  const wait = notifyLimiter.check({ [kind]: userId });
  if (wait > 0) throw new HttpError(429, `Zu viele Anfragen – bitte warte ${wait} Sekunden.`);
  notifyLimiter.fail({ [kind]: userId });
}

const idList = z.array(z.string().min(1).max(40)).max(500);

// ---------------------------------------------------------------- Claude-Werkzeuge
export const notificationTools: ToolDef[] = [
  {
    name: "list_notifications",
    description: "Listet die Benachrichtigungen (Posteingang) des Nutzers, neueste zuerst. Filter: category (mentions, assignments, due, commitments, approvals, system), unread_only.",
    input_schema: { type: "object", properties: {
      category: { type: "string", description: "mentions | assignments | due | commitments | approvals | system (optional)" },
      unread_only: { type: "boolean", description: "nur ungelesene (Standard: false)" },
      limit: { type: "number", description: "max. 50, Standard 20" },
    } },
    run: async (ctx, i) => {
      const r = await n.list(ctx.userId, { category: i.category, unread: !!i.unread_only, limit: Math.min(Number(i.limit ?? 20), 50) });
      return {
        unread: r.unread,
        items: r.items.map((x) => ({ id: x.id, type: x.type, category: x.category, title: x.title, body: x.body, from: x.actor?.display_name ?? null, at: x.createdAt, read: !!x.readAt, target: describeLink(x.link) || null })),
      };
    },
  },
  {
    name: "mark_notifications_read",
    description: "Markiert Benachrichtigungen des Nutzers als gelesen: bestimmte ids, eine ganze category oder all=true. Löscht nichts.",
    input_schema: { type: "object", properties: {
      ids: { type: "array", items: { type: "string" }, description: "Benachrichtigungs-IDs" },
      category: { type: "string", description: "ganze Kategorie als gelesen markieren" },
      all: { type: "boolean", description: "alle als gelesen markieren" },
    } },
    run: async (ctx, i) => {
      if (Array.isArray(i.ids) && i.ids.length) return { unread: await n.markRead(ctx.userId, i.ids.map(String)) };
      if (i.all || i.category) return n.markAllRead(ctx.userId, i.all ? undefined : String(i.category));
      throw bad("Gib ids, category oder all=true an");
    },
  },
];

let wired = false;
function wireOnce() {
  if (wired) return;
  wired = true;
  // Claude-Werkzeuge nachträglich anhängen (tools.ts gehört dem Kern; Import erst zur Laufzeit, um Zyklen zu vermeiden)
  import("../lib/tools.js").then((m) => {
    for (const t of notificationTools) if (!m.toolByName.has(t.name)) { m.tools.push(t); m.toolByName.set(t.name, t); }
  }).catch((e) => console.error("[notify] Werkzeuge", e));
  // @Erwähnungen in Kanalnachrichten
  onMessage((msg, ch) => {
    if (!ch || ["dm", "group_dm"].includes(ch.type)) return;
    const ids = [...new Set<string>([...String(msg.content ?? "").matchAll(/<@([a-z0-9]{6,40})>/g)].map((m) => m[1]))].filter((u) => u !== msg.author?.id).slice(0, 20);
    if (!ids.length) return;
    void (async () => {
      const [c] = await sql`SELECT name FROM channels WHERE id = ${ch.id}`;
      for (const uid of ids) {
        try {
          const { perms } = await channelPerms(uid, ch.id);
          if (!has(perms, P.VIEW_CHANNEL)) continue;
        } catch { continue; }
        await n.notify(uid, "mention", {
          title: `${msg.author?.display_name ?? "Jemand"} hat dich erwähnt`, body: `#${c?.name ?? "Kanal"}: ${clip(String(msg.content).replace(/<@&?[a-z0-9]+>/g, "@…"), 200)}`,
          guildId: ch.guild_id, actorId: msg.author?.id, link: { ...(ch.guild_id ? { guildId: ch.guild_id } : {}), channelId: ch.id, messageId: msg.id },
          dedupeKey: `mention:${msg.id}`, toast: false,
        });
      }
    })().catch((e) => console.error("[notify] Erwähnung", e));
  });
}

export default async function notificationRoutes(app: FastifyInstance) {
  wireOnce();
  n.startNotifyJobs();
  app.addHook("onClose", async () => n.stopNotifyJobs());

  const B = "/api/notifications";
  app.get(B, async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ category: z.string().optional(), unread: z.union([z.string(), z.boolean()]).optional(), before: z.string().max(40).optional(), limit: z.coerce.number().int().min(1).max(100).optional() }).parse(req.query);
    if (q.category && q.category !== "all" && !(CATEGORIES as readonly string[]).includes(q.category)) throw bad("Unbekannte Kategorie");
    const r = await n.list(uid, { category: q.category === "all" ? undefined : q.category, unread: queryBool(q.unread), before: q.before, limit: q.limit });
    return { ...r, categories: CATEGORIES.map((c) => ({ id: c, label: CATEGORY_LABEL[c] })) };
  });
  app.get(`${B}/count`, async (req) => (await n.unreadCounts(await requireUser(req))));
  app.post(`${B}/read`, async (req) => ({ unread: await n.markRead(await requireUser(req), z.object({ ids: idList }).parse(req.body).ids) }));
  app.post(`${B}/read-all`, async (req) => {
    const b = z.object({ category: z.string().optional() }).parse(req.body ?? {});
    return n.markAllRead(await requireUser(req), b.category);
  });
  app.post(`${B}/:id/unread`, async (req) => ({ unread: await n.markUnread(await requireUser(req), (req.params as any).id) }));
  app.delete(`${B}/:id`, async (req) => ({ unread: await n.remove(await requireUser(req), [(req.params as any).id]) }));
  app.delete(B, async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ read: z.union([z.string(), z.boolean()]).optional() }).parse(req.query);
    if (!queryBool(q.read)) throw bad("Nur gelesene Benachrichtigungen können gesammelt gelöscht werden (?read=1)");
    return n.clearRead(uid);
  });

  // ---- Einstellungen & Fokus
  app.get(`${B}/prefs`, async (req) => n.getPrefs(await requireUser(req)));
  app.put(`${B}/prefs`, async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ prefs: z.record(z.string(), z.any()) }).parse(req.body);
    if (JSON.stringify(b.prefs).length > 6000) throw bad("Einstellungen zu groß");
    if (b.prefs.tz !== undefined && !isValidTz(b.prefs.tz)) throw bad("Unbekannte Zeitzone");
    return { prefs: await n.setPrefs(uid, b.prefs) };
  });
  app.post(`${B}/focus`, async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ minutes: z.number().int().min(0).max(1440).nullable() }).parse(req.body);
    return { focusUntil: await n.setFocus(uid, b.minutes) };
  });

  // ---- Web-Push
  app.get(`${B}/push/key`, async (req) => { await requireUser(req); return { publicKey: vapidPublicKey() }; });
  app.get(`${B}/push/subscriptions`, async (req) => n.listSubscriptions(await requireUser(req)));
  app.post(`${B}/push/subscribe`, async (req) => {
    const uid = await requireUser(req);
    takeNotifySlot("subscribe", uid);
    const b = z.object({
      subscription: z.object({ endpoint: z.string().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }),
      label: z.string().max(80).optional(),
    }).parse(req.body);
    let sub;
    try { sub = validateSubscription(b.subscription); } catch (e: any) { throw bad(e.message); }
    const [count] = await sql`SELECT count(*)::int AS c FROM push_subscriptions WHERE user_id = ${uid}`;
    if (count.c >= 20) throw bad("Zu viele Geräte – entferne zuerst nicht mehr genutzte");
    return n.saveSubscription(uid, sub, b.label ?? "", String(req.headers["user-agent"] ?? ""));
  });
  app.delete(`${B}/push/subscriptions/:id`, async (req) => {
    const uid = await requireUser(req);
    const r = await sql`DELETE FROM push_subscriptions WHERE id = ${(req.params as any).id} AND user_id = ${uid}`;
    if (!r.count) throw notFound("Gerät nicht gefunden");
    return { ok: true };
  });
  /** Abmeldung per Endpunkt (z. B. wenn der Browser das Abo selbst verloren hat). */
  app.post(`${B}/push/unsubscribe`, async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ endpoint: z.string().max(1000) }).parse(req.body);
    await sql`DELETE FROM push_subscriptions WHERE endpoint = ${b.endpoint} AND user_id = ${uid}`;
    return { ok: true };
  });
  app.post(`${B}/push/test`, async (req) => {
    const uid = await requireUser(req);
    takeNotifySlot("push", uid);
    const r = await n.deliverPush(uid, { id: "test", type: "system", title: "Test: Push funktioniert" });
    return r;
  });

  /** Testbenachrichtigung an dich selbst (zum Ausprobieren der Einstellungen). */
  app.post(`${B}/test`, async (req) => {
    const uid = await requireUser(req);
    takeNotifySlot("test", uid);
    const item = await n.notify(uid, "system", { title: "Testbenachrichtigung", body: "So sehen Hinweise in deiner Zentrale aus.", link: { hub: "today" }, data: { test: true } });
    return { item };
  });
}
