/**
 * Reine Logik der Automationen (ohne Datenbank, ohne Netz): Schemas, Bedingungen, Vorlagen-Texte, Cron, Schleifenschutz,
 * Beispieldaten. Alles hier ist per Unit-Test abgedeckt (test/automations.test.ts).
 */
import { z } from "zod";
import { wallClock, zonedToUtc, isValidTz } from "../calendar/logic.js";

// ------------------------------------------------------------------ Grenzen
export const MAX_DEPTH = 3;            // Ketten: Automation → Ereignis → Automation → … (Tiefe 0 = von Menschen/Zeit ausgelöst)
export const MAX_ACTIONS = 10;
export const MAX_RULES = 20;
export const DEFAULT_MAX_PER_HOUR = 60;
export const KEEP_RUNS = 200;          // Protokolleinträge je Automation
export const MAX_EVENT_BYTES = 8_000;  // gespeicherte Ereignisdaten je Lauf
export const MAX_WEBHOOK_BYTES = 64 * 1024;

// ------------------------------------------------------------------ Auslöser
export const TRIGGER_TYPES = [
  "message", "task.created", "task.done", "task.due", "invoice.paid", "invoice.overdue", "event.start",
  "customer.created", "deal.stage", "form.submitted", "webhook", "schedule",
] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

export const DEAL_STAGES = ["lead", "qualifiziert", "angebot", "verhandlung", "gewonnen", "verloren"] as const;
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Uhrzeit als HH:MM");
const tz = z.string().max(60).refine((v) => isValidTz(v), "Unbekannte Zeitzone").default("Europe/Berlin");

export const triggerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message"), channelId: z.string().max(40).nullish().transform((v) => v || null), keywords: z.string().trim().max(300).default("") }),
  z.object({ type: z.literal("task.created"), projectId: z.string().max(40).nullish().transform((v) => v || null) }),
  z.object({ type: z.literal("task.done"), projectId: z.string().max(40).nullish().transform((v) => v || null) }),
  z.object({ type: z.literal("task.due"), daysBefore: z.number().int().min(-30).max(30).default(0), time: hhmm.default("08:00"), tz }),
  z.object({ type: z.literal("invoice.paid") }),
  z.object({ type: z.literal("invoice.overdue"), daysAfter: z.number().int().min(1).max(60).default(1), time: hhmm.default("08:00"), tz }),
  z.object({ type: z.literal("event.start"), offsetMinutes: z.number().int().min(0).max(1440).default(15) }),
  z.object({ type: z.literal("customer.created"), kind: z.enum(["any", "contact", "company"]).default("any") }),
  z.object({ type: z.literal("deal.stage"), stage: z.enum(DEAL_STAGES).nullish().transform((v) => v || null) }),
  z.object({ type: z.literal("form.submitted"), formId: z.string().max(40).nullish().transform((v) => v || null) }),
  z.object({ type: z.literal("webhook") }),
  z.object({
    type: z.literal("schedule"), mode: z.enum(["daily", "weekly", "interval", "cron"]).default("daily"),
    time: hhmm.default("09:00"), days: z.array(z.number().int().min(1).max(7)).max(7).default([1, 2, 3, 4, 5]),
    everyMinutes: z.number().int().min(5).max(10080).default(60), cron: z.string().trim().max(100).default("0 9 * * 1-5"), tz,
  }).superRefine((v, c) => {
    if (v.mode === "weekly" && !v.days.length) c.addIssue({ code: "custom", message: "Mindestens ein Wochentag", path: ["days"] });
    if (v.mode === "cron" && !parseCron(v.cron)) c.addIssue({ code: "custom", message: "Ungültiger Cron-Ausdruck (5 Felder: Minute Stunde Tag Monat Wochentag)", path: ["cron"] });
  }),
]);
export type Trigger = z.infer<typeof triggerSchema>;

// ------------------------------------------------------------------ Bedingungen
export const OPERATORS = ["eq", "ne", "contains", "not_contains", "starts_with", "ends_with", "gt", "gte", "lt", "lte", "empty", "not_empty", "in_list"] as const;
export type Operator = (typeof OPERATORS)[number];
export const conditionsSchema = z.object({
  mode: z.enum(["all", "any"]).default("all"),
  rules: z.array(z.object({
    field: z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.\-[\]]+$/, "Ungültiges Feld"),
    op: z.enum(OPERATORS), value: z.string().max(300).default(""),
  })).max(MAX_RULES).default([]),
});
export type Conditions = z.infer<typeof conditionsSchema>;

