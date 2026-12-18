/** Claude-Werkzeuge des Team-Stands. Laufen mit den Rechten von ctx.userId und sehen exakt das, was diese Person im Team-Stand sehen darf (Freigaben der anderen inklusive). */
import type { ToolDef, ToolCtx } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { CATEGORIES, KIND_LABEL_DE, isCategory, resolveRange, ymdOf, type RangeId } from "./standLogic.js";
import * as stand from "./standService.js";
import * as dig from "./digests.js";

const str = (description: string) => ({ type: "string", description });
const gid = (ctx: ToolCtx, i: any) => {
  const g = i?.guild_id ?? ctx.guildId;
  if (!g) throw bad("guild_id fehlt");
  return String(g);
};
const RANGE_IDS = ["today", "yesterday", "week", "last_week", "7d", "30d"];
const range = (i: any) => resolveRange(RANGE_IDS.includes(i?.range) ? (i.range as RangeId) : "today");

/** Person per Name („Anna“), „ich“ oder ID – nur innerhalb des Servers. */
async function person(ctx: ToolCtx, g: string, ref: unknown): Promise<string | null> {
  const r = String(ref ?? "").trim();
  if (!r) return null;
  if (/^(ich|me|mir|mich)$/i.test(r)) return ctx.userId;
  const ms = await stand.guildMembers(g);
  const hit = ms.find((m) => m.id === r) ?? ms.find((m) => m.name.toLowerCase() === r.toLowerCase()) ?? ms.filter((m) => m.name.toLowerCase().startsWith(r.toLowerCase()))[0];
  if (!hit) throw bad(`Person "${r.slice(0, 40)}" nicht gefunden`);
  return hit.id;
}

export const standTools: ToolDef[] = [
  {
    name: "team_activity",
    description: "Aktivitäts-Feed des Teams: wer hat wann Aufgaben angelegt/erledigt, Rechnungen, Kunden, Wiki-Seiten, Mails (nur Betreff/Postfach), Automationen oder Agenten genutzt. Zeigt nur Objekte, die du sehen darfst, und nur, was die jeweilige Person im Team-Stand teilt (Standard: nur Aufgaben). Nur Titel/Metadaten, nie Inhalte.",
    input_schema: { type: "object", properties: {
      person: str("Name der Person, „ich“ oder leer für alle"), range: { type: "string", enum: RANGE_IDS, description: "Zeitraum, Standard: today" },
      categories: { type: "array", items: { type: "string", enum: [...CATEGORIES] }, description: "Filter (optional)" }, guild_id: str("Server-ID (optional)"),
    } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      const p = await person(ctx, g, i.person);
      const cats = Array.isArray(i.categories) ? i.categories.filter(isCategory) : [];
      const r = await stand.feed(g, ctx.userId, { range: range(i), person: p, categories: cats, before: null, limit: 60 });
      return {
        zeitraum: { von: r.range.from, bis: r.range.to },
        ereignisse: r.events.map((e) => ({ zeit: e.at, person: e.actor ?? "System", was: KIND_LABEL_DE[e.kind], objekt: e.title, detail: e.detail ?? undefined })),
        mehr: r.hasMore, hinweis: r.hiddenPeople ? `${r.hiddenPeople} Person(en) teilen einzelne Bereiche nicht – diese Ereignisse fehlen absichtlich.` : undefined,
      };
    },
  },
  {
    name: "team_now",
    description: "Woran arbeitet das Team gerade? Pro Person: Status (online, im Call, im Fokus), aktuelle Aufgabe(n) und zuletzt geöffnete Objekte – jeweils nur, wenn die Person es teilt.",
    input_schema: { type: "object", properties: { guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      const [b, s, ms] = await Promise.all([stand.board(g, ctx.userId), (await import("./service.js")).teamSummary(g, ctx.userId), stand.guildMembers(g)]);
      const name = new Map(ms.map((m) => [m.id, m.name]));
      return {
        personen: b.people.map((p) => ({
          name: name.get(p.id), status: p.presence?.state ?? "nicht geteilt", im_call: p.presence?.call?.name ?? undefined, im_fokus_bis: p.presence?.focusUntil ?? undefined,
          zuletzt_geoeffnet: p.recent?.slice(0, 5).map((r) => r.title) ?? "nicht geteilt",
          aufgabe: s.people.find((x) => x.name === name.get(p.id))?.task ?? undefined,
        })),
        konflikte: s.conflicts,
      };
    },
  },
  {
    name: "team_claude_activity",
    description: "Was haben die Claude-Läufe einer Person (und ihrer Agenten) zuletzt getan? Nur Art, Anzahl, Ergebnis und Agentenname – nie Prompt-Inhalte. Nur wenn die Person es teilt (oder du selbst).",
    input_schema: { type: "object", properties: { person: str("Name, „ich“ oder leer für alle"), range: { type: "string", enum: RANGE_IDS }, guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      const p = await person(ctx, g, i.person);
      const r = range(i);
      if (p) return stand.claudeActivity(g, ctx.userId, p, r);
      const o = await stand.claudeOverview(g, ctx.userId, r);
      return { personen: o.people.map((x) => ({ name: x.name, geteilt: x.shared, zusammenfassung: x.summary })) };
    },
  },
  {
    name: "team_handover_draft",
    description: "Entwurf für DEINE Übergabe-Notiz („Das habe ich heute gemacht / das ist offen“) aus deinen eigenen Aufgaben und Aktivitäten. Speichert nichts.",
    input_schema: { type: "object", properties: { day: str("Tag JJJJ-MM-TT (Standard: heute)"), guild_id: str("Server-ID (optional)") } },
    run: async (ctx, i) => dig.handoverFor(gid(ctx, i), ctx.userId, typeof i.day === "string" ? i.day : ymdOf(new Date())),
  },
  {
    name: "team_handover_save",
    description: "Speichert deine Übergabe-Notiz fürs Team (oder für eine Person) und benachrichtigt die Empfängerin bzw. den Empfänger. Wirkt nach außen und braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { text: str("Text der Notiz (Markdown)"), recipient: str("Name der Person (leer = ganzes Team)"), guild_id: str("Server-ID (optional)") }, required: ["text"] },
    run: async (ctx, i) => {
      const g = gid(ctx, i);
      const rec = await person(ctx, g, i.recipient);
      return dig.saveHandover(ctx.userId, g, { text: String(i.text), recipientId: rec && rec !== ctx.userId ? rec : null });
    },
  },
];
