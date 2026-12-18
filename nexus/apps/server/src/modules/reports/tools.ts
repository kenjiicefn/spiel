/** Claude-Werkzeuge der Berichte. Laufen mit den Rechten von ctx.userId – Claude sieht nie mehr als die Person, die fragt. */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { METRICS, METRIC_BY_ID, describeResult, rangeText, type MetricResult } from "./logic.js";
import { makeCtx, runMetrics } from "./service.js";
import { parseRange } from "./routes.js";
import * as dash from "./dashboards.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, i: any) => { const g = i?.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return String(g); };
const rangeProps = {
  preset: { type: "string", enum: ["today", "7d", "30d", "90d", "this_week", "last_week", "this_month", "last_month", "this_quarter", "last_quarter", "this_year", "last_year", "custom"], description: "Zeitraum (Standard: 30d). „custom“ braucht from und to." },
  from: str("Beginn YYYY-MM-DD (nur bei custom)"), to: str("Ende YYYY-MM-DD, inklusive (nur bei custom)"),
};
const rangeOf = (i: any) => parseRange({ preset: typeof i?.preset === "string" ? i.preset : "30d", from: i?.from, to: i?.to });

export const tools: ToolDef[] = [
  {
    name: "report_metrics",
    description: "Listet alle Kennzahlen, die du im Bereich Berichte abfragen kannst (ID, Name, Einheit, ob Verlauf/Aufteilung/Zahl).",
    input_schema: { type: "object", properties: {} },
    run: async () => METRICS.map((m) => ({ id: m.id, name: m.label, group: m.group, unit: m.unit === "cents" ? "Cent (EUR)" : m.unit === "minutes" ? "Minuten" : "Anzahl", shape: m.shape, snapshot: !!m.snapshot, description: m.description })),
  },
  {
    name: "report_query",
    description: "Fragt eine Kennzahl für einen Zeitraum ab (z. B. revenue, tasks_done, time_by_customer, pipeline_by_stage) – mit Summe, Vorperiode, Veränderung in % und Verlauf bzw. den größten Zeilen. Geld in Cent. Es werden nur Daten geliefert, die die fragende Person sehen darf (Zeiterfassung: ohne Verwaltungsrecht nur eigene Einträge, Chat: nur sichtbare Kanäle).",
    input_schema: { type: "object", properties: { metric: str("Kennzahl-ID, siehe report_metrics"), guild_id: str("Server-ID (optional)"), ...rangeProps }, required: ["metric"] },
    run: async (ctx, i) => {
      const def = METRIC_BY_ID.get(String(i.metric)); if (!def) throw bad("Unbekannte Kennzahl – report_metrics zeigt die Liste");
      const c = await makeCtx(ctx.userId, gid(ctx, i)); const range = rangeOf(i);
      const r = (await runMetrics(c, [def.id], range))[def.id] as MetricResult;
      if (!r || !("total" in r)) throw bad("Kennzahl konnte nicht berechnet werden");
      return { metric: def.id, name: def.label, unit: def.unit, range: { from: range.from, to: range.to, previous: range.prev, grain: range.grain }, total: r.total, previous: r.previous, change_percent: r.change == null ? null : Math.round(r.change * 10) / 10, scope: r.scope, series: r.series, rows: r.rows?.slice(0, 20), text: describeResult(def, r, 5) };
    },
  },
  {
    name: "report_summary",
    description: "Fasst ein gespeichertes Dashboard (oder, ohne dashboard_id, die wichtigsten Kennzahlen: Umsatz, offene Posten, Pipeline, Aufgaben, Zeit) für einen Zeitraum in Text zusammen – mit Vergleich zur Vorperiode. Gut für „Wie lief die Woche?“.",
    input_schema: { type: "object", properties: { dashboard_id: str("Dashboard-ID (optional, siehe report_dashboards)"), guild_id: str("Server-ID (optional)"), ...rangeProps } },
    run: async (ctx, i) => {
      const g = gid(ctx, i); const c = await makeCtx(ctx.userId, g); const range = rangeOf(i);
      let name = "Überblick"; let ids = ["revenue", "outstanding_by_customer", "overdue_by_customer", "pipeline_by_stage", "tasks_done", "tasks_overdue_by_assignee", "time_minutes", "social_published", "chat_messages"];
      if (i.dashboard_id) { const d = await dash.getDashboard(ctx.userId, g, String(i.dashboard_id)); name = d.name; ids = [...new Set(d.tiles.map((t) => t.metric))]; }
      const res = await runMetrics(c, ids, range);
      const lines = ids.map((m) => { const def = METRIC_BY_ID.get(m)!; const r = res[m] as MetricResult; return "total" in r ? describeResult(def, r, 3) : `**${def.label}:** nicht verfügbar`; });
      return { text: `**${name}** · ${rangeText(range)} (Vorperiode: ${rangeText(range.prev)})\n\n${lines.join("\n\n")}` };
    },
  },
  {
    name: "report_dashboards",
    description: "Listet die gespeicherten Dashboards, die die Person sehen darf (eigene und geteilte), mit Kacheln.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => (await dash.listDashboards(ctx.userId, gid(ctx, i))).map((d) => ({ id: d.id, name: d.name, visibility: d.visibility, mine: d.mine, tiles: d.tiles.map((t) => ({ metric: t.metric, kind: t.kind, title: t.title })) })),
  },
  {
    name: "report_schedule",
    description: "Richtet den geplanten Versand eines Dashboards ein (wöchentlich oder monatlich) als Benachrichtigung an die Person oder als Chat-Nachricht in einen Kanal. Vor dem Anlegen bestätigen lassen.",
    needsApproval: true,
    input_schema: { type: "object", properties: {
      dashboard_id: str("Dashboard-ID"), frequency: { type: "string", enum: ["weekly", "monthly"] }, weekday: { type: "number", description: "0 = Sonntag … 6 = Samstag (wöchentlich, Standard 1 = Montag)" },
      day_of_month: { type: "number", description: "1–28 (monatlich)" }, hour: { type: "number", description: "Uhrzeit 0–23 (Berlin), Standard 8" },
      channel_id: str("Kanal-ID für Versand als Chat-Nachricht (sonst Benachrichtigung)"), guild_id: str("Server-ID (optional)"),
    }, required: ["dashboard_id", "frequency"] },
    run: async (ctx, i) => {
      const s = await dash.createSchedule(ctx.userId, gid(ctx, i), { dashboard_id: i.dashboard_id, frequency: i.frequency, weekday: i.weekday, day_of_month: i.day_of_month, hour: i.hour, target: i.channel_id ? "channel" : "notification", channel_id: i.channel_id });
      return { id: s.id, next_run_at: s.next_run_at, target: s.target };
    },
  },
];