// ------------------------------------------------------------------ Aktionen
export const CLAUDE_ACTION_TYPES = ["claude_run", "claude_classify", "claude_draft"] as const;
export const ACTION_TYPES = ["message", "task", "notify", "connector", "claude", "http", ...CLAUDE_ACTION_TYPES] as const;
export type ActionType = (typeof ACTION_TYPES)[number];
export const isClaudeStep = (type: string) => (CLAUDE_ACTION_TYPES as readonly string[]).includes(type);
export const MAX_CLAUDE_STEPS = 4;     // Claude-Schritte je Automation (Kostenschutz)
export const DEFAULT_MAX_PER_DAY = 500;
export const DEFAULT_CLAUDE_PER_HOUR = 20;
export const DEFAULT_CLAUDE_PER_DAY = 100;
const aid = z.string().max(40).default(() => Math.random().toString(36).slice(2, 10));
const onError = z.enum(["stop", "continue"]).default("stop");
/** Verzweigung: Schritt nur ausführen, wenn die Regel erfüllt ist (Felder des Auslösers oder Ergebnisse früherer Claude-Schritte, z. B. claude.bewertung.label). */
export const ruleSchema = z.object({
  field: z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.\-[\]]+$/, "Ungültiges Feld"),
  op: z.enum(OPERATORS), value: z.string().max(300).default(""),
});
export type Rule = z.infer<typeof ruleSchema>;
const runIf = ruleSchema.nullish().transform((v) => v ?? null);
const base = { id: aid, onError, runIf };
export const headerSchema = z.object({ name: z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9-]+$/, "Ungültiger Header-Name"), value: z.string().max(1000) });
export const FORBIDDEN_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection", "upgrade", "te", "trailer", "proxy-authorization"]);

/** Name der Ergebnis-Variable eines Claude-Schritts: {{claude.<name>}} (bzw. .label/.reason bei „bewertet“). */
export const outputVar = (def: string) => z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{0,29}$/, "Variablenname: Kleinbuchstaben, Ziffern und _ (max. 30 Zeichen)").default(def);
export const labelSchema = z.object({
  value: z.string().trim().min(1).max(30).regex(/^[\p{L}\p{N}_-]+$/u, "Ergebnis-Werte: Buchstaben, Ziffern, - und _"),
  description: z.string().trim().max(200).default(""),
});

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("message"), channelId: z.string().min(1).max(40), text: z.string().trim().min(1).max(4000) }),
  z.object({
    ...base, type: z.literal("task"), title: z.string().trim().min(1).max(300), description: z.string().max(4000).default(""),
    assigneeId: z.string().max(80).default(""), dueInDays: z.number().int().min(0).max(3650).nullish().transform((v) => v ?? null),
    priority: z.number().int().min(0).max(4).default(0), projectId: z.string().max(40).nullish().transform((v) => v || null),
  }),
  z.object({ ...base, type: z.literal("notify"), userIds: z.array(z.string().min(1).max(80)).min(1).max(20), title: z.string().trim().min(1).max(200), body: z.string().max(600).default("") }),
  z.object({ ...base, type: z.literal("connector"), tool: z.string().trim().min(1).max(80), input: z.string().max(8000).default("{}") }),
  z.object({ ...base, type: z.literal("claude"), channelId: z.string().min(1).max(40), prompt: z.string().trim().min(1).max(4000) }),
  z.object({
    ...base, type: z.literal("http"), method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).default("POST"), url: z.string().trim().min(1).max(1000),
    headers: z.array(headerSchema).max(10).default([]), body: z.string().max(20_000).default(""), bodyMode: z.enum(["text", "json"]).default("json"),
  }),
  // --- Claude-Schritte (nur mit dem Abo der Besitzerin/des Besitzers und deren Einwilligung; keine Werkzeuge, nur Text)
  z.object({ ...base, type: z.literal("claude_run"), prompt: z.string().trim().min(1).max(4000), output: outputVar("antwort") }),
  z.object({
    ...base, type: z.literal("claude_classify"), prompt: z.string().trim().min(1).max(4000), output: outputVar("bewertung"),
    labels: z.array(labelSchema).min(2).max(8),
  }).superRefine((v, c) => {
    const seen = new Set<string>();
    for (const l of v.labels) { const k = l.value.toLowerCase(); if (seen.has(k)) c.addIssue({ code: "custom", message: `Ergebnis „${l.value}“ kommt doppelt vor`, path: ["labels"] }); seen.add(k); }
  }),
  z.object({
    ...base, type: z.literal("claude_draft"), prompt: z.string().trim().min(1).max(4000), output: outputVar("entwurf"),
    title: z.string().trim().max(200).default(""), recipient: z.string().trim().max(200).default(""),
    target: z.discriminatedUnion("kind", [z.object({ kind: z.literal("channel"), channelId: z.string().min(1).max(40) }), z.object({ kind: z.literal("none") })]).default({ kind: "none" }),
  }),
]);
export type Action = z.infer<typeof actionSchema>;

