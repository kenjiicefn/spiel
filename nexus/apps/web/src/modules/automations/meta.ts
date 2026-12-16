// Katalog der Auslöser/Aktionen (Symbole, Farben, Standardwerte) und Typen der Automationen-API. Texte kommen aus i18n.
import { t } from "../../i18n";
import {
  MessageSquare, CheckSquare, CheckCircle2, Clock, Receipt, AlertTriangle, CalendarClock, UserPlus, TrendingUp, Webhook, Timer, Bell, Plug, Sparkles, Globe, ListPlus, Send,
  type LucideIcon,
} from "lucide-react";

export const COLOR = "#14c8a8";

export type TriggerType = "message" | "task.created" | "task.done" | "task.due" | "invoice.paid" | "invoice.overdue" | "event.start" | "customer.created" | "deal.stage" | "webhook" | "schedule";
export type ActionType = "message" | "task" | "notify" | "connector" | "claude" | "http";
export type Operator = "eq" | "ne" | "contains" | "not_contains" | "starts_with" | "ends_with" | "gt" | "gte" | "lt" | "lte" | "empty" | "not_empty" | "in_list";

export interface Trigger { type: TriggerType; [k: string]: any }
export interface Rule { field: string; op: Operator; value: string }
export interface Conditions { mode: "all" | "any"; rules: Rule[] }
export interface Action { id: string; type: ActionType; onError?: "stop" | "continue"; [k: string]: any }
export interface Flow {
  id: string; guildId: string; name: string; description: string; enabled: boolean; trigger: Trigger; conditions: Conditions; actions: Action[]; maxPerHour: number;
  ownerId: string; ownerName: string; mine: boolean; templateId: string | null; pausedReason: string | null; runCount: number; errorCount: number;
  lastRunAt: string | null; lastStatus: string | null; lastError: string | null; hasWebhook: boolean; nextRun: string | null; createdAt: string; updatedAt: string;
}
export interface Step { i: number; id: string; type: string; status: "ok" | "error" | "skipped"; message: string; ms: number }
export interface Run { id: string; status: "ok" | "error" | "skipped" | "limited" | "blocked"; test: boolean; dry: boolean; triggerType: string; depth: number; event: any; steps: Step[]; error: string | null; startedAt: string; finishedAt: string | null; ms: number | null }
export interface FieldDef { path: string; kind: "text" | "number" | "date" | "bool" | "id" }
export interface Meta {
  triggers: { type: TriggerType; fields: FieldDef[] }[]; operators: Operator[]; actionTypes: ActionType[]; dealStages: string[];
  templates: { id: string; trigger: any; conditions?: any; actions: any[] }[]; projects: { id: string; name: string }[];
  limits: { maxActions: number; maxRules: number; maxDepth: number; defaultPerHour: number; keepRuns: number };
  connectorTools: { name: string; description: string; needsApproval: boolean }[]; hasAbo: boolean; canUseClaude: boolean; canModerate: boolean; me: string;
}

export const MASK = "••••••";

export const TRIGGERS: { type: TriggerType; icon: LucideIcon; color: string }[] = [
  { type: "message", icon: MessageSquare, color: "#0a84ff" },
  { type: "task.created", icon: ListPlus, color: "#30d158" },
  { type: "task.done", icon: CheckCircle2, color: "#30d158" },
  { type: "task.due", icon: Clock, color: "#ff9f0a" },
  { type: "invoice.paid", icon: Receipt, color: "#34c759" },
  { type: "invoice.overdue", icon: AlertTriangle, color: "#ff453a" },
  { type: "event.start", icon: CalendarClock, color: "#ff375f" },
  { type: "customer.created", icon: UserPlus, color: "#5e5ce6" },
  { type: "deal.stage", icon: TrendingUp, color: "#bf5af2" },
  { type: "webhook", icon: Webhook, color: "#64d2ff" },
  { type: "schedule", icon: Timer, color: "#ffd60a" },
];
export const triggerMeta = (type: string) => TRIGGERS.find((x) => x.type === type) ?? TRIGGERS[0];
export const triggerLabel = (type: string) => t(`automations.trigger.${type.replace(".", "_")}`);

