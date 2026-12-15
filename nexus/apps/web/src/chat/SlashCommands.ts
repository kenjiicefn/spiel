// Slash-Befehle im Composer. run() liefert den zu sendenden Text (oder null, wenn der Befehl selbst etwas erledigt hat).
import { api, ApiError } from "../api";
import { useStore, type Channel } from "../store";
import { toast } from "../components/ui";
import { playUi } from "../design/sounds";
import { useChat, requestPanel, setNotify } from "./chatState";

/** „30m“, „2h“, „1d“, „1h30m“ → ms (für /stumm und /poll). */
export function parseShortDuration(s: string): number | null {
  const m = s.trim().toLowerCase().match(/^(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return ((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 60_000;
}

export type SlashCtx = { channel: Channel; guildId: string | null };
export type SlashCommand = {
  name: string; args?: string; description: string; icon: string;
  available?: (ctx: SlashCtx) => boolean;
  /** Text zum Senden oder null (erledigt). Wirft bei Fehlern. */
  run: (arg: string, ctx: SlashCtx) => Promise<string | null> | string | null;
  needsArg?: boolean;
};

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: "claude", args: "<frage>", icon: "✨", description: "Claude etwas fragen oder beauftragen", needsArg: true,
    run: (a) => `@Claude ${a}`,
  },
  {
    name: "aufgabe", args: "<titel>", icon: "✅", description: "Neue Aufgabe anlegen", needsArg: true,
    run: async (a, { guildId }) => {
      if (guildId) {
        try {
          await api(`/guilds/${guildId}/tasks`, { body: { title: a } });
          playUi("success");
          toast(`Aufgabe „${a}“ angelegt`, { kind: "success" });
          return null;
        } catch (e) {
          // Aufgaben-Modul fehlt (404) → Claude übernimmt
          if (!(e instanceof ApiError && (e.status === 404 || e.status === 405))) throw e;
        }
      }
      return `@Claude leg eine Aufgabe an: ${a}`;
    },
  },
  {
    name: "umfrage", icon: "📊", description: "Umfrage erstellen",
    available: ({ channel }) => !!channel,
    run: () => { useChat.setState({ dialog: "poll" }); return null; },
  },
  {
    name: "poll", args: "Frage | Antwort 1 | Antwort 2 [| 24h]", icon: "📊", description: "Schnelle Umfrage direkt posten", needsArg: true,
    available: ({ channel }) => !!channel && !!channel.guild_id,
    run: async (a, { channel }) => {
      const parts = a.split("|").map((x) => x.trim()).filter(Boolean);
      let ms: number | null = null;
      if (parts.length > 3) { const d = parseShortDuration(parts[parts.length - 1]); if (d) { ms = d; parts.pop(); } }
      if (parts.length < 3) throw new Error("Eine Umfrage braucht eine Frage und mindestens zwei Antworten, getrennt durch |");
      const [question, ...options] = parts;
      await api(`/channels/${channel.id}/messages`, { body: { content: "", poll: { question, options: options.slice(0, 10), multi: false, endsAt: ms ? new Date(Date.now() + ms).toISOString() : null } } });
      playUi("send");
      return null;
    },
  },
  {
    name: "remind", args: "<wann> <woran>", icon: "⏰", description: "Erinnerung an dich selbst (z. B. 30m, 18:30, morgen 9:00)", needsArg: true,
    run: async (a, { channel }) => {
      const r = await api<{ at: string; text: string }>("/reminders", { body: { when: a, channelId: channel.id } });
      toast(`Ich erinnere dich am ${new Date(r.at).toLocaleString("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" })} an „${r.text}“`, { kind: "success" });
      return null;
    },
  },
  {
    name: "plan", args: "<wann> <nachricht>", icon: "🗓️", description: "Nachricht später senden (z. B. 18:30 Bis morgen!)", needsArg: true,
    run: async (a, { channel }) => {
      const r = await api<{ sendAt: string }>(`/channels/${channel.id}/scheduled`, { body: { when: a } });
      toast(`Geplant für ${new Date(r.sendAt).toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`, { kind: "success" });
      return null;
    },
  },
  { name: "suche", args: "<begriff>", icon: "🔎", description: "Im Server suchen (von:, in:, hat:, vor:, nach:)", needsArg: true, run: (a) => { requestPanel("search", a); return null; } },
  { name: "gespeichert", icon: "🔖", description: "Gespeicherte Nachrichten öffnen", run: () => { requestPanel("saved"); return null; } },
  { name: "angepinnt", icon: "📌", description: "Angepinnte Nachrichten öffnen", run: () => { requestPanel("pins"); return null; } },
  { name: "geplant", icon: "🗓️", description: "Geplante Nachrichten & Erinnerungen", run: () => { requestPanel("scheduled"); return null; } },
  {
    name: "stumm", args: "[dauer|aus]", icon: "🔕", description: "Kanal stummschalten (z. B. 1h) oder mit „aus“ wieder aktivieren",
    run: async (a, { channel }) => {
      if (a.trim().toLowerCase() === "aus") { await setNotify(channel.id, "all"); toast("Kanal ist nicht mehr stumm", { kind: "success" }); return null; }
      const ms = a.trim() ? parseShortDuration(a) : null;
      if (a.trim() && !ms) throw new Error("Dauer nicht verstanden – z. B. 30m, 2h oder 1d");
      await setNotify(channel.id, "none", ms ? new Date(Date.now() + ms).toISOString() : null);
      toast(ms ? `Kanal ist für ${a.trim()} stumm` : "Kanal ist stumm", { kind: "success" });
      return null;
    },
  },
  { name: "zusammenfassen", icon: "🧾", description: "Claude fasst die letzten Nachrichten zusammen", available: ({ channel }) => channel.type !== "claude", run: () => "@Claude fasse die letzten Nachrichten dieses Kanals kurz zusammen: Entscheidungen, offene Fragen, Aufgaben." },
  { name: "uebersetzen", args: "<text>", icon: "🌍", description: "Claude übersetzt einen Text (Deutsch ⇄ Englisch)", needsArg: true, run: (a) => `@Claude übersetze ins Englische (falls der Text schon Englisch ist, ins Deutsche): ${a}` },
  { name: "lenny", args: "[text]", icon: "😏", description: "( ͡° ͜ʖ ͡°) anhängen", run: (a) => `${a ? a + " " : ""}( ͡° ͜ʖ ͡°)` },
  { name: "me", args: "<aktion>", icon: "💬", description: "Als Aktion schreiben (kursiv)", needsArg: true, run: (a) => `_${a}_` },
  { name: "spoiler", args: "<text>", icon: "🙈", description: "Text als Spoiler verstecken", needsArg: true, run: (a) => `||${a}||` },
  { name: "shrug", args: "[text]", icon: "🤷", description: "¯\\_(ツ)_/¯ anhängen", run: (a) => `${a ? a + " " : ""}¯\\\\\\_(ツ)\\_/¯` },
  { name: "tableflip", args: "[text]", icon: "😤", description: "(╯°□°)╯︵ ┻━┻ anhängen", run: (a) => `${a ? a + " " : ""}(╯°□°)╯︵ ┻━┻` },
  { name: "unflip", args: "[text]", icon: "😌", description: "┬─┬ノ( º _ ºノ) anhängen", run: (a) => `${a ? a + " " : ""}┬─┬ノ( º _ ºノ)` },
];

export function matchSlash(text: string, ctx: SlashCtx) {
  const m = text.match(/^\/(\S*)$/);
  if (!m) return [];
  const q = m[1].toLowerCase();
  return SLASH_COMMANDS.filter((c) => (!c.available || c.available(ctx)) && c.name.startsWith(q));
}

/** Erkennt "/befehl argument" beim Senden. */
export function parseSlash(text: string, ctx: SlashCtx): { cmd: SlashCommand; arg: string } | null {
  const m = text.match(/^\/(\w+)(?:\s+([\s\S]*))?$/);
  if (!m) return null;
  const cmd = SLASH_COMMANDS.find((c) => c.name === m[1].toLowerCase() && (!c.available || c.available(ctx)));
  return cmd ? { cmd, arg: (m[2] ?? "").trim() } : null;
}
