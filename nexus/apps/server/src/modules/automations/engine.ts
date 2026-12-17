/**
 * Ausführung einer Automation: Schleifenschutz → Rate-Limit → Rechte des Besitzers → Bedingungen → Aktionen → Protokoll.
 * Alle Aktionen laufen mit den Rechten des Besitzers (`owner_id`), nie mit höheren. Fehler werden pro Schritt protokolliert.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { guildPerms, requireChannelPerm, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { createMessage } from "../../lib/messages.js";
import { notify } from "../../lib/notify.js";
import { emitToUser } from "../../lib/realtime.js";
import { connectorTools } from "../../lib/connectors.js";
import { hasAbo, enqueueAbo } from "../../lib/claudeAbo.js";
import { CLAUDE_ID } from "../../lib/claudeUser.js";
import { safeRequest, assertPublicUrl } from "../integrations/safeHttp.js";
import { keyPrefix } from "../work/logic.js";
import { emitToGuild } from "../../lib/realtime.js";
import {
  type Action, type Trigger, evalConditions, loopBlock, render, clipEvent, KEEP_RUNS, FORBIDDEN_HEADERS, addDays, localDateTime, stringify, isClaudeStep,
} from "./logic.js";
import { type FlowRow, unsealActions, changed } from "./service.js";
import { PauseAutomation, evalRunIf } from "./claudeSteps.js";
import { doClaudeRun, doClaudeClassify, doClaudeDraft, CLAUDE_STEP_TIMEOUT, type StepOut } from "./claudeRunner.js";

/** Kontext der laufenden Kette: Nachrichten/Datenbank-Trigger, die eine Aktion auslöst, erben Tiefe und Kette (Schleifenschutz). */
export const flowCtx = new AsyncLocalStorage<{ depth: number; chain: string[] }>();

export interface FlowEvent { type: string; payload: Record<string, any>; depth: number; chain: string[] }
export interface RunOpts { test?: boolean; dry?: boolean; now?: Date }
export interface Step { i: number; id: string; type: string; status: "ok" | "error" | "skipped"; message: string; ms: number; detail?: string }
export interface RunResult { runId: string; status: "ok" | "error" | "skipped" | "limited" | "blocked"; steps: Step[]; error: string | null; conditions?: ReturnType<typeof evalConditions>["results"] }

