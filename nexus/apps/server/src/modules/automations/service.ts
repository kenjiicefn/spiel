/** Datenbank-Zugriff, Validierung und Serialisierung der Automationen. Geheimnisse (Header-Werte, Ziel-URL, Webhook-Token) liegen versiegelt in der Datenbank. */
import { sql } from "../../lib/db.js";
import { id, token } from "../../lib/ids.js";
import { seal, unseal, isSealed, safeEqual } from "../../lib/crypto.js";
import { guildPerms, forbid, notFound, bad, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { emitToGuild } from "../../lib/realtime.js";
import { audit } from "../../lib/access.js";
import {
  automationInput, nextSchedule, fieldsFor, type Action, type AutomationInput, type Trigger, type TriggerType,
} from "./logic.js";

export const MASK = "••••••";
export const changed = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "automations", ...extra });

export interface FlowRow {
  id: string; guild_id: string; owner_id: string; name: string; description: string; enabled: boolean; trigger: Trigger; conditions: any; actions: any[];
  max_per_hour: number; webhook_token: string | null; template_id: string | null; paused_reason: string | null; armed_at: Date; last_scheduled_at: Date | null;
  run_count: number; error_count: number; last_run_at: Date | null; last_status: string | null; last_error: string | null; created_at: Date; updated_at: Date;
}

// ------------------------------------------------------------------ Rechte
/** Anlegen/Bearbeiten/Ansehen: „Konnektoren & Automationen verwalten“ (oder Server-Besitz/Administrator). */
export async function requireManage(uid: string, gid: string): Promise<number> {
  const p = await guildPerms(uid, gid);
  if (!has(p, P.MANAGE_CONNECTORS)) throw forbid("Du brauchst das Recht „Konnektoren & Automationen verwalten“");
  return p;
}
export const canModerate = (perms: number) => has(perms, P.MANAGE_GUILD);

export async function getRow(fid: string): Promise<FlowRow> {
  const [r] = await sql`SELECT * FROM flow_automations WHERE id = ${fid}`;
  if (!r) throw notFound("Automation nicht gefunden");
  return r as unknown as FlowRow;
}

// ------------------------------------------------------------------ Geheimnisse in Aktionen
/** Versiegelt die URL und Header-Werte der HTTP-Aktionen. Ein unverändertes Maskenzeichen übernimmt den alten Wert. */
export function sealActions(next: Action[], prev: Action[] = []): any[] {
  return next.map((a) => {
    if (a.type !== "http") return a;
    const old = prev.find((p) => p.id === a.id && p.type === "http") as Extract<Action, { type: "http" }> | undefined;
    const headers = a.headers.map((h) => {
      if (h.value === MASK) {
        const o = old?.headers.find((x) => x.name.toLowerCase() === h.name.toLowerCase());
        if (!o) throw bad(`Header „${h.name}“: Wert fehlt`);
        return { name: h.name, value: o.value };   // schon versiegelt
      }
      return { name: h.name, value: seal(h.value) };
    });
    const url = a.url === MASK ? (old?.url ?? "") : isSealed(a.url) ? a.url : seal(a.url);
    return { ...a, url, headers };
  });
}
export function unsealActions(actions: any[]): Action[] {
  return actions.map((a) => a.type === "http" ? { ...a, url: unseal(a.url), headers: (a.headers ?? []).map((h: any) => ({ name: h.name, value: unseal(h.value) })) } : a);
}
/** Für die Oberfläche: Header immer maskiert, URL nur für die Besitzerin/den Besitzer. */
export function publicActions(actions: any[], showUrl: boolean): any[] {
  return actions.map((a) => a.type === "http" ? { ...a, url: showUrl ? unseal(a.url) : MASK, headers: (a.headers ?? []).map((h: any) => ({ name: h.name, value: MASK })) } : a);
}

// ------------------------------------------------------------------ Prüfung beim Speichern (früh und verständlich scheitern)
const TEXT_CHANNEL_TYPES = new Set(["text", "claude"]);
async function checkChannel(owner: string, gid: string, channelId: string, bit: number, label: string) {
  const { perms, channel } = await channelPerms(owner, channelId).catch(() => { throw bad(`${label}: Kanal nicht gefunden`); });
  if (!channel || channel.guild_id !== gid) throw bad(`${label}: Kanal gehört nicht zu diesem Server`);
  if (!TEXT_CHANNEL_TYPES.has(channel.type)) throw bad(`${label}: Bitte einen Text-Kanal wählen`);
  if (!has(perms, P.VIEW_CHANNEL) || !has(perms, bit)) throw forbid(`${label}: Dazu hast du in #${channel.name} keine Berechtigung`);
}

