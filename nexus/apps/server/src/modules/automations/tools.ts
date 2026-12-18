/** Claude-Werkzeuge der Automationen. Laufen mit den Rechten von ctx.userId; Anlegen/Aktivieren/Löschen nur nach Freigabe durch einen Menschen. */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import * as svc from "./service.js";
import * as drafts from "./drafts.js";
import { executeAutomation } from "./engine.js";
import { TEMPLATES, sampleEvent, type TriggerType } from "./logic.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, i: any) => { const g = i?.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return String(g); };
const summary = (a: any) => ({ id: a.id, name: a.name, aktiv: a.enabled, ausloeser: a.trigger?.type, aktionen: a.actions.map((x: any) => x.type), besitzer: a.ownerName, laeufe: a.runCount, fehler: a.errorCount, letzter_status: a.lastStatus, letzter_fehler: a.lastError, pausiert_weil: a.pausedReason });

export const tools: ToolDef[] = [
  {
    name: "list_automations",
    description: "Listet die Automationen (Auslöser → Bedingungen → Aktionen) dieses Servers mit Status, Anzahl Läufe/Fehlern und letztem Fehler. Braucht das Recht „Konnektoren & Automationen verwalten“.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => { const g = gid(ctx, i); await svc.requireManage(ctx.userId, g); return (await svc.list(g, ctx.userId)).map(summary); },
  },
  {
    name: "automation_runs",
    description: "Zeigt das Ausführungsprotokoll einer Automation (Status, Schritte, Fehler). Nützlich, um zu erklären, warum etwas nicht lief.",
    input_schema: { type: "object", properties: { automation_id: str("ID der Automation"), nur_fehler: { type: "boolean", description: "nur fehlgeschlagene/blockierte Läufe" }, limit: { type: "number", description: "max. 30, Standard 10" } }, required: ["automation_id"] },
    run: async (ctx, i) => {
      const a = await svc.getRow(String(i.automation_id));
      await svc.requireManage(ctx.userId, a.guild_id);
      const runs = await svc.listRuns(a.id, { limit: Math.min(Number(i.limit ?? 10), 30), status: i.nur_fehler ? "error" : "all" });
      return runs.map((r: any) => ({ id: r.id, status: r.status, test: r.test, zeit: r.startedAt, fehler: r.error, schritte: r.steps.map((s: any) => `${s.type}: ${s.status} – ${s.message}`) }));
    },
  },
  {
    name: "test_automation",
    description: "Testet eine eigene Automation mit Beispieldaten als Trockenlauf (es wird nichts gesendet oder angelegt) und zeigt, was jede Aktion tun würde.",
    input_schema: { type: "object", properties: { automation_id: str("ID der Automation") }, required: ["automation_id"] },
    run: async (ctx, i) => {
      const a = await svc.getRow(String(i.automation_id));
      await svc.requireManage(ctx.userId, a.guild_id);
      if (a.owner_id !== ctx.userId) throw bad("Nur die Besitzerin oder der Besitzer kann testen");
      const r = await executeAutomation(a, { type: a.trigger.type, payload: sampleEvent(a.trigger.type as TriggerType), depth: 0, chain: [] }, { test: true, dry: true });
      return { status: r.status, fehler: r.error, schritte: r.steps.map((s) => `${s.type}: ${s.status} – ${s.message}`) };
    },
  },
  {
    name: "create_automation",
    description: "Legt eine neue Automation an (immer pausiert; ein Mensch aktiviert sie). Entweder mit template_id (" + TEMPLATES.map((t) => t.id).join(", ") + ") plus channel_id für Nachrichts-/Claude-Aktionen, oder komplett mit trigger/conditions/actions (Objekte wie in der Oberfläche; Texte dürfen Variablen wie {{invoice.number}} enthalten).",
    input_schema: { type: "object", properties: {
      name: str("Name"), template_id: str("Vorlage (optional)"), channel_id: str("Kanal für Nachrichts-/Claude-Aktionen der Vorlage"),
      trigger: { type: "object", description: "z. B. { type: \"invoice.paid\" } oder { type: \"schedule\", mode: \"weekly\", days: [1], time: \"09:00\" }" },
      conditions: { type: "object", description: "{ mode: \"all\"|\"any\", rules: [{ field, op, value }] }" },
      actions: { type: "array", description: "Aktionen: message{channelId,text}, task{title,assigneeId,dueInDays}, notify{userIds,title,body}, connector{tool,input}, claude{channelId,prompt}, http{method,url,body}, claude_run{prompt,output}, claude_classify{prompt,output,labels:[{value,description}]}, claude_draft{prompt,output,title,recipient,target:{kind:\"channel\",channelId}|{kind:\"none\"}}. Jeder Schritt darf runIf:{field,op,value} haben (Verzweigung, z. B. claude.bewertung.label eq heiß). Claude-Schritte laufen erst, wenn die Besitzerin/der Besitzer im Editor zugestimmt hat." },
      guild_id: str("Server-ID (optional)"),
    }, required: ["name"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      let def: any = { name: i.name, trigger: i.trigger, conditions: i.conditions, actions: i.actions };
      if (i.template_id) {
        const t = TEMPLATES.find((x) => x.id === i.template_id);
        if (!t) throw bad(`Unbekannte Vorlage. Erlaubt: ${TEMPLATES.map((x) => x.id).join(", ")}`);
        const ch = i.channel_id ?? ctx.channelId ?? "";
        const actions = JSON.parse(JSON.stringify(t.actions)).map((a: any) => ("channelId" in a ? { ...a, channelId: ch } : a.toChannel && ch ? { ...a, target: { kind: "channel", channelId: ch } } : a));
        def = { name: i.name, trigger: t.trigger, conditions: t.conditions, actions, templateId: t.id };
      }
      const row = await svc.create(g, ctx.userId, { ...def, enabled: false });
      return { id: row.id, hinweis: "Angelegt, aber pausiert. Aktivieren in Automationen oder mit enable_automation." };
    },
  },
  {
    name: "list_flow_drafts",
    description: "Listet Entwürfe, die Claude in Automationen formuliert hat und die auf Freigabe warten (Titel, Text, Ziel). Es wird nichts gesendet.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => (await drafts.listDrafts(ctx.userId, gid(ctx, i), "pending")).map((d) => ({ id: d.id, automation: d.automationName, titel: d.title, text: d.body, empfaenger: d.recipient, ziel: d.targetName ? `#${d.targetName}` : "nur Entwurf", erstellt: d.createdAt })),
  },
  {
    name: "approve_flow_draft",
    description: "Gibt einen Entwurf frei: Bei Ziel „Kanal“ wird die Nachricht erst jetzt gesendet. Nur nach ausdrücklicher Freigabe durch einen Menschen.",
    input_schema: { type: "object", properties: { draft_id: str("ID des Entwurfs") }, required: ["draft_id"] },
    needsApproval: true,
    run: async (ctx, i) => { const d = await drafts.approveDraft(ctx.userId, String(i.draft_id)); return { id: d.id, status: d.status }; },
  },
  {
    name: "reject_flow_draft",
    description: "Verwirft einen Entwurf von Claude (es wird nichts gesendet).",
    input_schema: { type: "object", properties: { draft_id: str("ID des Entwurfs") }, required: ["draft_id"] },
    needsApproval: true,
    run: async (ctx, i) => { const d = await drafts.rejectDraft(ctx.userId, String(i.draft_id)); return { id: d.id, status: d.status }; },
  },
  {
    name: "enable_automation",
    description: "Aktiviert oder pausiert eine eigene Automation. Aktivierte Automationen laufen mit deinen Rechten.",
    input_schema: { type: "object", properties: { automation_id: str("ID der Automation"), enabled: { type: "boolean", description: "true = aktivieren, false = pausieren" } }, required: ["automation_id", "enabled"] },
    needsApproval: true,
    run: async (ctx, i) => summary(await svc.serialize(await svc.setEnabled(String(i.automation_id), ctx.userId, !!i.enabled), ctx.userId)),
  },
  {
    name: "delete_automation",
    description: "Löscht eine Automation samt Protokoll endgültig.",
    input_schema: { type: "object", properties: { automation_id: str("ID der Automation") }, required: ["automation_id"] },
    needsApproval: true,
    run: async (ctx, i) => { await svc.remove(String(i.automation_id), ctx.userId); return { ok: true }; },
  },
];
