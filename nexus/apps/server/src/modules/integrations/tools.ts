/** Claude-Werkzeuge: Social-Planer + Konnektoren-Übersicht. */
import type { ToolDef } from "../../lib/tools.js";
import { sql } from "../../lib/db.js";
import { P, has } from "../../lib/perms.js";
import { requireGuildPerm, bad } from "../../lib/access.js";
import { PROVIDERS } from "./providers.js";
import { createPost, listPosts, postInput, PLATFORMS, STATUSES, LIMITS, countChars } from "./social.js";
import { toolsPlus } from "./toolsPlus.js";

const gidOf = (ctx: { guildId?: string }, i: any) => { const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };

export const tools: ToolDef[] = [
  {
    name: "list_social_posts",
    description: "Listet geplante und entworfene Social-Media-Beiträge des Social-Planers (Titel, Text, Plattformen, Status, Planzeitpunkt). Optional nach Zeitraum oder Status filtern.",
    input_schema: { type: "object", properties: {
      guild_id: { type: "string", description: "Server-ID (optional, Standard: aktueller Server)" },
      from: { type: "string", description: "ab Zeitpunkt (ISO 8601), optional" },
      to: { type: "string", description: "bis Zeitpunkt (ISO 8601, exklusiv), optional" },
      status: { type: "string", enum: [...STATUSES], description: "Status-Filter, optional" },
    } },
    run: async (ctx, i) => {
      const rows = await listPosts(ctx.userId, gidOf(ctx, i), { from: i.from, to: i.to, status: i.status, limit: 200 });
      return rows.map((p: any) => ({ id: p.id, title: p.title, body: p.body.slice(0, 500), variants: p.variants, platforms: p.platforms, status: p.status,
        scheduled_at: p.scheduled_at, campaign: p.campaign, tags: p.tags, assignee_id: p.assignee_id, published_urls: p.published_urls }));
    },
  },
  {
    name: "create_social_post",
    description: `Legt im Social-Planer einen Beitrag als Entwurf an (wird NICHT veröffentlicht). Für jede Plattform kann ein eigener Text in "variants" stehen (Schlüssel: ${PLATFORMS.join(", ")}). Zeichenlimits: X 280, Bluesky 300, Mastodon 500, Instagram 2200, TikTok 2200, Discord 2000, LinkedIn 3000, Telegram 4096, YouTube-Titel 100. Hashtags direkt in den Text schreiben.`,
    input_schema: { type: "object", properties: {
      guild_id: { type: "string", description: "Server-ID (optional)" },
      title: { type: "string", description: "Interner Titel / Arbeitstitel" },
      body: { type: "string", description: "Haupttext (für alle Plattformen ohne eigene Variante)" },
      platforms: { type: "array", items: { type: "string", enum: [...PLATFORMS] }, description: "Zielplattformen" },
      variants: { type: "object", description: "Optional: Text je Plattform, z. B. {\"x\": \"kurz\", \"linkedin\": \"lang\"}" },
      scheduled_at: { type: "string", description: "Geplanter Zeitpunkt (ISO 8601 mit Zeitzone), optional" },
      campaign: { type: "string", description: "Kampagne, optional" },
      tags: { type: "array", items: { type: "string" }, description: "Interne Schlagwörter, optional" },
      notes: { type: "string", description: "Notizen für das Team, optional" },
    }, required: ["platforms"] },
    run: async (ctx, i) => {
      const b = postInput.parse({ title: i.title, body: i.body ?? "", platforms: i.platforms, variants: i.variants, scheduled_at: i.scheduled_at ?? null, campaign: i.campaign, tags: i.tags, notes: i.notes, status: "entwurf" });
      const p: any = await createPost(ctx.userId, gidOf(ctx, i), b);
      const warnings = (p.platforms as string[]).flatMap((pl) => {
        const text = String(p.variants?.[pl] ?? (pl === "youtube" ? p.title || p.body : p.body));
        const n = countChars(text, pl);
        return n > LIMITS[pl] ? [`${pl}: ${n}/${LIMITS[pl]} Zeichen – zu lang`] : [];
      });
      return { id: p.id, status: p.status, scheduled_at: p.scheduled_at, warnings };
    },
  },
  {
    name: "list_integrations",
    description: "Zeigt, welche externen Dienste (Stripe, Shopify, Google, Spotify, Webhooks …) im Server verbunden oder eingerichtet sind. Gibt keine Geheimnisse zurück.",
    input_schema: { type: "object", properties: { guild_id: { type: "string", description: "Server-ID (optional)" } } },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const perms = await requireGuildPerm(ctx.userId, gid, P.VIEW_CHANNEL);
      const conns = await sql`SELECT provider, kind, status, account->>'name' AS account, user_id, expires_at, last_error FROM integration_connections WHERE guild_id = ${gid} AND (user_id IS NULL OR user_id = ${ctx.userId})`;
      const apps = await sql`SELECT provider FROM integration_apps WHERE guild_id = ${gid}`;
      const hooks = await sql`SELECT provider, name, enabled, last_event_at FROM integration_hooks WHERE guild_id = ${gid}`;
      const legacy = has(perms, P.MANAGE_CONNECTORS) ? await sql`SELECT kind, name FROM connectors WHERE guild_id = ${gid}` : [];
      return {
        verbunden: conns.map((c) => ({ anbieter: PROVIDERS.find((p) => p.id === c.provider)?.name ?? c.provider, art: c.kind, status: c.status, konto: c.account, persoenlich: !!c.user_id, fehler: c.last_error ?? undefined })),
        app_zugangsdaten_hinterlegt: apps.map((a) => a.provider),
        eingehende_webhooks: hooks.map((h) => ({ anbieter: h.provider, name: h.name, aktiv: h.enabled, letztes_ereignis: h.last_event_at })),
        mcp_und_weitere: legacy,
        verfuegbare_anbieter: PROVIDERS.map((p) => `${p.name} (${p.category})`),
      };
    },
  },
  ...toolsPlus,
];
