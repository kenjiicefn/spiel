// Slash-Befehle im Composer. run() liefert den zu sendenden Text (oder null, wenn der Befehl selbst etwas erledigt hat).
import { api, ApiError } from "../api";
import { useStore, type Channel } from "../store";
import { toast } from "../components/ui";
import { playUi } from "../design/sounds";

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
    run: (_a, { channel }) => { useStore.getState().openModal("poll", { channel }); return null; },
  },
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