const ACTION_TIMEOUT = 30_000;
const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error(`${what}: Zeitüberschreitung nach ${Math.round(ms / 1000)} s`)), ms);
  p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
});
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 400);
/** Fehlertexte dürfen keine URLs-mit-Geheimnissen enthalten. */
const scrub = (s: string) => s.replace(/https?:\/\/[^\s"')]+/g, (u) => { try { const x = new URL(u); return `${x.protocol}//${x.host}/…`; } catch { return "…"; } });

export interface ActionCtx { a: FlowRow; owner: string; gid: string; data: Record<string, any>; dry: boolean; now: Date; depth: number; chain: string[]; runId?: string; claudeSteps?: number }

// ------------------------------------------------------------------ Aktionen
async function checkTextChannel(c: ActionCtx, channelId: string, bit: number) {
  const { perms, channel } = await channelPerms(c.owner, channelId);
  if (channel.guild_id !== c.gid) throw new Error("Der Kanal gehört nicht zu diesem Server");
  if (!["text", "claude"].includes(channel.type)) throw new Error("Kein Text-Kanal");
  if (!has(perms, P.VIEW_CHANNEL) || !has(perms, bit)) throw new Error(`Besitzer hat in #${channel.name} nicht mehr das nötige Recht`);
  return channel;
}

export async function ensureBot(a: Pick<FlowRow, "id" | "name">) {
  const bid = `flow_${a.id}`;
  await sql`INSERT INTO users (id, username, display_name, is_bot) VALUES (${bid}, ${bid}, ${a.name.slice(0, 80)}, true)
    ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name`;
  return bid;
}

async function doMessage(c: ActionCtx, act: Extract<Action, { type: "message" }>): Promise<string> {
  const ch = await checkTextChannel(c, act.channelId, P.SEND_MESSAGES);
  const text = render(act.text, c.data).trim().slice(0, 4000);
  if (!text) throw new Error("Der Nachrichtentext ist nach dem Einsetzen der Variablen leer");
  if (c.dry) return `Würde in #${ch.name} schreiben: „${text.slice(0, 200)}“`;
  const bot = await ensureBot(c.a);
  await createMessage({ channelId: act.channelId, authorId: bot, content: text, data: { automation: c.a.id } });
  return `Nachricht in #${ch.name} gesendet`;
}

async function doTask(c: ActionCtx, act: Extract<Action, { type: "task" }>): Promise<string> {
  const perms = await guildPerms(c.owner, c.gid);
  if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.MANAGE_DATA)) throw new Error("Besitzer darf keine Aufgaben mehr anlegen");
  const title = render(act.title, c.data).trim().slice(0, 300);
  if (!title) throw new Error("Der Aufgabentitel ist nach dem Einsetzen der Variablen leer");
  const description = render(act.description, c.data).slice(0, 4000);
  let assignee: string | null = null;
  const rawA = act.assigneeId === "owner" ? c.owner : render(act.assigneeId, c.data).trim();
  if (rawA) {
    const [m] = await sql`SELECT 1 FROM members WHERE guild_id = ${c.gid} AND user_id = ${rawA}`;
    if (!m) { if (act.assigneeId === "owner" || !act.assigneeId.includes("{{")) throw new Error("Die zugewiesene Person ist kein Mitglied mehr"); } else assignee = rawA;
  }
  if (act.projectId) { const [p] = await sql`SELECT 1 FROM projects WHERE id = ${act.projectId} AND guild_id = ${c.gid}`; if (!p) throw new Error("Projekt nicht gefunden"); }
  const due = act.dueInDays === null ? null : addDays(localDateTime(c.now, "Europe/Berlin").date, act.dueInDays);
  if (c.dry) return `Würde Aufgabe „${title}“ anlegen${assignee ? (assignee === c.owner ? " (für den Besitzer)" : " (zugewiesen)") : ""}${due ? `, fällig ${due}` : ""}`;
  const tid = id();
  const number = await sql.begin(async (tx: any) => {
    // Tiefe/Kette für den Datenbank-Trigger (Schleifenschutz) – gilt nur in dieser Transaktion
    await tx`SELECT set_config('nexus.flow_depth', ${String(c.depth)}, true), set_config('nexus.flow_chain', ${c.chain.join(",")}, true)`;
    const [g] = await tx`SELECT name FROM guilds WHERE id = ${c.gid}`;
    const [r] = await tx`INSERT INTO task_counters (guild_id, last_number, prefix) VALUES (${c.gid}, 1, ${keyPrefix(g?.name)})
      ON CONFLICT (guild_id) DO UPDATE SET last_number = task_counters.last_number + 1 RETURNING last_number, prefix`;
    const [mn] = await tx`SELECT min(position) AS min FROM tasks WHERE guild_id = ${c.gid} AND status = 'todo'`;
    await tx`INSERT INTO tasks (id, guild_id, project_id, number, title, description, status, priority, assignee_id, due_date, labels, position, created_by)
      VALUES (${tid}, ${c.gid}, ${act.projectId}, ${r.last_number}, ${title}, ${description}, 'todo', ${act.priority}, ${assignee}, ${due}, ${["automation"]},
        ${mn?.min === null || mn?.min === undefined ? 1000 : Number(mn.min) - 1000}, ${c.owner})`;
    await tx`INSERT INTO task_activity (id, task_id, actor_id, kind, field, new_value) VALUES (${id()}, ${tid}, ${c.owner}, 'created', NULL, ${tx.json({ automation: c.a.name })})`;
    return `${r.prefix}-${r.last_number}`;
  });
  emitToGuild(c.gid, "hub:update", { guildId: c.gid, module: "tasks", taskId: tid });
  if (assignee && assignee !== c.owner) {
    emitToUser(assignee, "hub:reminder", { kind: "assigned", guildId: c.gid, taskId: tid, title, by: `Automation „${c.a.name}“`, tasks: [] });
    void notify(assignee, "assignment", { title: `Automation „${c.a.name}“ hat dir eine Aufgabe zugewiesen`, body: title, guildId: c.gid, link: { guildId: c.gid, hub: "tasks", taskId: tid }, toast: false });
  }
  return `Aufgabe ${number} „${title}“ angelegt`;
}

