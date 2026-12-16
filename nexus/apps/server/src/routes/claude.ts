import { hasBridge, bridgeInfo } from "../lib/bridge.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../lib/db.js";
import { id, token } from "../lib/ids.js";
import { requireUser } from "../lib/auth.js";
import { P, has } from "../lib/perms.js";
import { requireGuildPerm, guildPerms, requireChannelPerm, forbid, notFound, bad, audit } from "../lib/access.js";
import { saveConnector, listConnectors, testMcp, fireWebhooks } from "../lib/connectors.js";
import { createMessage, getMessage, onMessage } from "../lib/messages.js";
import { emitToChannel } from "../lib/realtime.js";
import { runAgent } from "../lib/agent.js";
import { toolByName } from "../lib/tools.js";
import { connectorTools } from "../lib/connectors.js";
import { CLAUDE_ID } from "../lib/claudeUser.js";
import { seal, unseal, safeEqual } from "../lib/crypto.js";
import { sealLegacySecrets } from "../lib/secretsAtRest.js";
import claudeAboRoutes from "./claudeAbo.js";

const trigger = z.discriminatedUnion("type", [
  z.object({ type: z.literal("interval"), minutes: z.number().int().min(5).max(10080) }),
  z.object({ type: z.literal("daily"), time: z.string().regex(/^\d{2}:\d{2}$/), tz: z.string().default("Europe/Berlin") }),
  z.object({ type: z.literal("message"), channelId: z.string(), contains: z.string().optional() }),
  z.object({ type: z.literal("webhook") }),
]);

