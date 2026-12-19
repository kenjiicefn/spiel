/**
 * Claude-Schritte der Automationen: „Claude-Auftrag“ (Text), „Claude bewertet“ (strukturiertes JSON, zod-geprüft), „Claude formuliert Entwurf“
 * (Entwurf mit Freigabe). Läuft ausschließlich über das Abo der Besitzerin/des Besitzers, nur mit deren ausdrücklicher Einwilligung,
 * ohne Werkzeuge (isolierter Auftrag, nur Text) und mit Daten strikt getrennt vom Auftrag (Schutz vor Prompt-Injection).
 * Ohne gültiges Abo/Einwilligung wird die Automation mit klarem Fehler pausiert statt zu raten.
 */
import crypto from "node:crypto";
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { guildPerms, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { notify } from "../../lib/notify.js";
import { hasAbo, enqueueAbo, runOwner, cancelRun } from "../../lib/claudeAbo.js";
import { emitToGuild } from "../../lib/realtime.js";
import type { Action } from "./logic.js";
import { render } from "./logic.js";
import {
  PauseAutomation, buildPrompt, formatClassify, parseClassification, cleanText, limitMessage, classifyClaudeError, preview,
  FORMAT_TEXT, FORMAT_DRAFT,
} from "./claudeSteps.js";
import type { ActionCtx } from "./engine.js";

export const CLAUDE_STEP_TIMEOUT = 240_000;

/** Ergebnis eines Schritts: Kurztext fürs Protokoll plus optional die Ausgabe (gekürzt) zum Nachlesen. */
export interface StepOut { message: string; detail?: string }

export type AskResult = { ok: true; text: string; ms: number } | { ok: false; error: string; ms: number };

/** Ein isolierter Claude-Aufruf mit dem Abo von `userId`: kein Kanalverlauf, keine Werkzeuge, keine Chat-Nachricht. */
export async function askClaude(o: { userId: string; guildId: string; channelId: string; instruction: string; timeoutMs?: number }): Promise<AskResult> {
  const t0 = Date.now();
  const runId = await enqueueAbo({ channelId: o.channelId, userId: o.userId, guildId: o.guildId, instruction: o.instruction, isolated: true });
  const limit = o.timeoutMs ?? CLAUDE_STEP_TIMEOUT;
  for (;;) {
    await new Promise((r) => setTimeout(r, 250));
    const r: any = runOwner(runId);
    if (!r) return { ok: false, error: "Der Claude-Auftrag ist verschwunden (Server neu gestartet?)", ms: Date.now() - t0 };
    if (r.state === "done") return { ok: true, text: String(r.text ?? ""), ms: Date.now() - t0 };
    if (r.state === "error" || r.state === "cancelled") return { ok: false, error: String(r.error ?? (r.state === "cancelled" ? "Abgebrochen" : "Claude hat nicht geantwortet")), ms: Date.now() - t0 };
    if (Date.now() - t0 > limit) {
      await cancelRun(runId, o.userId, true).catch(() => {});
      return { ok: false, error: `Zeitüberschreitung: Claude hat nach ${Math.round(limit / 1000)} Sekunden nicht geantwortet.`, ms: Date.now() - t0 };
    }
  }
}

// ------------------------------------------------------------------ Voraussetzungen
/** Prüft Einwilligung, Rechte und Abo. Wirft `PauseAutomation`, wenn der Schritt grundsätzlich nicht laufen kann. */
export async function claudeGate(c: ActionCtx): Promise<{ guildName: string }> {
  const [row] = await sql`SELECT owner_id, claude_consent_at, claude_consent_by FROM flow_automations WHERE id = ${c.a.id}`;   // frisch lesen: Widerruf gilt sofort
  if (!row) throw new Error("Die Automation existiert nicht mehr");
  const [owner] = await sql`SELECT display_name FROM users WHERE id = ${c.owner}`;
  const name = owner?.display_name ?? "der Besitzer";
  if (!row.claude_consent_at || row.claude_consent_by !== c.owner) {
    throw new PauseAutomation(`Pausiert: ${name} hat der Nutzung des eigenen Claude-Abos durch diese Automation nicht zugestimmt (oder die Zustimmung widerrufen). Zustimmung im Editor unter „Claude“ erteilen und erneut aktivieren.`);
  }
  const perms = await guildPerms(c.owner, c.gid);
  if (!has(perms, P.USE_CLAUDE)) throw new PauseAutomation(`Pausiert: ${name} darf Claude auf diesem Server nicht mehr nutzen.`);
  const [g] = await sql`SELECT name, claude_enabled FROM guilds WHERE id = ${c.gid}`;
  if (!g?.claude_enabled) throw new PauseAutomation("Pausiert: Claude ist auf diesem Server ausgeschaltet.");
  if (!(await hasAbo(c.owner))) throw new PauseAutomation(`Pausiert: Das Claude-Abo von ${name} ist nicht verbunden (Einstellungen → Claude über mein Abo). Ohne gültiges Abo führt Nexus keine Claude-Schritte aus.`);
  return { guildName: g.name };
}

/** Zählt den Aufruf gegen Stunden-/Tageslimit – atomar, damit parallele Läufe die Grenze nicht überschreiten. */
async function reserveCall(c: ActionCtx, stepType: string): Promise<number> {
  const [r] = await sql`INSERT INTO flow_claude_calls (automation_id, guild_id, user_id, step_type)
    SELECT ${c.a.id}, ${c.gid}, ${c.owner}, ${stepType}
    WHERE (SELECT count(*) FROM flow_claude_calls WHERE automation_id = ${c.a.id} AND at > now() - interval '1 hour') < ${c.a.claude_max_per_hour}
      AND (SELECT count(*) FROM flow_claude_calls WHERE automation_id = ${c.a.id} AND at > now() - interval '1 day') < ${c.a.claude_max_per_day}
    RETURNING id`;
  if (r) return Number(r.id);
  const [u] = await sql`SELECT (count(*) FILTER (WHERE at > now() - interval '1 hour'))::int AS hour, count(*)::int AS day FROM flow_claude_calls WHERE automation_id = ${c.a.id} AND at > now() - interval '1 day'`;
  throw new Error(limitMessage({ hour: u.hour, day: u.day }, { perHour: c.a.claude_max_per_hour, perDay: c.a.claude_max_per_day }) ?? "Claude-Limit erreicht");
}

const MAX_STEPS_PER_RUN = 4;

type ClaudeAction = Extract<Action, { type: "claude_run" | "claude_classify" | "claude_draft" }>;

/** Gemeinsamer Ablauf: Voraussetzungen → Limit → Prompt (Daten getrennt) → Claude → Rohtext. */
async function ask(c: ActionCtx, act: ClaudeAction, format: string): Promise<{ text: string; suspicious: string[] } | { dry: string }> {
  const { guildName } = await claudeGate(c);
  const nonce = crypto.randomBytes(6).toString("hex");
  const built = buildPrompt({ template: act.prompt, data: c.data, nonce, format, workspace: guildName });
  const note = built.suspicious.length ? ` Hinweis: ${built.suspicious.length === 1 ? "Ein Datenfeld enthält" : "Mehrere Datenfelder enthalten"} Anweisungs-Muster (${built.suspicious.join(", ")}) – als Daten behandelt, nicht befolgt.` : "";
  if (c.dry) return { dry: `Würde Claude über das Abo des Besitzers fragen (Auftrag + ${built.fields.length} Datenfeld${built.fields.length === 1 ? "" : "er"} getrennt, ohne Werkzeuge). Es wurde nichts gesendet.${note}` };
  c.claudeSteps = (c.claudeSteps ?? 0) + 1;
  if (c.claudeSteps > MAX_STEPS_PER_RUN) throw new Error(`Mehr als ${MAX_STEPS_PER_RUN} Claude-Schritte in einem Lauf sind nicht erlaubt`);
  const callId = await reserveCall(c, act.type);
  // Ein beliebiger Kanal des Servers dient nur als Zuordnung für die Nutzungsstatistik; es wird nichts hineingeschrieben.
  const [ch] = await sql`SELECT id FROM channels WHERE guild_id = ${c.gid} AND type = 'text' ORDER BY position, id LIMIT 1`;
  const res = await askClaude({ userId: c.owner, guildId: c.gid, channelId: ch?.id ?? `flow:${c.a.id}`, instruction: built.prompt });
  await sql`UPDATE flow_claude_calls SET ok = ${res.ok}, ms = ${res.ms}, error = ${res.ok ? null : res.error.slice(0, 300)} WHERE id = ${callId}`.catch(() => {});
  if (!res.ok) {
    const kind = classifyClaudeError(res.error);
    if (kind === "auth") throw new PauseAutomation(`Pausiert: ${res.error}`);
    throw new Error(kind === "limit" ? `${res.error}` : `Claude konnte nicht antworten: ${res.error}`);
  }
  return { text: res.text, suspicious: built.suspicious };
}

const setVar = (c: ActionCtx, name: string, value: unknown) => { const cl = (c.data.claude ??= {}); cl[name] = value; };
const withNote = (msg: string, sus: string[]) => sus.length ? `${msg} (Hinweis: Anweisungs-Muster in ${sus.join(", ")} erkannt – als Daten behandelt)` : msg;

// ------------------------------------------------------------------ Schritte
export async function doClaudeRun(c: ActionCtx, act: Extract<Action, { type: "claude_run" }>): Promise<StepOut> {
  const r = await ask(c, act, FORMAT_TEXT);
  if ("dry" in r) { setVar(c, act.output, `[Beispiel-Ausgabe von Claude: ${act.output}]`); return { message: r.dry }; }
  const text = cleanText(r.text);
  if (!text) throw new Error("Claude hat eine leere Antwort geliefert");
  setVar(c, act.output, text);
  return { message: withNote(`Claude hat geantwortet → {{claude.${act.output}}} (${text.length} Zeichen)`, r.suspicious), detail: preview(text) };
}

export async function doClaudeClassify(c: ActionCtx, act: Extract<Action, { type: "claude_classify" }>): Promise<StepOut> {
  const r = await ask(c, act, formatClassify(act.labels));
  if ("dry" in r) { setVar(c, act.output, { label: act.labels[0].value, reason: "(Beispiel – im Trockenlauf wird Claude nicht gefragt)" }); return { message: `${r.dry} Für die Folgeschritte gilt im Trockenlauf das Beispiel-Ergebnis „${act.labels[0].value}“.` }; }
  const p = parseClassification(r.text, act.labels);
  if (!p.ok) throw new Error(`${p.error}. Der Schritt wurde nicht geraten, sondern abgebrochen.`);
  setVar(c, act.output, p.value);
  return { message: withNote(`Claude bewertet: „${p.value.label}“ → {{claude.${act.output}.label}}`, r.suspicious), detail: preview(`${p.value.label} – ${p.value.reason}`) };
}

export async function doClaudeDraft(c: ActionCtx, act: Extract<Action, { type: "claude_draft" }>): Promise<StepOut> {
  const title = render(act.title, c.data).trim().slice(0, 200) || "Entwurf";
  const recipient = render(act.recipient, c.data).trim().slice(0, 200);
  let target: { kind: "none" } | { kind: "channel"; channelId: string } = { kind: "none" };
  if (act.target.kind === "channel") {
    const { perms, channel } = await channelPerms(c.owner, act.target.channelId).catch(() => { throw new Error("Der Ziel-Kanal des Entwurfs existiert nicht mehr"); });
    if (channel.guild_id !== c.gid) throw new Error("Der Ziel-Kanal gehört nicht zu diesem Server");
    if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.SEND_MESSAGES)) throw new Error(`Besitzer darf in #${channel.name} nicht mehr schreiben`);
    target = { kind: "channel", channelId: act.target.channelId };
  }
  const r = await ask(c, act, FORMAT_DRAFT);
  if ("dry" in r) { setVar(c, act.output, `[Beispiel-Entwurf von Claude: ${act.output}]`); return { message: `${r.dry} Der Entwurf würde zur Freigabe vorgelegt${target.kind === "channel" ? " (Versand in den Kanal erst nach Freigabe)" : ""}.` }; }
  const body = cleanText(r.text);
  if (!body) throw new Error("Claude hat einen leeren Entwurf geliefert");
  const did = id();
  await sql`INSERT INTO flow_drafts (id, guild_id, automation_id, run_id, step_id, owner_id, title, body, recipient, target, depth, chain)
    VALUES (${did}, ${c.gid}, ${c.a.id}, ${c.runId ?? null}, ${act.id}, ${c.owner}, ${title}, ${body}, ${recipient}, ${sql.json(target as any)}, ${c.depth}, ${c.chain.join(",")})`;
  setVar(c, act.output, body);
  emitToGuild(c.gid, "hub:update", { guildId: c.gid, module: "automations", drafts: true });
  void notify(c.owner, "system", { title: `Entwurf wartet auf Freigabe: ${title}`.slice(0, 200), body: `Automation „${c.a.name}“ – bitte unter Automationen → Freigaben prüfen.`, guildId: c.gid, link: { guildId: c.gid, hub: "automations" } });
  return { message: withNote(`Entwurf „${title}“ zur Freigabe vorgelegt (nichts gesendet) → {{claude.${act.output}}}`, r.suspicious), detail: preview(body) };
}
