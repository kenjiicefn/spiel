// Claude-Werkzeuge für den Chat-Ausbau. Noch NICHT registriert: tools.ts (und modules/index.ts) gehören dem Koordinator.
// Einbinden: in tools.ts `import { chatTools } from "./chatTools.js";` und `...chatTools` an die Liste hängen.
import type { ToolDef } from "./tools.js";
import { sql } from "./db.js";
import { id } from "./ids.js";
import { P } from "./perms.js";
import { requireChannelPerm, bad } from "./access.js";
import { createMessage, serializeMessages } from "./messages.js";
import { searchMessages } from "../routes/chatPlus.js";
import { parseWhen } from "./chatLogic.js";

const str = (description: string) => ({ type: "string", description });

export const chatTools: ToolDef[] = [
  {
    name: "search_messages_advanced",
    description: "Durchsucht Nachrichten mit Filtern. Operatoren im Suchtext: von:name, in:kanal, hat:datei|bild|link|umfrage|sprachnachricht|pin, vor:JJJJ-MM-TT, nach:JJJJ-MM-TT, am:JJJJ-MM-TT. Beispiel: \"Rechnung von:anna hat:datei nach:2026-01-01\".",
    input_schema: { type: "object", properties: { query: str("Suchtext mit Operatoren"), guild_id: str("Server-ID (optional)") }, required: ["query"] },
    run: async (ctx, i) => {
      const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt");
      const rows = await searchMessages(ctx.userId, { q: String(i.query), guildId: g, limit: 30 });
      return rows.map((m: any) => ({ id: m.id, channel_id: m.channelId, author: m.author?.display_name, at: m.createdAt, content: m.content, pinned: m.pinned }));
    },
  },
  {
    name: "list_pinned_messages",
    description: "Listet die angepinnten Nachrichten eines Kanals.",
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID") }, required: ["channel_id"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.VIEW_CHANNEL);
      const rows = await sql`SELECT * FROM messages WHERE channel_id = ${i.channel_id} AND pinned ORDER BY created_at DESC LIMIT 50`;
      return (await serializeMessages(rows)).map((m: any) => ({ id: m.id, author: m.author?.display_name, at: m.createdAt, content: m.content }));
    },
  },
  {
    name: "create_poll",
    description: "Erstellt eine Umfrage in einem Kanal (2–10 Antworten, optional mit Ablauf in Minuten, max. 45 000).",
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID"), question: str("Frage"), options: { type: "array", items: { type: "string" } }, multi: { type: "boolean" }, ends_in_minutes: { type: "number" } }, required: ["channel_id", "question", "options"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.SEND_MESSAGES);
      const options = (i.options as string[]).map((o) => String(o).slice(0, 55)).filter(Boolean).slice(0, 10);
      if (options.length < 2) throw bad("Mindestens zwei Antworten");
      const mins = Number(i.ends_in_minutes) || 0;
      const endsAt = mins >= 1 ? new Date(Date.now() + Math.min(mins, 45_000) * 60_000).toISOString() : null;
      const m = await createMessage({ channelId: i.channel_id, authorId: ctx.actorId, content: "", data: { poll: { question: String(i.question).slice(0, 300), options, multi: !!i.multi, endsAt, createdBy: ctx.userId } } });
      return { id: m.id };
    },
  },
  {
    name: "schedule_message",
    description: "Plant eine Nachricht im Namen des Nutzers für später (z. B. when=\"morgen 9:00\", \"30m\" oder \"2026-03-05 14:00\"). Braucht Freigabe.",
    needsApproval: true,
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID"), when: str("Zeitpunkt"), content: str("Text") }, required: ["channel_id", "when", "content"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.SEND_MESSAGES);
      const w = parseWhen(`${i.when} x`); if (!w) throw bad("Zeit nicht verstanden");
      const sid = id();
      await sql`INSERT INTO scheduled_messages (id, user_id, channel_id, kind, content, send_at) VALUES (${sid}, ${ctx.userId}, ${i.channel_id}, 'message', ${String(i.content).slice(0, 4000)}, ${w.at})`;
      return { id: sid, send_at: w.at.toISOString() };
    },
  },
  {
    name: "create_reminder",
    description: "Erinnert den Nutzer später (Hinweis in der App). when z. B. \"30m\", \"18:30\", \"morgen 9:00\".",
    input_schema: { type: "object", properties: { channel_id: str("Kanal-ID, in dem der Hinweis erscheint"), when: str("Zeitpunkt"), text: str("Woran erinnert werden soll") }, required: ["channel_id", "when", "text"] },
    run: async (ctx, i) => {
      await requireChannelPerm(ctx.userId, i.channel_id, P.VIEW_CHANNEL);
      const w = parseWhen(`${i.when} x`); if (!w) throw bad("Zeit nicht verstanden");
      const rid = id();
      await sql`INSERT INTO scheduled_messages (id, user_id, channel_id, kind, content, send_at) VALUES (${rid}, ${ctx.userId}, ${i.channel_id}, 'reminder', ${String(i.text).slice(0, 500)}, ${w.at})`;
      return { id: rid, at: w.at.toISOString() };
    },
  },
];