export default async function claudeRoutes(app: FastifyInstance) {
  sealLegacySecrets().catch((e) => console.error("[secrets] Altbestand verschlüsseln fehlgeschlagen:", (e as Error).message));
  // Claude über das eigene Abo (Einstellungen, Abbrechen, Neuer Chat)
  await app.register(claudeAboRoutes);
  // --- connectors
  app.get("/api/guilds/:gid/connectors", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    return listConnectors(gid);
  });
  app.post("/api/guilds/:gid/connectors", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const b = z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("mcp"), name: z.string().min(1).max(40), url: z.string().url(), headers: z.record(z.string(), z.string()).optional(), requireApproval: z.boolean().default(false) }),
      z.object({ kind: z.literal("anthropic"), name: z.string().default("Anthropic"), apiKey: z.string().min(10), model: z.string().optional() }),
      z.object({ kind: z.literal("webhook_out"), name: z.string().min(1).max(40), url: z.string().url(), events: z.array(z.string()).min(1), secret: z.string().optional() }),
    ]).parse(req.body);
    let tools: string[] | undefined;
    if (b.kind === "mcp") {
      try { tools = await testMcp({ url: b.url, headers: b.headers }); }
      catch (e) { throw bad(`MCP-Server nicht erreichbar: ${(e as Error).message}`); }
    }
    const [existing] = b.kind === "anthropic" ? await sql`SELECT id FROM connectors WHERE guild_id = ${gid} AND kind = 'anthropic'` : [];
    const cid = existing?.id ?? id();
    const { kind, name, ...cfg } = b as any;
    await saveConnector(cid, gid, kind, name, cfg);
    await audit(gid, uid, "connector.save", cid, { kind, name });
    return { id: cid, tools };
  });
  app.delete("/api/guilds/:gid/connectors/:cid", async (req) => {
    const uid = await requireUser(req);
    const { gid, cid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    await sql`DELETE FROM connectors WHERE id = ${cid} AND guild_id = ${gid}`;
    await audit(gid, uid, "connector.delete", cid);
    return { ok: true };
  });
  app.get("/api/guilds/:gid/claude-tools", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await guildPerms(uid, gid);
    const ct = await connectorTools(gid);
    return [...toolByName.values(), ...ct].map((t) => ({ name: t.name, description: t.description, needsApproval: !!t.needsApproval }));
  });

  // --- Claude-Brücke (eigenes Abo) – Status für die Einstellungen
  app.get("/api/me/bridge", async (req) => {
    const uid = await requireUser(req);
    return { online: hasBridge(uid), info: bridgeInfo(uid) };
  });

  // --- approvals
  app.post("/api/approvals/:aid", async (req) => {
    const uid = await requireUser(req);
    const { aid } = req.params as any;
    const { approve } = z.object({ approve: z.boolean() }).parse(req.body);
    const [a] = await sql`SELECT * FROM approvals WHERE id = ${aid}`;
    if (!a) throw notFound();
    if (a.state !== "pending") throw bad("Schon entschieden");
    const perms = a.guild_id ? await guildPerms(uid, a.guild_id) : 0;
    if (a.requested_by !== uid && !has(perms, P.MANAGE_GUILD)) throw forbid("Nur der Anfragende oder ein Admin kann freigeben");
    await sql`UPDATE approvals SET state = ${approve ? "approved" : "denied"} WHERE id = ${aid}`;
    const [m] = await sql`SELECT id FROM messages WHERE kind = 'approval' AND data->>'approvalId' = ${aid}`;
    if (m) {
      await sql`UPDATE messages SET data = data || ${sql.json({ state: approve ? "approved" : "denied", decidedBy: uid } as any)} WHERE id = ${m.id}`;
      emitToChannel(a.channel_id, "message:update", await getMessage(m.id));
    }
    if (!approve) return { ok: true };
    const ctx = { userId: uid, actorId: CLAUDE_ID, guildId: a.guild_id || undefined, channelId: a.channel_id, viaAgent: true };
    let tool = toolByName.get(a.tool);
    if (!tool && a.guild_id) tool = (await connectorTools(a.guild_id)).find((t) => t.name === a.tool);
    try {
      if (!tool) throw new Error("Werkzeug nicht mehr verfügbar");
      const out = await tool.run(ctx, a.input);
      await createMessage({ channelId: a.channel_id, authorId: CLAUDE_ID, content: `✅ Freigegeben und ausgeführt: **${a.tool}**\n\`\`\`json\n${JSON.stringify(out, null, 2).slice(0, 1500)}\n\`\`\`` });
    } catch (e) {
      await createMessage({ channelId: a.channel_id, authorId: CLAUDE_ID, content: `⚠️ ${a.tool} fehlgeschlagen: ${(e as Error).message}` });
    }
    return { ok: true };
  });

  // --- automations (Claude works on a schedule, on new messages or via webhook)
  app.get("/api/guilds/:gid/automations", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    return (await sql`SELECT * FROM automations WHERE guild_id = ${gid} ORDER BY name`).map((a) => ({ ...a, token: unseal(a.token) }));
  });
  app.post("/api/guilds/:gid/automations", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    await requireGuildPerm(uid, gid, P.MANAGE_CONNECTORS);
    const b = z.object({ name: z.string().min(1).max(80), channelId: z.string(), trigger, prompt: z.string().min(1).max(8000), enabled: z.boolean().default(true) }).parse(req.body);
    await requireChannelPerm(uid, b.channelId, P.SEND_MESSAGES);
    const aid = id();
    await sql`INSERT INTO automations (id, guild_id, channel_id, name, trigger, prompt, token, enabled) VALUES (${aid}, ${gid}, ${b.channelId}, ${b.name},
      ${sql.json(b.trigger as any)}, ${b.prompt}, ${seal(token(24))}, ${b.enabled})`;
    await sql`UPDATE automations SET trigger = trigger || ${sql.json({ ownerId: uid } as any)} WHERE id = ${aid}`;
    return { id: aid };
  });
  app.patch("/api/automations/:aid", async (req) => {
    const uid = await requireUser(req);
    const [a] = await sql`SELECT * FROM automations WHERE id = ${(req.params as any).aid}`;
    if (!a) throw notFound();
    await requireGuildPerm(uid, a.guild_id, P.MANAGE_CONNECTORS);
    const b = z.object({ enabled: z.boolean().optional(), prompt: z.string().max(8000).optional(), name: z.string().max(80).optional() }).parse(req.body);
    await sql`UPDATE automations SET enabled = ${b.enabled ?? a.enabled}, prompt = ${b.prompt ?? a.prompt}, name = ${b.name ?? a.name} WHERE id = ${a.id}`;
    return { ok: true };
  });
  app.delete("/api/automations/:aid", async (req) => {
    const uid = await requireUser(req);
    const [a] = await sql`SELECT * FROM automations WHERE id = ${(req.params as any).aid}`;
    if (!a) throw notFound();
    await requireGuildPerm(uid, a.guild_id, P.MANAGE_CONNECTORS);
    await sql`DELETE FROM automations WHERE id = ${a.id}`;
    return { ok: true };
  });
  app.post("/api/automations/:aid/run", async (req) => {
    const uid = await requireUser(req);
    const [a] = await sql`SELECT * FROM automations WHERE id = ${(req.params as any).aid}`;
    if (!a) throw notFound();
    await requireGuildPerm(uid, a.guild_id, P.MANAGE_CONNECTORS);
    runAutomation(a, "manuell gestartet");
    return { ok: true };
  });
  /** Public trigger URL for external systems (Shopify, Stripe, Zapier, n8n …). */
  app.post("/api/hooks/automation/:aid/:token", async (req) => {
    const { aid, token: t } = req.params as any;
    const [a] = await sql`SELECT * FROM automations WHERE id = ${aid} AND enabled`;
    if (!a || !safeEqual(unseal(a.token), String(t))) throw notFound();
    runAutomation(a, `Webhook-Daten:\n${JSON.stringify(req.body ?? {}, null, 2).slice(0, 20000)}`);
    return { ok: true };
  });

  // --- incoming message webhooks (post into a channel from scripts / other apps)
  app.get("/api/channels/:cid/webhooks", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.MANAGE_CHANNELS);
    return (await sql`SELECT * FROM webhooks WHERE channel_id = ${cid}`).map((w) => ({ ...w, token: unseal(w.token) }));
  });
  app.post("/api/channels/:cid/webhooks", async (req) => {
    const uid = await requireUser(req);
    const { cid } = req.params as any;
    await requireChannelPerm(uid, cid, P.MANAGE_CHANNELS);
    const b = z.object({ name: z.string().min(1).max(80) }).parse(req.body);
    const wid = id(), t = token(24);
    await sql`INSERT INTO webhooks (id, channel_id, name, token) VALUES (${wid}, ${cid}, ${b.name}, ${seal(t)})`;
    return { id: wid, token: t, url: `/api/webhooks/${wid}/${t}` };
  });
  app.delete("/api/webhooks/:wid", async (req) => {
    const uid = await requireUser(req);
    const [w] = await sql`SELECT * FROM webhooks WHERE id = ${(req.params as any).wid}`;
    if (!w) throw notFound();
    await requireChannelPerm(uid, w.channel_id, P.MANAGE_CHANNELS);
    await sql`DELETE FROM webhooks WHERE id = ${w.id}`;
    return { ok: true };
  });
  app.post("/api/webhooks/:wid/:token", async (req) => {
    const { wid, token: t } = req.params as any;
    const [w] = await sql`SELECT * FROM webhooks WHERE id = ${wid}`;
    if (!w || !safeEqual(unseal(w.token), String(t))) throw notFound();
    const b = z.object({ content: z.string().min(1).max(4000), username: z.string().max(80).optional() }).parse(req.body);
    const botId = `wh_${w.id}`;
    await sql`INSERT INTO users (id, username, display_name, is_bot) VALUES (${botId}, ${botId}, ${b.username ?? w.name}, true)
      ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name`;
    const m = await createMessage({ channelId: w.channel_id, authorId: botId, content: b.content, kind: "default", data: { webhook: true } });
    return { id: m.id };
  });
}