async function doNotify(c: ActionCtx, act: Extract<Action, { type: "notify" }>): Promise<string> {
  const title = render(act.title, c.data).trim().slice(0, 200);
  const body = render(act.body, c.data).slice(0, 600);
  if (!title) throw new Error("Der Titel ist nach dem Einsetzen der Variablen leer");
  const ids = new Set<string>();
  for (const u of act.userIds) { const v = u === "owner" ? c.owner : render(u, c.data).trim(); if (v) ids.add(v); }
  if (!ids.size) throw new Error("Kein Empfänger (Variable ergab keine Person)");
  const members = await sql`SELECT user_id FROM members WHERE guild_id = ${c.gid} AND user_id IN ${sql([...ids])}`;
  const ok = members.map((m: any) => m.user_id as string);
  if (!ok.length) throw new Error("Kein Empfänger ist Mitglied dieses Servers");
  if (c.dry) return `Würde ${ok.length} Person${ok.length === 1 ? "" : "en"} benachrichtigen: „${title}“`;
  for (const u of ok) await notify(u, "system", { title, body, guildId: c.gid, link: { guildId: c.gid, hub: "automations" } });
  return `${ok.length} Person${ok.length === 1 ? "" : "en"} benachrichtigt`;
}

async function doConnector(c: ActionCtx, act: Extract<Action, { type: "connector" }>): Promise<string> {
  const perms = await guildPerms(c.owner, c.gid);
  if (!has(perms, P.MANAGE_CONNECTORS)) throw new Error("Besitzer darf keine Konnektoren mehr nutzen");
  const tools = await connectorTools(c.gid);
  const tool = tools.find((t) => t.name === act.tool);
  if (!tool) throw new Error(`Konnektor-Werkzeug „${act.tool}“ nicht gefunden (Konnektor entfernt oder nicht erreichbar)`);
  if (tool.needsApproval) throw new Error("Dieser Konnektor verlangt eine Freigabe durch einen Menschen und kann nicht automatisch laufen");
  let input: any;
  try { input = JSON.parse(render(act.input || "{}", c.data, "json")); } catch { throw new Error("Die Eingabe ist nach dem Einsetzen der Variablen kein gültiges JSON"); }
  const { checkToolInput } = await import("../../lib/tools.js");   // lazy: vermeidet den Import-Zyklus tools → modules → automations
  const bad = checkToolInput(tool, input);
  if (bad) throw new Error(bad);
  if (c.dry) return `Würde „${act.tool}“ aufrufen`;
  const out = await withTimeout(tool.run({ userId: c.owner, actorId: c.owner, guildId: c.gid, viaAgent: false }, input), ACTION_TIMEOUT, "Konnektor");
  return `„${act.tool}“ aufgerufen${out ? ` (${stringify(out).slice(0, 80).replace(/\s+/g, " ")})` : ""}`;
}