export const automationInput = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).default(""),
  trigger: triggerSchema,
  conditions: conditionsSchema.default({ mode: "all", rules: [] }),
  actions: z.array(actionSchema).min(1, "Mindestens eine Aktion").max(MAX_ACTIONS).superRefine((a, c) => {
    if (a.filter((x) => isClaudeStep(x.type)).length > MAX_CLAUDE_STEPS) c.addIssue({ code: "custom", message: `Höchstens ${MAX_CLAUDE_STEPS} Claude-Schritte pro Automation` });
    const seen = new Set<string>();
    for (const x of a) if (isClaudeStep(x.type)) { const o = (x as any).output as string; if (seen.has(o)) c.addIssue({ code: "custom", message: `Die Ergebnis-Variable „${o}“ wird von zwei Claude-Schritten verwendet` }); seen.add(o); }
  }),
  maxPerHour: z.number().int().min(1).max(1000).default(DEFAULT_MAX_PER_HOUR),
  maxPerDay: z.number().int().min(1).max(20000).default(DEFAULT_MAX_PER_DAY),
  claudeMaxPerHour: z.number().int().min(1).max(200).default(DEFAULT_CLAUDE_PER_HOUR),
  claudeMaxPerDay: z.number().int().min(1).max(2000).default(DEFAULT_CLAUDE_PER_DAY),
  /** Ausdrückliche Zustimmung der Besitzerin/des Besitzers, dass Claude-Schritte ihr/sein Abo nutzen. undefined = unverändert. */
  claudeConsent: z.boolean().optional(),
  enabled: z.boolean().optional(),
  templateId: z.string().max(40).nullish(),
});
export type AutomationInput = z.infer<typeof automationInput>;

// ------------------------------------------------------------------ Pfade, Vergleiche
export function getPath(obj: unknown, path: string): unknown {
  let cur: any = obj;
  for (const part of path.replace(/\[(\d+)\]/g, ".$1").split(".")) {
    if (cur === null || cur === undefined || typeof cur !== "object") return undefined;
    if (part === "__proto__" || part === "constructor" || part === "prototype") return undefined;
    cur = Object.prototype.hasOwnProperty.call(cur, part) ? cur[part] : undefined;
  }
  return cur;
}

export function stringify(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x !== "object" || x === null)) return v.map(stringify).join(", ");
  try { return JSON.stringify(v); } catch { return ""; }
}

const asNum = (s: string) => { const t = s.trim().replace(",", "."); return t !== "" && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };

export function compare(op: Operator, actual: unknown, expected: string): boolean {
  const a = stringify(actual), e = expected;
  const al = a.toLowerCase().trim(), el = e.toLowerCase().trim();
  switch (op) {
    case "empty": return al === "";
    case "not_empty": return al !== "";
    case "eq": { const x = asNum(a), y = asNum(e); return x !== null && y !== null ? x === y : al === el; }
    case "ne": { const x = asNum(a), y = asNum(e); return x !== null && y !== null ? x !== y : al !== el; }
    case "contains": return el !== "" && al.includes(el);
    case "not_contains": return !al.includes(el);
    case "starts_with": return al.startsWith(el);
    case "ends_with": return al.endsWith(el);
    case "in_list": return e.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).includes(al);
    case "gt": case "gte": case "lt": case "lte": {
      const x = asNum(a), y = asNum(e);
      if (x !== null && y !== null) return op === "gt" ? x > y : op === "gte" ? x >= y : op === "lt" ? x < y : x <= y;
      if (!al || !el) return false;   // Datumstexte (YYYY-MM-DD …) vergleichen sich lexikographisch richtig
      return op === "gt" ? al > el : op === "gte" ? al >= el : op === "lt" ? al < el : al <= el;
    }
  }
}

export interface RuleResult { field: string; op: Operator; expected: string; actual: string; ok: boolean }
export function evalConditions(c: Conditions | null | undefined, payload: unknown): { ok: boolean; results: RuleResult[] } {
  const rules = c?.rules ?? [];
  if (!rules.length) return { ok: true, results: [] };
  const results = rules.map((r) => {
    const actual = getPath(payload, r.field);
    return { field: r.field, op: r.op, expected: r.value, actual: stringify(actual).slice(0, 120), ok: compare(r.op, actual, r.value) };
  });
  return { ok: (c?.mode ?? "all") === "any" ? results.some((r) => r.ok) : results.every((r) => r.ok), results };
}

// ------------------------------------------------------------------ Vorlagen-Texte
export type Escape = "none" | "json" | "url";
/** Erwähnungen in eingesetzten WERTEN entschärfen (fremde Daten dürfen niemanden anpingen). */
export const neutralizeMentions = (s: string) => s.replace(/@(everyone|here)\b/gi, "@​$1").replace(/<@([&!]?)/g, "<​@$1");
const MAX_VALUE = 2000;

