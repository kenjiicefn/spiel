/** Claude-Werkzeuge der Team-Arbeit. Laufen mit den Rechten von ctx.userId; es gibt keinen Parameter für eine andere Person – Claude arbeitet nur an den eigenen Aufgaben. */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import * as team from "./service.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, i: any) => {
  const g = i?.guild_id ?? ctx.guildId;
  if (!g) throw bad("guild_id fehlt");
  return String(g);
};
const ref = (i: any) => {
  const r = String(i?.task ?? "").trim();
  if (!r) throw bad("task fehlt (Kürzel wie NX-12 oder ID)");
  return r.slice(0, 80);
};

export const tools: ToolDef[] = [
  {
    name: "my_work_tasks",
    description: "Listet NUR deine eigenen, dir zugewiesenen offenen Aufgaben (Kürzel, Status, Fälligkeit, ob schon an Claude übergeben). Andere Aufgaben gehören anderen Personen – daran arbeitest du nicht.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => team.myTasks(gid(ctx, i), ctx.userId),
  },
  {
    name: "team_status",
    description: "Zeigt, wer im Team woran arbeitet: pro Person Aufgabe, Branch, letzter Commit, ob Claude läuft, geänderte Dateinamen, plus Konflikte (dieselbe Datei bei mehreren Personen). Nur Metadaten, nie Dateiinhalte. Vor größeren Änderungen aufrufen.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => team.teamSummary(gid(ctx, i), ctx.userId),
  },
  {
    name: "start_task_work",
    description: "Meldet, dass du jetzt an einer deiner eigenen Aufgaben arbeitest (setzt sie auf „in Arbeit“ und verknüpft sie mit deinem Branch). Nur für Aufgaben, die dir zugewiesen sind.",
    input_schema: { type: "object", properties: { task: str("Kürzel (NX-12) oder ID der Aufgabe"), guild_id: str("Server-ID (optional)") }, required: ["task"] },
    run: async (ctx, i) => team.startWork(gid(ctx, i), ctx.userId, ref(i), { channelId: ctx.channelId }),
  },
  {
    name: "finish_task_work",
    description: "Schließt die Arbeit an einer eigenen Aufgabe ab: verknüpft den letzten Commit, setzt die Aufgabe auf erledigt (oder „Prüfung“) und benachrichtigt den Ersteller. Gepusht wird von der Person in Nexus, nicht von dir.",
    input_schema: { type: "object", properties: { task: str("Kürzel oder ID"), commit: str("Commit-Kennung (7–40 Hex-Zeichen, optional – sonst der letzte Commit im Klon)"), summary: str("Kurze Zusammenfassung (optional)"), status: { type: "string", enum: ["done", "review"], description: "Standard: done" }, guild_id: str("Server-ID (optional)") }, required: ["task"] },
    run: async (ctx, i) => team.finishWork(gid(ctx, i), ctx.userId, ref(i), { commit: i.commit ? String(i.commit) : undefined, summary: i.summary ? String(i.summary) : undefined, status: i.status === "review" ? "review" : "done" }),
  },
];

/** Dieselben Werkzeuge im Code-Kanal (MCP `nexuscode`). Die Stand-Werkzeuge (Feed, Rückblick, standTools.ts) gehören nicht dazu. */
export const teamCodeTools = tools;
