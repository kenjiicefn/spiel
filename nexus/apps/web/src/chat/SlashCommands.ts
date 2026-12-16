// Slash-Befehle im Composer. run() liefert den zu sendenden Text (oder null, wenn der Befehl selbst etwas erledigt hat).
import { t, getLocale } from "../i18n";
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
    name: "claude", args: "<frage>", icon: "✨", description: t("chatSlashCommands.claude_etwas_fragen_oder_beauftragen"), needsArg: true,
    run: (a) => `@Claude ${a}`,
  },
  {
    name: "aufgabe", args: "<titel>", icon: "✅", description: t("chatSlashCommands.neue_aufgabe_anlegen"), needsArg: true,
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
      return t("chatSlashCommands.claude_leg_eine_aufgabe_an", { a });
    },
  },
  {
    name: "umfrage", icon: "📊", description: t("chatChatDialogs.umfrage_erstellen"),
    available: ({ channel }) => !!channel,
    run: () => { useChat.setState({ dialog: "poll" }); return null; },
  },
  {
    name: "poll", args: "Frage | Antwort 1 | Antwort 2 [| 24h]", icon: "📊", description: t("chatSlashCommands.schnelle_umfrage_direkt_posten"), needsArg: true,
    available: ({ channel }) => !!channel && !!channel.guild_id,
    run: async (a, { channel }) => {
      const parts = a.split("|").map((x) => x.trim()).filter(Boolean);
      let ms: number | null = null;
      if (parts.length > 3) { const d = parseShortDuration(parts[parts.length - 1]); if (d) { ms = d; parts.pop(); } }
      if (parts.length < 3) throw new Error(t("chatSlashCommands.eine_umfrage_braucht_eine_frage"));
      const [question, ...options] = parts;
      await api(`/channels/${channel.id}/messages`, { body: { content: "", poll: { question, options: options.slice(0, 10), multi: false, endsAt: ms ? new Date(Date.now() + ms).toISOString() : null } } });
      playUi("send");
      return null;
    },
  },
  {
    name: "remind", args: "<wann> <woran>", icon: "⏰", description: t("chatSlashCommands.erinnerung_an_dich_selbst_z"), needsArg: true,
    run: async (a, { channel }) => {
      const r = await api<{ at: string; text: string }>("/reminders", { body: { when: a, channelId: channel.id } });
      toast(t("chatSlashCommands.ich_erinnere_dich_am_v", { v: new Date(r.at).toLocaleString(getLocale(), { weekday: "short", hour: "2-digit", minute: "2-digit" }), text: r.text }), { kind: "success" });
      return null;
    },
  },
  {
    name: "plan", args: "<wann> <nachricht>", icon: "🗓️", description: t("chatSlashCommands.nachricht_spaeter_senden_z_b"), needsArg: true,
    run: async (a, { channel }) => {
      const r = await api<{ sendAt: string }>(`/channels/${channel.id}/scheduled`, { body: { when: a } });
      toast(t("chatComposer.geplant_fuer_v", { v: new Date(r.sendAt).toLocaleString(getLocale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }), { kind: "success" });
      return null;
    },
  },
  { name: "suche", args: "<begriff>", icon: "🔎", description: t("chatSlashCommands.im_server_suchen_von_in"), needsArg: true, run: (a) => { requestPanel("search", a); return null; } },
  { name: "gespeichert", icon: "🔖", description: t("chatSlashCommands.gespeicherte_nachrichten_oeffnen"), run: () => { requestPanel("saved"); return null; } },
  { name: "angepinnt", icon: "📌", description: t("chatSlashCommands.angepinnte_nachrichten_oeffnen"), run: () => { requestPanel("pins"); return null; } },
  { name: "geplant", icon: "🗓️", description: t("chatSlashCommands.geplante_nachrichten_erinnerungen"), run: () => { requestPanel("scheduled"); return null; } },
  {
    name: "stumm", args: "[dauer|aus]", icon: "🔕", description: t("chatSlashCommands.kanal_stummschalten_z_b_1h"),
    run: async (a, { channel }) => {
      if (a.trim().toLowerCase() === "aus") { await setNotify(channel.id, "all"); toast(t("chatSlashCommands.kanal_ist_nicht_mehr_stumm"), { kind: "success" }); return null; }
      const ms = a.trim() ? parseShortDuration(a) : null;
      if (a.trim() && !ms) throw new Error(t("chatSlashCommands.dauer_nicht_verstanden_z_b"));
      await setNotify(channel.id, "none", ms ? new Date(Date.now() + ms).toISOString() : null);
      toast(ms ? t("chatSlashCommands.kanal_ist_fuer_v_stumm", { v: a.trim() }) : t("chatSlashCommands.kanal_ist_stumm"), { kind: "success" });
      return null;
    },
  },
  { name: "zusammenfassen", icon: "🧾", description: t("chatSlashCommands.claude_fasst_die_letzten_nachrichten"), available: ({ channel }) => channel.type !== "claude", run: () => "@Claude fasse die letzten Nachrichten dieses Kanals kurz zusammen: Entscheidungen, offene Fragen, Aufgaben." },
  { name: "uebersetzen", args: "<text>", icon: "🌍", description: t("chatSlashCommands.claude_uebersetzt_einen_text_deutsch"), needsArg: true, run: (a) => t("chatSlashCommands.claude_uebersetze_ins_englische_falls", { a }) },
  { name: "lenny", args: "[text]", icon: "😏", description: t("chatSlashCommands.anhaengen_3"), run: (a) => `${a ? a + " " : ""}( ͡° ͜ʖ ͡°)` },
  { name: "me", args: "<aktion>", icon: "💬", description: t("chatSlashCommands.als_aktion_schreiben_kursiv"), needsArg: true, run: (a) => `_${a}_` },
  { name: "spoiler", args: "<text>", icon: "🙈", description: t("chatSlashCommands.text_als_spoiler_verstecken"), needsArg: true, run: (a) => `||${a}||` },
  { name: "shrug", args: "[text]", icon: "🤷", description: "¯\\_(ツ)_/¯ anhängen", run: (a) => `${a ? a + " " : ""}¯\\\\\\_(ツ)\\_/¯` },
  { name: "tableflip", args: "[text]", icon: "😤", description: t("chatSlashCommands.anhaengen_2"), run: (a) => `${a ? a + " " : ""}(╯°□°)╯︵ ┻━┻` },
  { name: "unflip", args: "[text]", icon: "😌", description: t("chatSlashCommands.anhaengen"), run: (a) => `${a ? a + " " : ""}┬─┬ノ( º _ ºノ)` },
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