export async function runAutomation(a: any, event: string) {
  await sql`UPDATE automations SET last_run_at = now() WHERE id = ${a.id}`;
  const owner = a.trigger.ownerId;
  if (!owner) return;
  await createMessage({ channelId: a.channel_id, authorId: CLAUDE_ID, content: `⚙️ Automation **${a.name}** läuft …`, kind: "system" });
  runAgent({ channelId: a.channel_id, userId: owner, guildId: a.guild_id, instruction: `${a.prompt}\n\nAuslöser: ${event}` });
}

/** Scheduler tick (every minute) + message-trigger hook + outgoing webhooks. */
export function startAutomations() {
  setInterval(async () => {
    const autos = await sql`SELECT * FROM automations WHERE enabled AND trigger->>'type' IN ('interval', 'daily')`;
    const now = new Date();
    for (const a of autos) {
      const last = a.last_run_at ? new Date(a.last_run_at) : null;
      if (a.trigger.type === "interval") {
        if (!last || now.getTime() - last.getTime() >= a.trigger.minutes * 60_000) runAutomation(a, `Zeitplan (alle ${a.trigger.minutes} Min.)`);
      } else {
        const hm = new Intl.DateTimeFormat("de-DE", { timeZone: a.trigger.tz ?? "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(now);
        if (hm === a.trigger.time && (!last || now.getTime() - last.getTime() > 120_000)) runAutomation(a, `Täglich ${a.trigger.time}`);
      }
    }
  }, 60_000);

  onMessage(async (msg, channel) => {
    if (!channel.guild_id) return;
    fireWebhooks(channel.guild_id, "message.create", { channelId: channel.id, id: msg.id, author: msg.author?.display_name, content: msg.content });
    if (msg.author?.is_bot) return;
    const autos = await sql`SELECT * FROM automations WHERE enabled AND guild_id = ${channel.guild_id} AND trigger->>'type' = 'message' AND trigger->>'channelId' = ${channel.id}`;
    for (const a of autos) {
      if (a.trigger.contains && !msg.content.toLowerCase().includes(String(a.trigger.contains).toLowerCase())) continue;
      runAutomation(a, `Neue Nachricht von ${msg.author?.display_name} in #${channel.id}: ${msg.content}`);
    }
  });
}
