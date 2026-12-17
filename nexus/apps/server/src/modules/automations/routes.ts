/** REST-Routen der Automationen. Alles außer dem öffentlichen Webhook-Empfang braucht Anmeldung + „Konnektoren & Automationen verwalten“. */
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { bad, forbid, notFound } from "../../lib/access.js";
import { sql } from "../../lib/db.js";
import { P, has } from "../../lib/perms.js";
import { guildPerms } from "../../lib/access.js";
import { hasAbo } from "../../lib/claudeAbo.js";
import { connectorTools } from "../../lib/connectors.js";
import { publicBase } from "../integrations/connections.js";
import {
  OPERATORS, ACTION_TYPES, TRIGGER_TYPES, DEAL_STAGES, TEMPLATES, MAX_ACTIONS, MAX_RULES, MAX_DEPTH, DEFAULT_MAX_PER_HOUR, MAX_WEBHOOK_BYTES, KEEP_RUNS,
  MAX_CLAUDE_STEPS, DEFAULT_MAX_PER_DAY, DEFAULT_CLAUDE_PER_HOUR, DEFAULT_CLAUDE_PER_DAY,
  fieldsFor, sampleEvent, evalConditions, parseCron, nextSchedule, type TriggerType, triggerSchema,
} from "./logic.js";
import * as svc from "./service.js";
import * as drafts from "./drafts.js";
import { executeAutomation } from "./engine.js";
import { emitFlowEvent, startAutomations, tick, processQueue } from "./triggers.js";

const hookUrl = (base: string, fid: string, t: string) => `${base}/api/flow-hooks/${fid}/${t}`;