async function doClaude(c: ActionCtx, act: Extract<Action, { type: "claude" }>): Promise<string> {
  const ch = await checkTextChannel(c, act.channelId, P.SEND_MESSAGES);
  const perms = await guildPerms(c.owner, c.gid);
  if (!has(perms, P.USE_CLAUDE)) throw new Error("Besitzer darf Claude hier nicht mehr nutzen");
  const [g] = await sql`SELECT claude_enabled FROM guilds WHERE id = ${c.gid}`;
  if (!g?.claude_enabled) throw new Error("Claude ist auf diesem Server ausgeschaltet");
  // Es wird ausschließlich das Abo des Besitzers verwendet – nie ein API-Key des Servers und nie das Abo einer anderen Person.
  if (!(await hasAbo(c.owner))) throw new Error("Das Claude-Abo des Besitzers ist nicht verbunden (Einstellungen → Claude über mein Abo)");
  const prompt = render(act.prompt, c.data).trim().slice(0, 6000);
  if (!prompt) throw new Error("Der Auftrag ist nach dem Einsetzen der Variablen leer");
  if (c.dry) return `Würde einen Claude-Auftrag in #${ch.name} starten (Abo des Besitzers)`;
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${c.owner}`;
  await createMessage({ channelId: act.channelId, authorId: CLAUDE_ID, content: `⚙️ Automation **${c.a.name}** startet einen Auftrag (über das Claude-Abo von ${u?.display_name ?? "?"}).` });
  await enqueueAbo({ channelId: act.channelId, userId: c.owner, guildId: c.gid, instruction: `${prompt}\n\nAuslöser: Automation „${c.a.name}“` });
  return `Claude-Auftrag in #${ch.name} gestartet (Abo des Besitzers)`;
}

async function doHttp(c: ActionCtx, act: Extract<Action, { type: "http" }>): Promise<string> {
  const perms = await guildPerms(c.owner, c.gid);
  if (!has(perms, P.MANAGE_CONNECTORS)) throw new Error("Besitzer darf keine ausgehenden Aufrufe mehr einrichten");
  const url = render(act.url, c.data, "url").trim();
  const u = assertPublicUrl(url);                                    // SSRF-Schutz schon vor dem Senden (und erneut beim Verbinden/Weiterleiten)
  const headers: Record<string, string> = {};
  for (const h of act.headers) {
    const name = h.name.toLowerCase();
    if (FORBIDDEN_HEADERS.has(name)) throw new Error(`Header „${h.name}“ ist nicht erlaubt`);
    headers[h.name] = render(h.value, c.data).replace(/[\r\n]+/g, " ");
  }
  const hasBody = act.method !== "GET" && act.body !== "";
  const body = hasBody ? render(act.body, c.data, act.bodyMode === "json" ? "json" : "none") : undefined;
  if (hasBody && act.bodyMode === "json") {
    try { JSON.parse(body!); } catch { throw new Error("Der Body ist nach dem Einsetzen der Variablen kein gültiges JSON"); }
    if (!Object.keys(headers).some((k) => k.toLowerCase() === "content-type")) headers["Content-Type"] = "application/json";
  }
  headers["User-Agent"] = "Nexus-Automation/1.0"; headers["X-Nexus-Automation"] = c.a.id;
  const shown = `${act.method} ${u.host}${u.pathname.length > 1 ? "/…" : ""}`;
  if (c.dry) return `Würde ${shown} aufrufen${body ? ` (Body ${body.length} Zeichen)` : ""}`;
  const r = await safeRequest(u.toString(), { method: act.method, headers, body, timeoutMs: 10_000, maxBytes: 256 * 1024, redirects: 2 });
  if (!r.ok) throw new Error(`${shown} → HTTP ${r.status}`);
  return `${shown} → HTTP ${r.status}`;
}

const RUNNERS: { [K in Action["type"]]: (c: ActionCtx, a: Extract<Action, { type: K }>) => Promise<string | StepOut> } = {
  message: doMessage, task: doTask, notify: doNotify, connector: doConnector, claude: doClaude, http: doHttp,
  claude_run: doClaudeRun, claude_classify: doClaudeClassify, claude_draft: doClaudeDraft,
};

// ------------------------------------------------------------------ Lauf
const lastSkipLog = new Map<string, number>();