export async function validateDefinition(gid: string, owner: string, def: AutomationInput) {
  const perms = await guildPerms(owner, gid);
  const roots = new Set(fieldsFor(def.trigger.type as TriggerType).map((f) => f.path.split(".")[0]));
  if (def.trigger.type === "message" && def.trigger.channelId) await checkChannel(owner, gid, def.trigger.channelId, P.VIEW_CHANNEL, "Auslöser");
  if ((def.trigger.type === "task.created" || def.trigger.type === "task.done") && def.trigger.projectId) {
    const [p] = await sql`SELECT 1 FROM projects WHERE id = ${def.trigger.projectId} AND guild_id = ${gid}`;
    if (!p) throw bad("Auslöser: Projekt nicht gefunden");
  }
  for (const r of def.conditions.rules) {
    if (!roots.has(r.field.split(".")[0])) throw bad(`Bedingung: Feld „${r.field}“ gibt es bei diesem Auslöser nicht`);
  }
  let i = 0;
  for (const a of def.actions) {
    i++;
    const label = `Aktion ${i}`;
    if (a.type === "message") await checkChannel(owner, gid, a.channelId, P.SEND_MESSAGES, label);
    if (a.type === "claude") {
      await checkChannel(owner, gid, a.channelId, P.SEND_MESSAGES, label);
      if (!has(perms, P.USE_CLAUDE)) throw forbid(`${label}: Du darfst Claude hier nicht nutzen`);
    }
    if (a.type === "task") {
      if (!has(perms, P.MANAGE_DATA)) throw forbid(`${label}: Du darfst keine Aufgaben anlegen`);
      if (a.projectId) { const [p] = await sql`SELECT 1 FROM projects WHERE id = ${a.projectId} AND guild_id = ${gid}`; if (!p) throw bad(`${label}: Projekt nicht gefunden`); }
      if (a.assigneeId && a.assigneeId !== "owner" && !a.assigneeId.includes("{{")) {
        const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${a.assigneeId}`;
        if (!m) throw bad(`${label}: Die zugewiesene Person ist kein Mitglied`);
      }
    }
    if (a.type === "notify") for (const u of a.userIds) {
      if (u === "owner" || u.includes("{{")) continue;
      const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${gid} AND user_id = ${u}`;
      if (!m) throw bad(`${label}: Empfänger ist kein Mitglied dieses Servers`);
    }
    if (a.type === "connector" || a.type === "http") {
      if (!has(perms, P.MANAGE_CONNECTORS)) throw forbid(`${label}: Dafür fehlt das Recht „Konnektoren verwalten“`);
    }
    if (a.type === "connector") { try { JSON.parse(a.input.replace(/\{\{[^}]*\}\}/g, "x")); } catch { throw bad(`${label}: Die Eingabe muss gültiges JSON sein`); } }
    if (a.type === "http") {
      const probe = a.url === MASK ? null : a.url.replace(/\{\{[^}]*\}\}/g, "x");
      if (probe) { try { const u = new URL(probe); if (u.protocol !== "http:" && u.protocol !== "https:") throw 0; } catch { throw bad(`${label}: Ungültige URL (nur http/https)`); } }
    }
  }
}