export async function routes(app: FastifyInstance) {
  const stop = startAutomations();
  app.addHook("onClose", async () => { stop?.(); });

  // ------------------------------------------------------------ Verzeichnis
  app.get("/api/guilds/:gid/flows", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await guildPerms(uid, gid);
    if (!has(perms, P.MANAGE_CONNECTORS)) return { canManage: false, items: [] };
    return { canManage: true, items: await svc.list(gid, uid) };
  });

  app.get("/api/guilds/:gid/flows/meta", async (req) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const perms = await svc.requireManage(uid, gid);
    const tools = await connectorTools(gid).catch(() => []);
    const projects = await sql`SELECT id, name FROM projects WHERE guild_id = ${gid} ORDER BY name LIMIT 200`;
    const forms = await sql`SELECT id, name FROM forms WHERE guild_id = ${gid} ORDER BY name LIMIT 100`.catch(() => []);
    return {
      triggers: TRIGGER_TYPES.map((type) => ({ type, fields: fieldsFor(type as TriggerType) })),
      operators: OPERATORS, actionTypes: ACTION_TYPES, dealStages: DEAL_STAGES, templates: TEMPLATES, projects, forms,
      limits: { maxActions: MAX_ACTIONS, maxRules: MAX_RULES, maxDepth: MAX_DEPTH, defaultPerHour: DEFAULT_MAX_PER_HOUR, keepRuns: KEEP_RUNS, maxClaudeSteps: MAX_CLAUDE_STEPS,
        defaultPerDay: DEFAULT_MAX_PER_DAY, defaultClaudePerHour: DEFAULT_CLAUDE_PER_HOUR, defaultClaudePerDay: DEFAULT_CLAUDE_PER_DAY },
      myClaudeConsents: await svc.countClaudeConsents(uid), pendingDrafts: await drafts.pendingCount(uid, gid),
      connectorTools: tools.map((t) => ({ name: t.name, description: t.description, needsApproval: !!t.needsApproval })),
      hasAbo: await hasAbo(uid).catch(() => false), canUseClaude: has(perms, P.USE_CLAUDE), canModerate: svc.canModerate(perms), me: uid,
    };
  });

  app.post("/api/guilds/:gid/flows", async (req, reply) => {
    const uid = await requireUser(req);
    const { gid } = req.params as any;
    const row = await svc.create(gid, uid, req.body);
    reply.code(201);
    return svc.serialize(row, uid, { detail: true });
  });

  /** Cron-Vorschau: gültig? nächste Läufe. */
  app.post("/api/guilds/:gid/flows/preview-schedule", async (req) => {
    const uid = await requireUser(req);
    await svc.requireManage(uid, (req.params as any).gid);
    const t = triggerSchema.parse(req.body);
    if (t.type !== "schedule") throw bad("Kein Zeitplan");
    const out: string[] = [];
    let from = new Date();
    for (let i = 0; i < 5; i++) { const n = nextSchedule(t, from); if (!n) break; out.push(n.toISOString()); from = n; }
    return { valid: t.mode !== "cron" || !!parseCron(t.cron), next: out };
  });

  /** Zeitbasierte Auslöser sofort prüfen und die Ereignis-Warteschlange leeren (sonst passiert das alle 2 s bzw. 20 s von selbst). */
  app.post("/api/guilds/:gid/flows/run-due", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req) => {
    const uid = await requireUser(req);
    await svc.requireManage(uid, (req.params as any).gid);
    await tick();
    for (let i = 0; i < 5 && (await processQueue()) > 0; i++) { /* Ketten bis Tiefe 3 zu Ende laufen lassen */ }
    return { ok: true };
  });

  // ------------------------------------------------------------ Einzelne Automation
  const load = async (req: any) => {
    const uid = await requireUser(req);
    const row = await svc.getRow(req.params.fid);
    const perms = await svc.requireManage(uid, row.guild_id);
    return { uid, row, perms };
  };

  app.get("/api/flows/:fid", async (req) => { const { uid, row } = await load(req); return svc.serialize(row, uid, { detail: true }); });
  app.patch("/api/flows/:fid", async (req) => {
    const uid = await requireUser(req);
    const row = await svc.update((req.params as any).fid, uid, req.body);
    return svc.serialize(row, uid, { detail: true });
  });
  app.delete("/api/flows/:fid", async (req) => { const uid = await requireUser(req); await svc.remove((req.params as any).fid, uid); return { ok: true }; });
  app.post("/api/flows/:fid/enabled", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ enabled: z.boolean() }).parse(req.body);
    return svc.serialize(await svc.setEnabled((req.params as any).fid, uid, b.enabled), uid, { detail: true });
  });
  app.post("/api/flows/:fid/duplicate", async (req, reply) => {
    const uid = await requireUser(req);
    const b = z.object({ name: z.string().trim().min(1).max(80).optional() }).parse(req.body ?? {});
    const row = await svc.duplicate((req.params as any).fid, uid, b.name);
    reply.code(201);
    return svc.serialize(row, uid, { detail: true });
  });
  app.post("/api/flows/:fid/takeover", async (req) => { const uid = await requireUser(req); return svc.serialize(await svc.takeOver((req.params as any).fid, uid), uid, { detail: true }); });

  // ------------------------------------------------------------ Claude-Einwilligung (Abo der Besitzerin/des Besitzers)
  app.post("/api/flows/:fid/claude-consent", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ consent: z.boolean() }).parse(req.body);
    return svc.serialize(await svc.setClaudeConsent((req.params as any).fid, uid, b.consent), uid, { detail: true });
  });
  /** Alle eigenen Einwilligungen in allen Servern widerrufen (pausiert die betroffenen Automationen). */
  app.post("/api/me/flows/claude-revoke", async (req) => { const uid = await requireUser(req); return { revoked: await svc.revokeAllClaudeConsents(uid) }; });

  // ------------------------------------------------------------ Entwürfe von Claude (Freigabe)
  app.get("/api/guilds/:gid/flow-drafts", async (req) => {
    const uid = await requireUser(req);
    const q = z.object({ status: z.enum(["pending", "done", "all"]).optional() }).parse(req.query);
    return drafts.listDrafts(uid, (req.params as any).gid, q.status ?? "pending");
  });
  app.patch("/api/flow-drafts/:did", async (req) => {
    const uid = await requireUser(req);
    const b = z.object({ title: z.string().max(200).optional(), body: z.string().max(drafts.MAX_BODY).optional() }).parse(req.body ?? {});
    return drafts.editDraft(uid, (req.params as any).did, b);
  });
  app.post("/api/flow-drafts/:did/approve", async (req) => { const uid = await requireUser(req); return drafts.approveDraft(uid, (req.params as any).did); });
  app.post("/api/flow-drafts/:did/reject", async (req) => { const uid = await requireUser(req); return drafts.rejectDraft(uid, (req.params as any).did); });

  // ------------------------------------------------------------ Protokoll
  app.get("/api/flows/:fid/runs", async (req) => {
    const { row } = await load(req);
    const q = z.object({ limit: z.coerce.number().int().min(1).max(100).optional(), before: z.string().max(40).optional(), status: z.enum(["all", "ok", "error", "skipped", "limited", "blocked"]).optional() }).parse(req.query);
    return svc.listRuns(row.id, q);
  });
  app.delete("/api/flows/:fid/runs", async (req) => {
    const { uid, row } = await load(req);
    if (row.owner_id !== uid && !svc.canModerate(await guildPerms(uid, row.guild_id))) throw forbid();
    await svc.clearRuns(row.id);
    svc.changed(row.guild_id, { id: row.id });
    return { ok: true };
  });

  // ------------------------------------------------------------ Testlauf (Beispieldaten; standardmäßig ohne Wirkung)
  app.post("/api/flows/:fid/test", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
    const { uid, row } = await load(req);
    if (row.owner_id !== uid) throw forbid("Nur die Besitzerin oder der Besitzer darf testen – der Lauf nutzt deren Rechte");
    const b = z.object({ sample: z.record(z.string(), z.unknown()).optional(), live: z.boolean().default(false) }).parse(req.body ?? {});
    if (b.sample && JSON.stringify(b.sample).length > 16_000) throw bad("Beispieldaten zu groß (max. 16 KB)");
    const payload = b.sample ?? sampleEvent(row.trigger.type as TriggerType);
    const base = { guild: { name: "" }, owner: { name: "" }, now: { date: "", time: "" } };
    const res = await executeAutomation(row, { type: row.trigger.type, payload: { ...base, ...payload }, depth: 0, chain: [] }, { test: true, dry: !b.live });
    return { ...res, dry: !b.live, sample: payload };
  });
  app.get("/api/flows/:fid/sample", async (req) => { const { row } = await load(req); return sampleEvent(row.trigger.type as TriggerType); });

  // ------------------------------------------------------------ Webhook-URL (versiegelt gespeichert; nur Besitzer sieht sie)
  app.get("/api/flows/:fid/webhook", async (req) => {
    const { uid, row } = await load(req);
    if (row.owner_id !== uid) throw forbid("Nur die Besitzerin oder der Besitzer sieht die Webhook-URL");
    const t = svc.webhookToken(row);
    if (!t) throw notFound("Kein Webhook-Auslöser");
    return { url: hookUrl(publicBase(req), row.id, t) };
  });
  app.post("/api/flows/:fid/webhook/rotate", async (req) => {
    const uid = await requireUser(req);
    const fid = (req.params as any).fid;
    const t = await svc.rotateWebhook(fid, uid);
    return { url: hookUrl(publicBase(req), fid, t) };
  });

  // ------------------------------------------------------------ Öffentlicher Webhook-Empfang
  await app.register(async (sub) => {
    sub.removeAllContentTypeParsers();
    sub.addContentTypeParser("*", { parseAs: "buffer", bodyLimit: MAX_WEBHOOK_BYTES }, (_req, body, done) => done(null, body));
    const receive = async (req: any, reply: FastifyReply) => {
      const fid = String(req.params.fid ?? ""), tok = String(req.params.token ?? "");
      const [row] = await sql`SELECT * FROM flow_automations WHERE id = ${fid}`;
      // gleiche Antwort bei unbekannt/falsches Token/pausiert – verrät nichts
      if (!row || !row.enabled || row.trigger?.type !== "webhook" || !svc.webhookTokenOk(row as any, tok)) return reply.code(404).send({ error: "Unbekannter oder deaktivierter Webhook" });
      const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body ?? "");
      let body: unknown = {};
      const ct = String(req.headers["content-type"] ?? "");
      if (raw.trim()) {
        if (/json/i.test(ct) || /^[\[{]/.test(raw.trim())) { try { body = JSON.parse(raw); } catch { return reply.code(400).send({ error: "Ungültiges JSON" }); } }
        else if (/x-www-form-urlencoded/i.test(ct)) body = Object.fromEntries(new URLSearchParams(raw));
        else body = { text: raw.slice(0, 8000) };
      }
      await emitFlowEvent({ guildId: row.guild_id, type: "webhook", targetId: row.id, payload: { webhook: { body, query: req.query ?? {} } } });
      return reply.code(202).send({ ok: true });
    };
    const limit = { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } };
    sub.post("/api/flow-hooks/:fid/:token", limit, receive);
    sub.get("/api/flow-hooks/:fid/:token", limit, async (req: any, reply) => {
      const [row] = await sql`SELECT * FROM flow_automations WHERE id = ${String(req.params.fid)}`;
      const ok = !!row?.enabled && row.trigger?.type === "webhook" && svc.webhookTokenOk(row as any, String(req.params.token));
      return reply.code(ok ? 200 : 404).send(ok ? { ok: true, hint: "Nexus-Automation – Ereignisse bitte per POST senden" } : { error: "Unbekannter oder deaktivierter Webhook" });
    });
  });
}