export const ACTIONS: { type: ActionType; icon: LucideIcon; color: string }[] = [
  { type: "message", icon: Send, color: "#0a84ff" },
  { type: "task", icon: CheckSquare, color: "#30d158" },
  { type: "notify", icon: Bell, color: "#ff9f0a" },
  { type: "connector", icon: Plug, color: "#64d2ff" },
  { type: "claude", icon: Sparkles, color: "#d97757" },
  { type: "http", icon: Globe, color: "#8e8ef5" },
];
export const actionMeta = (type: string) => ACTIONS.find((x) => x.type === type) ?? ACTIONS[0];
export const actionLabel = (type: string) => t(`automations.action.${type}`);

export const OPERATORS: Operator[] = ["eq", "ne", "contains", "not_contains", "starts_with", "ends_with", "gt", "gte", "lt", "lte", "empty", "not_empty", "in_list"];
export const opLabel = (op: string) => t(`automations.op.${op}`);
export const NO_VALUE_OPS = new Set<Operator>(["empty", "not_empty"]);

export const fieldLabel = (path: string) => {
  const k = `automations.f.${path.replace(/[.[\]]/g, "_")}`;
  const v = t(k);
  return v === k ? path : v;
};

export const uid = () => Math.random().toString(36).slice(2, 10);

export const defaultTrigger = (type: TriggerType): Trigger => {
  switch (type) {
    case "message": return { type, channelId: null, keywords: "" };
    case "task.created": case "task.done": return { type, projectId: null };
    case "task.due": return { type, daysBefore: 1, time: "08:00", tz: "Europe/Berlin" };
    case "invoice.overdue": return { type, daysAfter: 1, time: "08:00", tz: "Europe/Berlin" };
    case "event.start": return { type, offsetMinutes: 15 };
    case "customer.created": return { type, kind: "any" };
    case "deal.stage": return { type, stage: null };
    case "schedule": return { type, mode: "daily", time: "09:00", days: [1, 2, 3, 4, 5], everyMinutes: 60, cron: "0 9 * * 1-5", tz: "Europe/Berlin" };
    default: return { type };
  }
};

export const defaultAction = (type: ActionType, channelId = ""): Action => {
  const id = uid();
  switch (type) {
    case "message": return { id, type, channelId, text: "" };
    case "task": return { id, type, title: "", description: "", assigneeId: "owner", dueInDays: 1, priority: 0, projectId: null };
    case "notify": return { id, type, userIds: ["owner"], title: "", body: "" };
    case "connector": return { id, type, tool: "", input: "{}" };
    case "claude": return { id, type, channelId, prompt: "" };
    case "http": return { id, type, method: "POST", url: "https://", headers: [], body: "", bodyMode: "json" };
  }
};

/** Kurzbeschreibung des Auslösers für Karten (z. B. „Rechnung bezahlt“, „Täglich um 09:00“). */
export function triggerSummary(tr: Trigger): string {
  switch (tr.type) {
    case "schedule":
      return tr.mode === "daily" ? t("automations.sum.daily", { time: tr.time })
        : tr.mode === "weekly" ? t("automations.sum.weekly", { days: (tr.days ?? []).map((d: number) => t(`automations.day.${d}`)).join(", "), time: tr.time })
        : tr.mode === "interval" ? t("automations.sum.interval", { n: tr.everyMinutes }) : t("automations.sum.cron", { cron: tr.cron });
    case "task.due": return tr.daysBefore === 0 ? t("automations.sum.due0") : tr.daysBefore > 0 ? t("automations.sum.dueBefore", { n: tr.daysBefore }) : t("automations.sum.dueAfter", { n: -tr.daysBefore });
    case "invoice.overdue": return t("automations.sum.overdue", { n: tr.daysAfter });
    case "event.start": return tr.offsetMinutes === 0 ? t("automations.sum.event0") : t("automations.sum.eventBefore", { n: tr.offsetMinutes });
    case "message": return tr.keywords ? t("automations.sum.messageKw", { kw: tr.keywords }) : triggerLabel(tr.type);
    case "deal.stage": return tr.stage ? t("automations.sum.dealStage", { stage: t(`automations.stage.${tr.stage}`) }) : triggerLabel(tr.type);
    default: return triggerLabel(tr.type);
  }
}

export const COMMON_TZ = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Europe/London", "UTC"];