export function render(tpl: string, ctx: unknown, escape: Escape = "none"): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_.\-[\]]+)\s*\}\}/g, (_, path: string) => {
    let v = stringify(getPath(ctx, path));
    if (v.length > MAX_VALUE) v = v.slice(0, MAX_VALUE - 1) + "…";
    if (escape === "json") return JSON.stringify(v).slice(1, -1);
    if (escape === "url") return encodeURIComponent(v);
    return neutralizeMentions(v);
  });
}
export const templateVars = (tpl: string): string[] => [...new Set([...tpl.matchAll(/\{\{\s*([a-zA-Z0-9_.\-[\]]+)\s*\}\}/g)].map((m) => m[1]))];

// ------------------------------------------------------------------ Schwärzen von Ereignisdaten fürs Protokoll
const SECRET_KEY = /pass(word|wort)?|secret|token|authorization|api[-_]?key|cookie|bearer|signature|private/i;
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return value.length > 500 ? value.slice(0, 499) + "…" : value;
  if (typeof value !== "object") return value;
  if (depth > 6) return "…";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 60)) out[k] = SECRET_KEY.test(k) ? "••••" : redact(v, depth + 1);
  return out;
}
export function clipEvent(value: unknown): unknown {
  const r = redact(value);
  try { if (JSON.stringify(r).length > MAX_EVENT_BYTES) return { _gekürzt: true, vorschau: JSON.stringify(r).slice(0, 2000) }; } catch { return { _gekürzt: true }; }
  return r;
}

// ------------------------------------------------------------------ Auslöser prüfen
export function keywordList(s: string): string[] { return s.split(/[,;\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean); }

/** Passt das Ereignis zu den Einstellungen des Auslösers (Kanal, Stichwort, Projekt, Phase …)? Bedingungen kommen danach. */
export function matchesTrigger(t: Trigger, eventType: string, payload: any): boolean {
  if (t.type !== eventType) return false;
  switch (t.type) {
    case "message": {
      if (t.channelId && payload?.message?.channel_id !== t.channelId) return false;
      const kws = keywordList(t.keywords);
      if (!kws.length) return true;
      const text = String(payload?.message?.content ?? "").toLowerCase();
      return kws.some((k) => text.includes(k));
    }
    case "task.created": case "task.done": return !t.projectId || payload?.task?.project_id === t.projectId;
    case "customer.created": return t.kind === "any" || payload?.customer?.kind === t.kind;
    case "deal.stage": return !t.stage || payload?.deal?.stage === t.stage;
    case "form.submitted": return !t.formId || payload?.form?.id === t.formId;
    default: return true;
  }
}

// ------------------------------------------------------------------ Schleifenschutz
export interface LoopInfo { depth: number; chain: string[] }
export function loopBlock(automationId: string, e: LoopInfo): string | null {
  if (e.chain.includes(automationId)) return "Schleifenschutz: Diese Automation hat die Kette selbst ausgelöst.";
  if (e.depth >= MAX_DEPTH) return `Schleifenschutz: maximale Tiefe ${MAX_DEPTH} erreicht (Automationen lösen sich gegenseitig aus).`;
  return null;
}
export const parseChain = (s: string | null | undefined) => (s ? s.split(",").filter(Boolean) : []);

// ------------------------------------------------------------------ Cron (5 Felder)
export interface Cron { minute: Set<number>; hour: Set<number>; dom: Set<number>; month: Set<number>; dow: Set<number>; domAny: boolean; dowAny: boolean }
function parseField(src: string, min: number, max: number, dow = false): Set<number> | null {
  const out = new Set<number>();
  for (const part of src.split(",")) {
    const m = part.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/);
    if (!m) return null;
    const step = m[2] ? Number(m[2]) : 1;
    if (step < 1) return null;
    let lo: number, hi: number;
    if (m[1] === "*") { lo = min; hi = max; }
    else if (m[1].includes("-")) { [lo, hi] = m[1].split("-").map(Number); }
    else { lo = Number(m[1]); hi = m[2] ? max : lo; }
    if (dow) { if (hi === 7 && lo === 7) { lo = 0; hi = 0; } }
    if (lo < min || hi > (dow ? 7 : max) || lo > hi) return null;
    for (let v = lo; v <= hi; v += step) out.add(dow && v === 7 ? 0 : v);
  }
  return out.size ? out : null;
}
export function parseCron(src: string): Cron | null {
  const f = src.trim().split(/\s+/);
  if (f.length !== 5) return null;
  const minute = parseField(f[0], 0, 59), hour = parseField(f[1], 0, 23), dom = parseField(f[2], 1, 31), month = parseField(f[3], 1, 12), dow = parseField(f[4], 0, 6, true);
  if (!minute || !hour || !dom || !month || !dow) return null;
  return { minute, hour, dom, month, dow, domAny: f[2] === "*", dowAny: f[4] === "*" };
}
function cronMatchesWall(c: Cron, w: { m: number; d: number; h: number; mi: number; wd: number }): boolean {
  if (!c.minute.has(w.mi) || !c.hour.has(w.h) || !c.month.has(w.m)) return false;
  const d = c.dom.has(w.d), wd = c.dow.has(w.wd);
  return c.domAny && c.dowAny ? true : c.domAny ? wd : c.dowAny ? d : d || wd;  // Vixie-Cron: beide eingeschränkt → ODER
}
export const cronMatches = (c: Cron, at: Date, zone: string) => cronMatchesWall(c, wallClock(at.getTime(), zone));