// ------------------------------------------------------------------ Serialisierung
export async function serialize(r: FlowRow, viewerId: string, o: { detail?: boolean; names?: Map<string, string> } = {}) {
  const mine = r.owner_id === viewerId;
  const [owner] = o.names ? [{ display_name: o.names.get(r.owner_id) ?? "?" }] : await sql`SELECT display_name FROM users WHERE id = ${r.owner_id}`;
  const next = r.enabled && r.trigger.type === "schedule" ? nextSchedule(r.trigger, new Date(), r.last_scheduled_at) : null;
  return {
    id: r.id, guildId: r.guild_id, name: r.name, description: r.description, enabled: r.enabled, trigger: r.trigger, conditions: r.conditions,
    actions: o.detail ? publicActions(r.actions, mine) : r.actions.map((a: any) => ({ id: a.id, type: a.type })),
    maxPerHour: r.max_per_hour, ownerId: r.owner_id, ownerName: owner?.display_name ?? "?", mine, templateId: r.template_id, pausedReason: r.paused_reason,
    runCount: r.run_count, errorCount: r.error_count, lastRunAt: r.last_run_at, lastStatus: r.last_status, lastError: r.last_error,
    hasWebhook: !!r.webhook_token, nextRun: next, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

// ------------------------------------------------------------------ CRUD
export async function list(gid: string, viewerId: string) {
  const rows = await sql`SELECT * FROM flow_automations WHERE guild_id = ${gid} ORDER BY created_at DESC` as unknown as FlowRow[];
  const users = rows.length ? await sql`SELECT id, display_name FROM users WHERE id IN ${sql([...new Set(rows.map((r) => r.owner_id))])}` : [];
  const names = new Map(users.map((u: any) => [u.id, u.display_name]));
  return Promise.all(rows.map((r) => serialize(r, viewerId, { names })));
}

export async function create(gid: string, uid: string, raw: unknown) {
  const def = automationInput.parse(raw);
  await requireManage(uid, gid);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM flow_automations WHERE guild_id = ${gid}`;
  if (n >= 200) throw bad("Maximal 200 Automationen pro Server");
  await validateDefinition(gid, uid, def);
  const fid = id();
  const hookToken = def.trigger.type === "webhook" ? seal(token(24)) : null;
  await sql`INSERT INTO flow_automations (id, guild_id, owner_id, name, description, enabled, trigger, conditions, actions, max_per_hour, webhook_token, template_id, armed_at, last_scheduled_at)
    VALUES (${fid}, ${gid}, ${uid}, ${def.name}, ${def.description}, ${!!def.enabled}, ${sql.json(def.trigger as any)}, ${sql.json(def.conditions as any)},
      ${sql.json(sealActions(def.actions) as any)}, ${def.maxPerHour}, ${hookToken}, ${def.templateId ?? null}, now(), now())`;
  await audit(gid, uid, "automation.create", fid, { name: def.name, trigger: def.trigger.type });
  changed(gid, { id: fid });
  return getRow(fid);
}

export async function update(fid: string, uid: string, raw: unknown) {
  const row = await getRow(fid);
  if (row.owner_id !== uid) throw forbid("Nur die Person, die die Automation angelegt hat, darf sie ändern. Übernimm sie zuerst.");
  await requireManage(uid, row.guild_id);
  const def = automationInput.parse(raw);
  await validateDefinition(row.guild_id, uid, def);
  const enabled = def.enabled ?? row.enabled;
  const hookToken = def.trigger.type === "webhook" ? (row.webhook_token ?? seal(token(24))) : null;
  await sql`UPDATE flow_automations SET name = ${def.name}, description = ${def.description}, trigger = ${sql.json(def.trigger as any)}, conditions = ${sql.json(def.conditions as any)},
    actions = ${sql.json(sealActions(def.actions, unsealPrev(row.actions)) as any)}, max_per_hour = ${def.maxPerHour}, webhook_token = ${hookToken}, enabled = ${enabled},
    paused_reason = ${enabled ? null : row.paused_reason}, armed_at = ${enabled && !row.enabled ? sql`now()` : sql`armed_at`}, last_scheduled_at = ${enabled && !row.enabled ? sql`now()` : sql`last_scheduled_at`},
    updated_at = now() WHERE id = ${fid}`;
  await audit(row.guild_id, uid, "automation.update", fid, { name: def.name });
  changed(row.guild_id, { id: fid });
  return getRow(fid);
}
/** Die gespeicherten Aktionen sind bereits versiegelt; `sealActions` braucht sie nur, um MASK-Werte zu übernehmen. */
const unsealPrev = (actions: any[]) => actions as Action[];

export async function setEnabled(fid: string, uid: string, enabled: boolean) {
  const row = await getRow(fid);
  const perms = await guildPerms(uid, row.guild_id);
  const mine = row.owner_id === uid;
  // Pausieren darf, wer verwaltet (Rechte-Eskalation ist ausgeschlossen); Aktivieren nur die Besitzerin/der Besitzer – es läuft mit deren Rechten.
  if (enabled) {
    if (!mine) throw forbid("Nur die Besitzerin oder der Besitzer darf aktivieren. Übernimm die Automation zuerst.");
    if (!has(perms, P.MANAGE_CONNECTORS)) throw forbid("Du brauchst das Recht „Konnektoren & Automationen verwalten“");
  } else if (!mine && !has(perms, P.MANAGE_CONNECTORS) && !canModerate(perms)) throw forbid();
  await sql`UPDATE flow_automations SET enabled = ${enabled}, paused_reason = ${enabled ? null : mine ? null : "Von anderer Person pausiert"},
    armed_at = ${enabled && !row.enabled ? sql`now()` : sql`armed_at`}, last_scheduled_at = ${enabled && !row.enabled ? sql`now()` : sql`last_scheduled_at`}, updated_at = now() WHERE id = ${fid}`;
  await audit(row.guild_id, uid, enabled ? "automation.enable" : "automation.disable", fid);
  changed(row.guild_id, { id: fid });
  return getRow(fid);
}

export async function remove(fid: string, uid: string) {
  const row = await getRow(fid);
  const perms = await guildPerms(uid, row.guild_id);
  if (row.owner_id !== uid && !canModerate(perms)) throw forbid();
  if (row.owner_id === uid) await requireManage(uid, row.guild_id);
  await sql`DELETE FROM flow_automations WHERE id = ${fid}`;
  await audit(row.guild_id, uid, "automation.delete", fid, { name: row.name });
  changed(row.guild_id, { id: fid });
}

/** Übernahme: ab jetzt läuft die Automation mit den Rechten der übernehmenden Person (pausiert, bis sie sie prüft und aktiviert). */
export async function takeOver(fid: string, uid: string) {
  const row = await getRow(fid);
  const perms = await guildPerms(uid, row.guild_id);
  if (!canModerate(perms) || !has(perms, P.MANAGE_CONNECTORS)) throw forbid("Dafür brauchst du „Server verwalten“ und „Konnektoren & Automationen verwalten“");
  await sql`UPDATE flow_automations SET owner_id = ${uid}, enabled = false, paused_reason = 'Übernommen – bitte prüfen und aktivieren', updated_at = now() WHERE id = ${fid}`;
  await audit(row.guild_id, uid, "automation.takeover", fid, { from: row.owner_id });
  changed(row.guild_id, { id: fid });
  return getRow(fid);
}

export async function duplicate(fid: string, uid: string, name?: string) {
  const row = await getRow(fid);
  await requireManage(uid, row.guild_id);
  const mine = row.owner_id === uid;
  const actions = unsealActions(row.actions).map((a: any) => a.type === "http" && !mine ? { ...a, url: "https://example.com/hook", headers: [] } : a);
  return create(row.guild_id, uid, { name: (name ?? `${row.name} (Kopie)`).slice(0, 80), description: row.description, trigger: row.trigger, conditions: row.conditions, actions, maxPerHour: row.max_per_hour, enabled: false, templateId: row.template_id });
}

// ------------------------------------------------------------------ Webhook-Token
export function webhookToken(row: FlowRow): string | null { return row.webhook_token ? unseal(row.webhook_token) : null; }
export function webhookTokenOk(row: FlowRow, given: string): boolean { const t = webhookToken(row); return !!t && safeEqual(t, given); }
export async function rotateWebhook(fid: string, uid: string) {
  const row = await getRow(fid);
  if (row.trigger.type !== "webhook") throw bad("Diese Automation hat keinen Webhook-Auslöser");
  if (row.owner_id !== uid) throw forbid("Nur die Besitzerin oder der Besitzer darf die Webhook-URL erneuern");
  await requireManage(uid, row.guild_id);
  const t = token(24);
  await sql`UPDATE flow_automations SET webhook_token = ${seal(t)}, updated_at = now() WHERE id = ${fid}`;
  await audit(row.guild_id, uid, "automation.webhook.rotate", fid);
  return t;
}

// ------------------------------------------------------------------ Protokoll
export async function listRuns(fid: string, o: { limit?: number; before?: string; status?: string } = {}) {
  const limit = Math.min(Math.max(o.limit ?? 50, 1), 100);
  const rows = await sql`SELECT id, status, test, dry, trigger_type, depth, event, steps, error, started_at, finished_at
    FROM flow_runs WHERE automation_id = ${fid}
    ${o.before ? sql`AND started_at < ${new Date(o.before)}` : sql``}
    ${o.status === "error" ? sql`AND status IN ('error', 'blocked', 'limited')` : o.status && o.status !== "all" ? sql`AND status = ${o.status}` : sql``}
    ORDER BY started_at DESC LIMIT ${limit}`;
  return rows.map((r: any) => ({
    id: r.id, status: r.status, test: r.test, dry: r.dry, triggerType: r.trigger_type, depth: r.depth, event: r.event, steps: r.steps, error: r.error,
    startedAt: r.started_at, finishedAt: r.finished_at, ms: r.finished_at ? new Date(r.finished_at).getTime() - new Date(r.started_at).getTime() : null,
  }));
}

export async function clearRuns(fid: string) {
  await sql`DELETE FROM flow_runs WHERE automation_id = ${fid}`;
  await sql`UPDATE flow_automations SET run_count = 0, error_count = 0, last_status = NULL, last_error = NULL WHERE id = ${fid}`;
}