async function record(a: FlowRow, ev: FlowEvent, opts: RunOpts, status: RunResult["status"], steps: Step[], error: string | null, started: Date, rid: string): Promise<string> {
  await sql`INSERT INTO flow_runs (id, automation_id, guild_id, status, test, dry, trigger_type, depth, event, steps, error, started_at, finished_at)
    VALUES (${rid}, ${a.id}, ${a.guild_id}, ${status}, ${!!opts.test}, ${!!opts.dry}, ${ev.type}, ${ev.depth}, ${sql.json(clipEvent(ev.payload) as any)}, ${sql.json(steps as any)},
      ${error ? scrub(error).slice(0, 500) : null}, ${started}, now())`;
  if (!opts.test) {
    if (status === "ok" || status === "error") {
      await sql`UPDATE flow_automations SET run_count = run_count + 1, error_count = error_count + ${status === "error" ? 1 : 0}, last_run_at = now(), last_status = ${status}, last_error = ${error ? scrub(error).slice(0, 300) : null} WHERE id = ${a.id}`;
    } else if (status !== "skipped") {
      await sql`UPDATE flow_automations SET last_run_at = now(), last_status = ${status}, last_error = ${error ? scrub(error).slice(0, 300) : null} WHERE id = ${a.id}`;
    }
  }
  if (Math.random() < 0.1) await sql`DELETE FROM flow_runs WHERE automation_id = ${a.id} AND id NOT IN (SELECT id FROM flow_runs WHERE automation_id = ${a.id} ORDER BY started_at DESC LIMIT ${KEEP_RUNS})`;
  changed(a.guild_id, { id: a.id, run: rid });
  return rid;
}