/** Nächster Zeitpunkt (nach `from`), an dem der Zeitplan feuert; null, wenn es innerhalb eines Jahres keinen gibt. */
export function nextSchedule(t: Extract<Trigger, { type: "schedule" }>, from: Date, lastRun?: Date | null): Date | null {
  if (t.mode === "interval") return new Date((lastRun ?? from).getTime() + t.everyMinutes * 60_000);
  const zone = isValidTz(t.tz) ? t.tz : "Europe/Berlin";
  const w0 = wallClock(from.getTime(), zone);
  let naive = Date.UTC(w0.y, w0.m - 1, w0.d, w0.h, w0.mi) + 60_000;
  const cron = t.mode === "cron" ? parseCron(t.cron) : null;
  const [hh, mm] = t.time.split(":").map(Number);
  const isoDays = new Set(t.days);
  for (let i = 0; i < 366 * 1440; i++, naive += 60_000) {
    const d = new Date(naive);
    const w = { m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() };
    const ok = cron ? cronMatchesWall(cron, w)
      : w.h === hh && w.mi === mm && (t.mode === "daily" || isoDays.has(w.wd === 0 ? 7 : w.wd));
    if (ok) return new Date(zonedToUtc(d.getUTCFullYear(), w.m, w.d, w.h, w.mi, 0, zone));
  }
  return null;
}

/** Feuert ein Zeitplan (daily/weekly/cron) in genau dieser Minute? (interval wird über last_scheduled_at geregelt) */
export function scheduleDueNow(t: Extract<Trigger, { type: "schedule" }>, now: Date): boolean {
  const zone = isValidTz(t.tz) ? t.tz : "Europe/Berlin";
  const w = wallClock(now.getTime(), zone);
  if (t.mode === "cron") { const c = parseCron(t.cron); return !!c && cronMatchesWall(c, w); }
  if (t.mode === "interval") return false;
  const [hh, mm] = t.time.split(":").map(Number);
  if (w.h !== hh || w.mi !== mm) return false;
  return t.mode === "daily" || t.days.includes(w.wd === 0 ? 7 : w.wd);
}

