/** Claude-Werkzeuge: Veröffentlichen, Planer-Protokoll, Hashtag-Sets, Kampagnen, Auswertung, Konnektor-Prüfung und -Aktionen. */
import type { ToolDef } from "../../lib/tools.js";
import { sql } from "../../lib/db.js";
import { P } from "../../lib/perms.js";
import { requireGuildPerm, notFound, bad } from "../../lib/access.js";
import { PLATFORMS } from "./social.js";
import { createPost } from "./social.js";
import { queuePost, checkPost, listDeliveries, setAutoPublish } from "./socialPublish.js";
import { createHashtagSet, createCampaign, listCampaigns, analytics } from "./socialPlus.js";
import { findConnection } from "./connections.js";
import { checkConnection } from "./health.js";
import { providerById } from "./providers.js";
import { API_PLATFORMS, isApiPlatform } from "./publishers.js";

const gidOf = (ctx: { guildId?: string }, i: any) => { const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };
const G = { guild_id: { type: "string", description: "Server-ID (optional, Standard: aktueller Server)" } };

export const toolsPlus: ToolDef[] = [
  {
    name: "check_social_post",
    description: "Prüft einen Social-Beitrag vor dem Veröffentlichen je Plattform: Verbindung, Zeichenlimit, Bildformate/-größen. Verändert nichts.",
    input_schema: { type: "object", properties: { post_id: { type: "string" } }, required: ["post_id"] },
    run: async (ctx, i) => {
      const [p] = await sql`SELECT * FROM social_posts WHERE id = ${i.post_id}`;
      if (!p) throw notFound("Beitrag nicht gefunden");
      await requireGuildPerm(ctx.userId, p.guild_id, P.VIEW_CHANNEL);
      return checkPost(p);
    },
  },
  {
    name: "publish_social_post",
    description: `VERÖFFENTLICHT einen Beitrag des Social-Planers sofort über die verbundenen Konnektoren (echte Beiträge auf den Plattformen!). Direkt möglich: ${API_PLATFORMS.join(", ")}. Instagram, Facebook, TikTok und YouTube gehen nur manuell. Fehlgeschlagene Versuche werden automatisch mit Wartezeit wiederholt. Erfordert die Bestätigung durch den Nutzer.`,
    input_schema: { type: "object", properties: { post_id: { type: "string" }, platforms: { type: "array", items: { type: "string" }, description: "nur diese Plattformen (Standard: alle direkt unterstützten des Beitrags)" } }, required: ["post_id"] },
    needsApproval: true,
    run: async (ctx, i) => ({ eingereiht: await queuePost(ctx.userId, i.post_id, i.platforms, "tool"), hinweis: "Der Versand läuft im Hintergrund – Status mit list_social_deliveries abfragen." }),
  },
  {
    name: "post_to_platform_now",
    description: "Legt einen Beitrag an und VERÖFFENTLICHT ihn sofort auf den genannten Plattformen (z. B. bluesky, mastodon, telegram, discord, linkedin, x, pinterest, wordpress). Echte Veröffentlichung – erfordert die Bestätigung durch den Nutzer.",
    input_schema: { type: "object", properties: { ...G, text: { type: "string" }, title: { type: "string", description: "Titel (WordPress/Pinterest)" }, platforms: { type: "array", items: { type: "string", enum: [...API_PLATFORMS] } }, media_file_ids: { type: "array", items: { type: "string" }, description: "Datei-IDs aus dem Server-Datenträger (optional)" } }, required: ["text", "platforms"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const pls = (i.platforms as string[]).filter(isApiPlatform);
      if (!pls.length) throw bad("Keine direkt unterstützte Plattform genannt");
      const media = i.media_file_ids?.length ? (await sql`SELECT id, name, mime, size::float8 AS size FROM files WHERE id IN ${sql(i.media_file_ids)} AND guild_id = ${gid} AND complete`) : [];
      const p: any = await createPost(ctx.userId, gid, { title: i.title ?? "", body: String(i.text), platforms: pls, status: "entwurf", media: media.map((m) => ({ id: m.id, name: m.name, mime: m.mime, size: m.size })) });
      return { post_id: p.id, eingereiht: await queuePost(ctx.userId, p.id, pls, "tool") };
    },
  },
  {
    name: "list_social_deliveries",
    description: "Zeigt den Zustellstatus eines Beitrags je Plattform (wartet, wird gesendet, gesendet, fehlgeschlagen) mit Fehlertext, Versuchen und Link sowie das Protokoll.",
    input_schema: { type: "object", properties: { post_id: { type: "string" } }, required: ["post_id"] },
    run: async (ctx, i) => {
      const [p] = await sql`SELECT id, guild_id FROM social_posts WHERE id = ${i.post_id}`;
      if (!p) throw notFound("Beitrag nicht gefunden");
      await requireGuildPerm(ctx.userId, p.guild_id, P.VIEW_CHANNEL);
      return { lieferungen: await listDeliveries(p.id), protokoll: await sql`SELECT platform, level, message, at FROM social_publish_log WHERE post_id = ${p.id} ORDER BY id DESC LIMIT 20` };
    },
  },
  {
    name: "retry_social_delivery",
    description: "Versucht eine fehlgeschlagene Lieferung (Beitrag × Plattform) erneut und sendet damit wirklich an die Plattform. Vorher prüfen, ob der Beitrag dort nicht doch erschienen ist. Erfordert Bestätigung.",
    input_schema: { type: "object", properties: { delivery_id: { type: "string" } }, required: ["delivery_id"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const [d] = await sql`SELECT * FROM social_deliveries WHERE id = ${i.delivery_id}`;
      if (!d) throw notFound("Lieferung nicht gefunden");
      await requireGuildPerm(ctx.userId, d.guild_id, P.MANAGE_DATA);
      if (!["failed", "canceled"].includes(d.status)) throw bad("Nur fehlgeschlagene Lieferungen lassen sich wiederholen");
      await sql`UPDATE social_deliveries SET status = 'queued', attempts = 0, next_attempt_at = now(), last_error = NULL, requested_by = ${ctx.userId}, trigger = 'tool', updated_at = now() WHERE id = ${d.id}`;
      return { ok: true };
    },
  },
  {
    name: "set_social_auto_publish",
    description: "Schaltet für einen FREIGEGEBENEN, geplanten Beitrag das automatische Veröffentlichen zum Planzeitpunkt ein oder aus. Einschalten bedeutet: Nexus veröffentlicht ohne weitere Rückfrage zur geplanten Zeit. Erfordert Bestätigung.",
    input_schema: { type: "object", properties: { post_id: { type: "string" }, enabled: { type: "boolean" } }, required: ["post_id", "enabled"] },
    needsApproval: true,
    run: async (ctx, i) => setAutoPublish(ctx.userId, i.post_id, !!i.enabled),
  },
  {
    name: "social_publish_log",
    description: "Liest das Veröffentlichungsprotokoll (Fehler, Wiederholungen, Erfolge) des Social-Planers. Optional nur Fehler.",
    input_schema: { type: "object", properties: { ...G, only_errors: { type: "boolean" }, limit: { type: "number" } } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      await requireGuildPerm(ctx.userId, gid, P.VIEW_CHANNEL);
      return sql`SELECT l.platform, l.level, l.message, l.at, p.title FROM social_publish_log l LEFT JOIN social_posts p ON p.id = l.post_id WHERE l.guild_id = ${gid}
        ${i.only_errors ? sql`AND l.level = 'error'` : sql``} ORDER BY l.id DESC LIMIT ${Math.min(Number(i.limit) || 30, 100)}`;
    },
  },
  {
    name: "list_hashtag_sets",
    description: "Listet die gespeicherten Hashtag-Sets des Social-Planers.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => { const gid = gidOf(ctx, i); await requireGuildPerm(ctx.userId, gid, P.VIEW_CHANNEL); return sql`SELECT id, name, tags FROM social_hashtag_sets WHERE guild_id = ${gid} ORDER BY name`; },
  },
  {
    name: "create_hashtag_set",
    description: "Legt ein Hashtag-Set (z. B. „Produktlaunch“) an. Hashtags mit oder ohne #.",
    input_schema: { type: "object", properties: { ...G, name: { type: "string" }, tags: { type: "array", items: { type: "string" } } }, required: ["name", "tags"] },
    run: async (ctx, i) => createHashtagSet(ctx.userId, gidOf(ctx, i), String(i.name), i.tags ?? []),
  },
  {
    name: "list_social_campaigns",
    description: "Listet Social-Kampagnen mit Zeitraum, Ziel und Beitragsstand (gesamt, geplant, veröffentlicht, offen).",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => listCampaigns(ctx.userId, gidOf(ctx, i)),
  },
  {
    name: "create_social_campaign",
    description: "Legt eine Social-Kampagne an. Beiträge gehören über ihr Feld „campaign“ (gleicher Name) dazu.",
    input_schema: { type: "object", properties: { ...G, name: { type: "string" }, starts_on: { type: "string", description: "YYYY-MM-DD" }, ends_on: { type: "string", description: "YYYY-MM-DD" }, goal: { type: "string" }, notes: { type: "string" } }, required: ["name"] },
    run: async (ctx, i) => createCampaign(ctx.userId, gidOf(ctx, i), { name: String(i.name), starts_on: i.starts_on ?? null, ends_on: i.ends_on ?? null, goal: i.goal, notes: i.notes }),
  },
  {
    name: "social_analytics",
    description: "Auswertung des Social-Planers (Beiträge je Status/Plattform, Zustellquote, Freigabedauer, beliebteste Zeiten, Hashtags). Enthält keine Reichweiten der Plattformen.",
    input_schema: { type: "object", properties: { ...G, days: { type: "number", description: "Zeitraum in Tagen (7–365, Standard 90)" } } },
    run: async (ctx, i) => analytics(ctx.userId, gidOf(ctx, i), Math.min(Math.max(Number(i.days) || 90, 7), 365)),
  },
  {
    name: "check_integration",
    description: "Prüft die Verbindung eines Konnektors (z. B. bluesky, mastodon, x, linkedin, telegram, discord, wordpress, stripe …): erneuert bei Bedarf das Token und macht einen leichten Testaufruf. Gibt Erfolg, Antwortzeit und Fehlertext zurück.",
    input_schema: { type: "object", properties: { ...G, provider: { type: "string" } }, required: ["provider"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const def = providerById.get(i.provider);
      if (!def) throw notFound("Unbekannter Anbieter");
      await requireGuildPerm(ctx.userId, gid, def.scope === "user" ? P.VIEW_CHANNEL : P.MANAGE_CONNECTORS);
      const c = await findConnection(gid, i.provider, def.scope === "user" ? ctx.userId : null);
      if (!c) return { ok: false, message: `${def.name} ist nicht verbunden` };
      return checkConnection(c);
    },
  },
  {
    name: "integration_log",
    description: "Liest den Verlauf der Konnektoren (Prüfungen, Token-Erneuerungen, Veröffentlichungen, Fehler). Optional nur für einen Anbieter oder nur Fehler.",
    input_schema: { type: "object", properties: { ...G, provider: { type: "string" }, only_errors: { type: "boolean" } } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      await requireGuildPerm(ctx.userId, gid, P.MANAGE_CONNECTORS);
      return sql`SELECT provider, kind, ok, message, ms, at FROM integration_log WHERE guild_id = ${gid} ${i.provider ? sql`AND provider = ${i.provider}` : sql``} ${i.only_errors ? sql`AND ok = false` : sql``} ORDER BY id DESC LIMIT 40`;
    },
  },
  {
    name: "send_connector_message",
    description: "SENDET eine Textnachricht über einen verbundenen Messenger-Konnektor in dessen eingestellten Kanal/Chat (telegram: Chat-/Kanal-ID, discord: Kanal-ID aus der Verbindung). Echter Versand – erfordert Bestätigung.",
    input_schema: { type: "object", properties: { ...G, provider: { type: "string", enum: ["telegram", "discord"] }, text: { type: "string" } }, required: ["provider", "text"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      await requireGuildPerm(ctx.userId, gid, P.MANAGE_CONNECTORS);
      if (!["telegram", "discord"].includes(i.provider)) throw bad("Nur telegram oder discord");
      const p: any = await createPost(ctx.userId, gid, { title: "Nachricht (Claude)", body: String(i.text), platforms: [i.provider], status: "entwurf" });
      return { post_id: p.id, eingereiht: await queuePost(ctx.userId, p.id, [i.provider], "tool") };
    },
  },
];
void PLATFORMS;