export async function executeAutomation(a: FlowRow, ev: FlowEvent, opts: RunOpts = {}): Promise<RunResult> {
  const started = new Date();
  const now = opts.now ?? started;
  const runId = id();
  const fin = async (status: RunResult["status"], steps: Step[], error: string | null, conditions?: RunResult["conditions"]): Promise<RunResult> =>
    ({ runId: await record(a, ev, opts, status, steps, error, started, runId), status, steps, error, conditions });

  // 1. Schleifenschutz (Tests sind davon ausgenommen – sie starten immer eine neue Kette)
  if (!opts.test) {
    const block = loopBlock(a.id, ev);
    if (block) return fin("blocked", [], block);
    // 2. Rate-Limit pro Automation (ein Protokolleintrag je 10 Minuten, damit das Protokoll nicht vollläuft)
    const [{ n, d }] = await sql`SELECT (count(*) FILTER (WHERE started_at > now() - interval '1 hour'))::int AS n, count(*)::int AS d FROM flow_runs
      WHERE automation_id = ${a.id} AND NOT test AND status IN ('ok', 'error') AND started_at > now() - interval '1 day'`;
    if (n >= a.max_per_hour || d >= (a.max_per_day ?? 500)) {
      const [last] = await sql`SELECT 1 FROM flow_runs WHERE automation_id = ${a.id} AND status = 'limited' AND started_at > now() - interval '10 minutes' LIMIT 1`;
      const msg = n >= a.max_per_hour ? `Rate-Limit: höchstens ${a.max_per_hour} Läufe pro Stunde – weitere Ereignisse werden übersprungen.` : `Rate-Limit: höchstens ${a.max_per_day} Läufe pro Tag – weitere Ereignisse werden übersprungen.`;
      if (last) return { runId: "", status: "limited", steps: [], error: msg };
      return fin("limited", [], msg);
    }
  }

  // 3. Rechte des Besitzers
  try {
    const perms = await guildPerms(a.owner_id, a.guild_id);
    if (!has(perms, P.MANAGE_CONNECTORS)) throw new Error("Der Besitzer hat das Recht „Konnektoren & Automationen verwalten“ nicht mehr");
  } catch (e) {
    const msg = `Pausiert: ${errMsg(e)}`;
    if (!opts.test) await sql`UPDATE flow_automations SET enabled = false, paused_reason = ${msg} WHERE id = ${a.id}`;
    return fin("blocked", [], msg);
  }

  // 4. Bedingungen
  const [guild] = await sql`SELECT name FROM guilds WHERE id = ${a.guild_id}`;
  const [owner] = await sql`SELECT display_name FROM users WHERE id = ${a.owner_id}`;
  const { date, time } = localDateTime(now, "Europe/Berlin");
  const data: Record<string, any> = { guild: { name: guild?.name ?? "" }, owner: { name: owner?.display_name ?? "" }, now: { date, time }, ...ev.payload };
  const cond = evalConditions(a.conditions, data);
  if (!cond.ok) {
    const failed = cond.results.filter((r) => !r.ok).map((r) => `${r.field} (${r.actual || "leer"})`).join(", ");
    const msg = `Bedingung nicht erfüllt: ${failed}`;
    const quiet = !opts.test && Date.now() - (lastSkipLog.get(a.id) ?? 0) < 60_000;
    if (quiet) return { runId: "", status: "skipped", steps: [], error: msg, conditions: cond.results };
    lastSkipLog.set(a.id, Date.now());
    return fin("skipped", [], msg, cond.results);
  }

  // 5. Aktionen nacheinander – innerhalb des Kettenkontexts (Nachrichten/Aufgaben, die sie erzeugen, erben Tiefe + Kette)
  const actions = unsealActions(a.actions);
  const depth = ev.depth + 1, chain = [...ev.chain, a.id];
  const steps: Step[] = [];
  let error: string | null = null, halted = false, pause: string | null = null;
  const stepCtx: ActionCtx = { a, owner: a.owner_id, gid: a.guild_id, data, dry: !!opts.dry, now, depth, chain, runId, claudeSteps: 0 };
  await flowCtx.run({ depth, chain }, async () => {
    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      if (halted) { steps.push({ i, id: act.id, type: act.type, status: "skipped", message: "Übersprungen (vorheriger Schritt fehlgeschlagen)", ms: 0 }); continue; }
      const branch = evalRunIf((act as any).runIf, data);   // Verzweigung: nur ausführen, wenn die Regel erfüllt ist
      if (!branch.run) { steps.push({ i, id: act.id, type: act.type, status: "skipped", message: `Übersprungen (Bedingung des Schritts nicht erfüllt: ${branch.why})`, ms: 0 }); continue; }
      const t0 = Date.now();
      const limitMs = isClaudeStep(act.type) ? CLAUDE_STEP_TIMEOUT : ACTION_TIMEOUT;
      try {
        const out = await withTimeout<string | StepOut>((RUNNERS[act.type] as any)(stepCtx, act), limitMs + 5000, "Aktion");
        const msg = typeof out === "string" ? out : out.message;
        steps.push({ i, id: act.id, type: act.type, status: "ok", message: scrub(msg), ms: Date.now() - t0, ...(typeof out === "object" && out.detail ? { detail: scrub(out.detail).slice(0, 1500) } : {}) });
      } catch (e) {
        const msg = scrub(errMsg(e));
        steps.push({ i, id: act.id, type: act.type, status: "error", message: msg, ms: Date.now() - t0 });
        error ??= `Aktion ${i + 1} (${act.type}): ${msg}`;
        if (e instanceof PauseAutomation) { pause = msg; halted = true; }
        else if (act.onError !== "continue") halted = true;
      }
    }
  });
  // Fehlende Einwilligung/Abo: die Automation pausiert (mit klarem Grund), statt bei jedem Ereignis erneut zu scheitern
  if (pause && !opts.test) await sql`UPDATE flow_automations SET enabled = false, paused_reason = ${String(pause).slice(0, 400)} WHERE id = ${a.id}`;
  return fin(error ? "error" : "ok", steps, error, cond.results);
}

export type { Trigger };