/** Lokales Datum (YYYY-MM-DD) und Uhrzeit (HH:MM) in einer Zeitzone. */
export function localDateTime(now: Date, zone: string): { date: string; time: string } {
  const w = wallClock(now.getTime(), isValidTz(zone) ? zone : "Europe/Berlin");
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${w.y}-${p(w.m)}-${p(w.d)}`, time: `${p(w.h)}:${p(w.mi)}` };
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// ------------------------------------------------------------------ Felder je Auslöser (für Bedingungs-Auswahl und Variablen)
export interface FieldDef { path: string; kind: "text" | "number" | "date" | "bool" | "id" }
const f = (path: string, kind: FieldDef["kind"] = "text"): FieldDef => ({ path, kind });
const COMMON: FieldDef[] = [f("guild.name"), f("owner.name"), f("now.date", "date"), f("now.time")];
export const TRIGGER_FIELDS: Record<TriggerType, FieldDef[]> = {
  message: [f("message.content"), f("message.channel_name"), f("message.channel_id", "id"), f("message.author_name"), f("message.author_id", "id"), f("message.is_bot", "bool"), f("message.link")],
  "task.created": [f("task.key"), f("task.title"), f("task.description"), f("task.status"), f("task.priority", "number"), f("task.assignee_name"), f("task.assignee_id", "id"), f("task.due_date", "date"), f("task.labels"), f("task.project_id", "id"), f("task.link")],
  "task.done": [f("task.key"), f("task.title"), f("task.description"), f("task.status"), f("task.priority", "number"), f("task.assignee_name"), f("task.assignee_id", "id"), f("task.due_date", "date"), f("task.labels"), f("task.project_id", "id"), f("task.link")],
  "task.due": [f("task.key"), f("task.title"), f("task.description"), f("task.status"), f("task.priority", "number"), f("task.assignee_name"), f("task.assignee_id", "id"), f("task.due_date", "date"), f("task.labels"), f("task.project_id", "id"), f("task.link")],
  "invoice.paid": [f("invoice.number"), f("invoice.customer"), f("invoice.email"), f("invoice.subject"), f("invoice.gross"), f("invoice.gross_cents", "number"), f("invoice.currency"), f("invoice.due_date", "date"), f("invoice.link")],
  "invoice.overdue": [f("invoice.number"), f("invoice.customer"), f("invoice.email"), f("invoice.subject"), f("invoice.gross"), f("invoice.gross_cents", "number"), f("invoice.currency"), f("invoice.due_date", "date"), f("invoice.days_overdue", "number"), f("invoice.link")],
  "event.start": [f("event.title"), f("event.location"), f("event.start"), f("event.date", "date"), f("event.time"), f("event.all_day", "bool"), f("event.link")],
  "customer.created": [f("customer.name"), f("customer.kind"), f("customer.email"), f("customer.phone"), f("customer.city"), f("customer.source"), f("customer.link")],
  "deal.stage": [f("deal.title"), f("deal.stage"), f("deal.from_stage"), f("deal.value"), f("deal.value_cents", "number"), f("deal.probability", "number"), f("deal.link")],
  "form.submitted": [f("form.name"), f("form.summary"), f("form.data"), f("form.submission_id", "id")],
  webhook: [f("webhook.body"), f("webhook.query")],
  schedule: [f("schedule.date", "date"), f("schedule.time"), f("schedule.weekday")],
};
export const fieldsFor = (t: TriggerType): FieldDef[] => [...TRIGGER_FIELDS[t], ...COMMON];

// ------------------------------------------------------------------ Beispieldaten (Testlauf)
export function sampleEvent(t: TriggerType, now = new Date()): Record<string, any> {
  const date = now.toISOString().slice(0, 10), time = now.toISOString().slice(11, 16);
  const task = { id: "sample-task", key: "NX-42", title: "Angebot an Muster GmbH senden", description: "Bitte bis Freitag raus.", status: "todo", priority: 2, assignee_id: "sample-user", assignee_name: "Alex Beispiel", due_date: addDays(date, 1), labels: "Vertrieb", project_id: null, link: "#/tasks" };
  const invoice = { id: "sample-inv", number: "RE-2026-0042", customer: "Muster GmbH", email: "buchhaltung@muster.example", subject: "Webdesign Relaunch", gross_cents: 119000, gross: "1.190,00 €", currency: "EUR", due_date: addDays(date, -3), days_overdue: 3, link: "#/invoices" };
  const base = { guild: { name: "Mein Team" }, owner: { name: "Du" }, now: { date, time } };
  switch (t) {
    case "message": return { ...base, message: { content: "Das ist dringend: Kunde wartet auf Rückmeldung", channel_id: "sample-channel", channel_name: "allgemein", author_name: "Alex Beispiel", author_id: "sample-user", is_bot: false, link: "#/channel" } };
    case "task.created": case "task.done": case "task.due": return { ...base, task };
    case "invoice.paid": return { ...base, invoice: { ...invoice, days_overdue: 0 } };
    case "invoice.overdue": return { ...base, invoice };
    case "event.start": return { ...base, event: { title: "Kick-off mit Muster GmbH", location: "Büro Berlin", start: `${date} 10:00`, date, time: "10:00", all_day: false, link: "#/calendar" } };
    case "customer.created": return { ...base, customer: { id: "sample-cust", kind: "contact", name: "Erika Mustermann", email: "erika@muster.example", phone: "+49 30 123456", city: "Berlin", source: "Webseite", link: "#/crm" } };
    case "deal.stage": return { ...base, deal: { id: "sample-deal", title: "Relaunch Muster GmbH", stage: "gewonnen", from_stage: "verhandlung", value_cents: 1250000, value: "12.500,00 €", probability: 100, link: "#/crm" } };
    case "form.submitted": return { ...base, form: { id: "sample-form", submission_id: "sample-sub", name: "Kontaktformular", data: { name: "Erika Mustermann", email: "erika@muster.example", nachricht: "Wir brauchen bis Ende des Monats ein Angebot für einen Relaunch (Budget ca. 15.000 €). Bitte meldet euch schnell." },
      summary: "name: Erika Mustermann\nemail: erika@muster.example\nnachricht: Wir brauchen bis Ende des Monats ein Angebot für einen Relaunch (Budget ca. 15.000 €). Bitte meldet euch schnell." } };
    case "webhook": return { ...base, webhook: { body: { event: "order.created", customer: "Erika", total: 49.9, message: "Neue Bestellung #1001" }, query: {} } };
    case "schedule": return { ...base, schedule: { date, time, weekday: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][now.getUTCDay()] } };
  }
}

export const WEEKDAYS_DE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const eur = (cents: number, currency = "EUR") => { try { return new Intl.NumberFormat("de-DE", { style: "currency", currency }).format(cents / 100); } catch { return `${(cents / 100).toFixed(2)} ${currency}`; } };

// ------------------------------------------------------------------ Serverseitige Vorlagen (für Claude-Werkzeug und Web)
/** `toChannel` (nur in Vorlagen): Beim Anlegen wird der gewählte Kanal als Ziel des Entwurfs eingesetzt. */
export interface Template { id: string; trigger: any; conditions?: any; actions: any[] }
export const TEMPLATES: Template[] = [
  { id: "invoice_paid_thanks", trigger: { type: "invoice.paid" }, actions: [
    { type: "message", channelId: "", text: "💶 Rechnung {{invoice.number}} von {{invoice.customer}} ({{invoice.gross}}) ist bezahlt – vielen Dank!" },
  ] },
  { id: "invoice_overdue_task", trigger: { type: "invoice.overdue", daysAfter: 1, time: "08:00" }, actions: [
    { type: "task", title: "Mahnung prüfen: {{invoice.number}} ({{invoice.customer}})", description: "Rechnung {{invoice.number}} über {{invoice.gross}} war fällig am {{invoice.due_date}}.", assigneeId: "owner", dueInDays: 1, priority: 3 },
    { type: "notify", userIds: ["owner"], title: "Rechnung überfällig: {{invoice.number}}", body: "{{invoice.customer}} – {{invoice.gross}}" },
  ] },
  { id: "deal_won", trigger: { type: "deal.stage", stage: "gewonnen" }, actions: [
    { type: "message", channelId: "", text: "🎉 Deal gewonnen: {{deal.title}} ({{deal.value}})" },
    { type: "task", title: "Onboarding starten: {{deal.title}}", assigneeId: "owner", dueInDays: 2, priority: 2 },
  ] },
  { id: "new_customer_task", trigger: { type: "customer.created" }, actions: [
    { type: "task", title: "Willkommen sagen: {{customer.name}}", description: "Neuer Kunde ({{customer.email}}). Kurz melden und Bedarf klären.", assigneeId: "owner", dueInDays: 1, priority: 2 },
  ] },
  { id: "task_due_reminder", trigger: { type: "task.due", daysBefore: 1, time: "08:00" }, actions: [
    { type: "notify", userIds: ["{{task.assignee_id}}"], title: "Morgen fällig: {{task.title}}", body: "{{task.key}} ist am {{task.due_date}} fällig." },
  ] },
  { id: "weekly_summary", trigger: { type: "schedule", mode: "weekly", days: [1], time: "09:00" }, actions: [
    { type: "claude", channelId: "", prompt: "Fasse die offenen und überfälligen Aufgaben sowie die offenen Rechnungen dieses Servers kurz zusammen und nenne die drei wichtigsten nächsten Schritte." },
  ] },
  { id: "event_starting", trigger: { type: "event.start", offsetMinutes: 15 }, actions: [
    { type: "message", channelId: "", text: "⏰ In 15 Minuten: {{event.title}} ({{event.time}} Uhr) {{event.location}}" },
  ] },
  { id: "keyword_alert", trigger: { type: "message", keywords: "dringend, eilig, notfall" }, actions: [
    { type: "task", title: "Dringend: {{message.content}}", description: "Aus #{{message.channel_name}} von {{message.author_name}}.", assigneeId: "owner", dueInDays: 0, priority: 4 },
    { type: "notify", userIds: ["owner"], title: "Dringende Nachricht in #{{message.channel_name}}", body: "{{message.author_name}}: {{message.content}}" },
  ] },
  { id: "webhook_to_message", trigger: { type: "webhook" }, actions: [
    { type: "message", channelId: "", text: "🔔 {{webhook.body.message}}" },
  ] },
  { id: "task_done_http", trigger: { type: "task.done" }, actions: [
    { type: "http", method: "POST", url: "https://example.com/hook", bodyMode: "json", body: "{\"task\":\"{{task.key}}\",\"title\":\"{{task.title}}\"}", headers: [] },
  ] },
  // ---- Mit Claude (Abo der Besitzerin/des Besitzers, Einwilligung nötig; Außenwirkung nur nach Freigabe)
  { id: "ai_form_triage", trigger: { type: "form.submitted" }, actions: [
    { type: "claude_classify", output: "bewertung", prompt: "Bewerte die folgende Anfrage aus unserem Kontaktformular für ein Agentur-/Dienstleistungsgeschäft nach Kaufabsicht und Dringlichkeit: heiß = konkreter Bedarf mit Budget oder Termin, warm = Interesse ohne klaren Zeitplan, kalt = vage, Spam oder kein Bezug.\n\nFormular: {{form.name}}\nAnfrage:\n{{form.summary}}",
      labels: [{ value: "heiß", description: "konkreter Bedarf, Budget oder Termin genannt" }, { value: "warm", description: "echtes Interesse, aber kein klarer Zeitplan" }, { value: "kalt", description: "vage, Spam oder ohne Bezug zu unserem Angebot" }] },
    { type: "task", title: "Anfrage ({{claude.bewertung.label}}): {{form.name}}", description: "Einschätzung von Claude: {{claude.bewertung.reason}}\n\n{{form.summary}}", assigneeId: "owner", dueInDays: 1, priority: 2 },
    { type: "claude_draft", output: "entwurf", title: "Antwort auf Formularanfrage", recipient: "{{form.data.email}}", target: { kind: "none" },
      prompt: "Schreibe einen kurzen, freundlichen und konkreten Antwortentwurf (Du/Sie passend zum Ton der Anfrage, höchstens 120 Wörter) auf die Anfrage {{form.summary}}. Stelle höchstens zwei Rückfragen und schlage einen Telefontermin vor. Sage keine Preise zu." },
    { type: "notify", userIds: ["owner"], title: "Heiße Anfrage: {{form.name}}", body: "{{claude.bewertung.reason}}", runIf: { field: "claude.bewertung.label", op: "eq", value: "heiß" } },
  ] },
  { id: "ai_webhook_triage", trigger: { type: "webhook" }, actions: [
    { type: "claude_classify", output: "dringlichkeit", prompt: "Ordne diese eingehende Support-Meldung eines externen Systems ein: dringend = Ausfall, Zahlungs- oder Datenproblem; normal = übliche Frage oder Wunsch; spam = Werbung oder Unsinn.\n\nMeldung: {{webhook.body.message}}",
      labels: [{ value: "dringend", description: "Ausfall, Zahlungs- oder Datenproblem" }, { value: "normal", description: "übliche Frage oder Wunsch" }, { value: "spam", description: "Werbung oder Unsinn" }] },
    { type: "message", channelId: "", text: "🚨 Dringende Meldung: {{webhook.body.message}}\nEinschätzung: {{claude.dringlichkeit.reason}}", runIf: { field: "claude.dringlichkeit.label", op: "eq", value: "dringend" } },
    { type: "task", title: "Support: {{webhook.body.message}}", description: "Einschätzung von Claude ({{claude.dringlichkeit.label}}): {{claude.dringlichkeit.reason}}", assigneeId: "owner", dueInDays: 2, priority: 1, runIf: { field: "claude.dringlichkeit.label", op: "eq", value: "normal" } },
  ] },
  { id: "ai_overdue_dunning", trigger: { type: "invoice.overdue", daysAfter: 3, time: "08:00" }, actions: [
    { type: "claude_draft", output: "erinnerung", title: "Zahlungserinnerung {{invoice.number}}", recipient: "{{invoice.email}}", target: { kind: "none" },
      prompt: "Formuliere eine freundliche, sachliche Zahlungserinnerung (höchstens 90 Wörter, ohne Drohungen) zur Rechnung {{invoice.number}} über {{invoice.gross}} an {{invoice.customer}}. Sie war am {{invoice.due_date}} fällig. Bitte um Überweisung oder kurze Rückmeldung, falls sich die Zahlung gekreuzt hat." },
    { type: "task", title: "Zahlungserinnerung freigeben: {{invoice.number}} ({{invoice.customer}})", description: "Claude hat einen Entwurf vorbereitet – bitte unter Automationen → Freigaben prüfen und senden.", assigneeId: "owner", dueInDays: 1, priority: 2 },
  ] },
  { id: "ai_new_customer_welcome", trigger: { type: "customer.created" }, actions: [
    { type: "claude_draft", output: "begruessung", title: "Willkommen {{customer.name}}", recipient: "{{customer.email}}", target: { kind: "none" },
      prompt: "Schreibe eine kurze, persönliche Willkommensnachricht (höchstens 80 Wörter) an {{customer.name}}, die gerade als neuer Kontakt angelegt wurde (Quelle: {{customer.source}}, Ort: {{customer.city}}). Biete ein kurzes Kennenlernen an. Erfinde keine Fakten über die Person." },
  ] },
  { id: "ai_message_reply", trigger: { type: "message", keywords: "anfrage, frage, problem, hilfe" }, actions: [
    { type: "claude_draft", output: "antwort", title: "Antwortvorschlag für {{message.author_name}}", recipient: "{{message.author_name}}", target: { kind: "none" }, toChannel: true,
      prompt: "Fasse die Nachricht in einem Satz zusammen und schlage dann eine hilfreiche, höfliche Antwort vor (höchstens 100 Wörter). Nachricht von {{message.author_name}} in #{{message.channel_name}}: {{message.content}}" },
  ] },
];
