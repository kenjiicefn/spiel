import { t } from "./i18n";
import { create } from "zustand";
import { applyAppIcon, applyCustomTheme, playNotifySound } from "./premium";
import { api, getSocket, closeSocket } from "./api";
import { bindVoiceSocket } from "./voice";
import { applyAppearance } from "./settings/appearance";
import { levelFor, isMentioned } from "./chat/chatState";

export const P = {
  VIEW_CHANNEL: 1 << 0, SEND_MESSAGES: 1 << 1, MANAGE_MESSAGES: 1 << 2, MANAGE_CHANNELS: 1 << 3, MANAGE_ROLES: 1 << 4,
  MANAGE_GUILD: 1 << 5, KICK_MEMBERS: 1 << 6, BAN_MEMBERS: 1 << 7, CONNECT: 1 << 8, SPEAK: 1 << 9, STREAM: 1 << 10,
  ATTACH_FILES: 1 << 11, ADD_REACTIONS: 1 << 12, MENTION_EVERYONE: 1 << 13, MANAGE_EMOJIS: 1 << 14, ADMINISTRATOR: 1 << 15,
  MODERATE_MEMBERS: 1 << 16, USE_CLAUDE: 1 << 17, MANAGE_DATA: 1 << 18, CREATE_INVITE: 1 << 19, MANAGE_CONNECTORS: 1 << 20,
} as const;
export const PERM_LABELS: Record<keyof typeof P, string> = {
  VIEW_CHANNEL: t("store.kanaele_ansehen"), SEND_MESSAGES: t("store.nachrichten_senden"), MANAGE_MESSAGES: t("store.nachrichten_verwalten"), MANAGE_CHANNELS: t("store.kanaele_verwalten"),
  MANAGE_ROLES: t("store.rollen_verwalten"), MANAGE_GUILD: t("store.server_verwalten"), KICK_MEMBERS: t("store.mitglieder_kicken"), BAN_MEMBERS: t("store.mitglieder_bannen"),
  CONNECT: t("store.sprachkanaelen_beitreten"), SPEAK: t("store.sprechen"), STREAM: t("store.video_bildschirm_teilen"), ATTACH_FILES: t("store.dateien_anhaengen"),
  ADD_REACTIONS: t("store.reaktionen_hinzufuegen"), MENTION_EVERYONE: t("store.everyone_erwaehnen"), MANAGE_EMOJIS: t("store.emojis_sticker_sounds_verwalten"),
  ADMINISTRATOR: "Administrator", MODERATE_MEMBERS: t("store.mitglieder_timeouten"), USE_CLAUDE: t("store.claude_nutzen"), MANAGE_DATA: t("store.daten_dateien_wiki_bearbeiten"),
  CREATE_INVITE: t("store.einladungen_erstellen"), MANAGE_CONNECTORS: t("store.konnektoren_automationen_verwalten"),
};
export const can = (perms: number | undefined, bit: number) => ((perms ?? 0) & bit) === bit;

export type Channel = { id: string; guild_id: string | null; type: string; name: string; topic?: string; parent_id: string | null; position: number; permissions?: number; data: any; recipients?: any[] };
export type Guild = { id: string; name: string; icon_url: string | null; banner_url: string | null; owner_id: string; permissions: number; channels: Channel[]; roles: any[]; emojis: any[]; sounds: any[]; description?: string; vanity?: string; claude_enabled: boolean; splash_url?: string | null; tag?: string | null; tag_badge?: string | null; audio_bitrate?: number };

interface State {
  me: any | null;
  guilds: Guild[];
  guildId: string | null; // null = home (DMs)
  channelId: string | null;
  messages: Record<string, any[]>;
  hasMore: Record<string, boolean>;
  members: Record<string, any[]>;
  dms: Channel[];
  relationships: any[];
  presence: Record<string, string>;
  voice: Record<string, { userId: string; muted: boolean; deafened: boolean; streaming: boolean; video: boolean }[]>;
  unread: Record<string, { count: number; mention: boolean }>;
  typing: Record<string, Record<string, number>>;
  allEmojis: any[];
  replyTo: any | null;
  modal: { kind: string; props?: any } | null;
  memberListOpen: boolean;
  superBurst: { emoji: string; key: number } | null;
  setState: (p: Partial<State>) => void;
  loadMe: () => Promise<void>;
  loadGuilds: () => Promise<void>;
  reloadGuild: (id: string) => Promise<void>;
  loadMembers: (gid: string) => Promise<void>;
  loadDms: () => Promise<void>;
  loadRelationships: () => Promise<void>;
  loadMessages: (cid: string, before?: string) => Promise<void>;
  select: (guildId: string | null, channelId?: string | null) => void;
  openModal: (kind: string, props?: any) => void;
}

export const useStore = create<State>((set, get) => ({
  me: null, guilds: [], guildId: null, channelId: null, messages: {}, hasMore: {}, members: {}, dms: [], relationships: [],
  presence: {}, voice: {}, unread: {}, typing: {}, allEmojis: [], replyTo: null, modal: null, memberListOpen: true, superBurst: null,
  setState: (p) => set(p),
  loadMe: async () => {
    const me = await api("/me");
    document.documentElement.dataset.theme = me.app_theme ?? "dark";
    applyCustomTheme(me.prefs?.customTheme);
    applyAppIcon(me.prefs?.appIcon ?? "default");
    document.documentElement.dataset.compact = me.prefs?.compact ? "1" : "";
    document.documentElement.style.fontSize = me.prefs?.fontScale ? `${me.prefs.fontScale}%` : "";
    applyAppearance(me); // Theme „auto“, Akzentfarbe, Bewegung reduzieren
    set({ me });
  },
  loadGuilds: async () => {
    const [guilds, allEmojis, unread] = await Promise.all([api<Guild[]>("/guilds"), api("/emojis"), api("/unread")]);
    // Ausgewählter Server nicht mehr vorhanden (verlassen, gelöscht, entfernt) → zurück zu „Start“
    set((st) => ({ guilds, allEmojis, unread, ...(st.guildId && !guilds.some((g) => g.id === st.guildId) ? { guildId: null, channelId: null } : {}) }));
  },
  reloadGuild: async (id) => {
    try {
      const g = await api<Guild>(`/guilds/${id}`);
      set((s) => ({ guilds: s.guilds.some((x) => x.id === id) ? s.guilds.map((x) => (x.id === id ? g : x)) : [...s.guilds, g] }));
      api("/emojis").then((allEmojis) => set({ allEmojis }));
    } catch {
      set((s) => ({ guilds: s.guilds.filter((x) => x.id !== id), ...(s.guildId === id ? { guildId: null, channelId: null } : {}) }));
    }
  },
  loadMembers: async (gid) => {
    const ms = await api(`/guilds/${gid}/members`);
    const presence = { ...get().presence };
    for (const m of ms) presence[m.id] = m.status;
    set((s) => ({ members: { ...s.members, [gid]: ms }, presence }));
  },
  loadDms: async () => set({ dms: await api("/dms") }),
  loadRelationships: async () => {
    const rel = await api("/relationships");
    const presence = { ...get().presence };
    for (const r of rel) presence[r.id] = r.status;
    set({ relationships: rel, presence });
  },
  loadMessages: async (cid, before) => {
    const msgs = await api<any[]>(`/channels/${cid}/messages${before ? `?before=${before}` : ""}`);
    set((s) => ({
      messages: { ...s.messages, [cid]: before ? [...msgs, ...(s.messages[cid] ?? [])] : msgs },
      hasMore: { ...s.hasMore, [cid]: msgs.length === 50 },
    }));
  },
  select: (guildId, channelId) => {
    const g = get().guilds.find((x) => x.id === guildId);
    let cid = channelId ?? null;
    if (g && cid === undefined) cid = null;
    if (g && !cid) {
      const last = localStorage.getItem(`nexus.last.${g.id}`);
      cid = (last?.startsWith("hub:") ? last : null) ?? g.channels.find((c) => c.id === last)?.id ?? g.channels.find((c) => c.type === "text")?.id ?? null;
    }
    if (g && cid) localStorage.setItem(`nexus.last.${g.id}`, cid);
    set({ guildId, channelId: cid, replyTo: null });
    if (guildId && !get().members[guildId]) get().loadMembers(guildId);
    if (cid && !cid.startsWith("hub:")) {
      api(`/channels/${cid}/ack`, { method: "POST", body: {} }).catch(() => {});
      set((s) => { const { [cid!]: _, ...rest } = s.unread; return { unread: rest }; });
    }
    location.hash = guildId ? `/${guildId}/${cid ?? ""}` : `/@me/${cid ?? ""}`;
  },
  openModal: (kind, props) => set({ modal: kind ? { kind, props } : null }),
}));

/** Wires socket events into the store. */
export function connectRealtime() {
  closeSocket();
  const s = getSocket();
  const st = useStore;
  bindVoiceSocket(s);
  s.on("message:create", (m) => {
    st.setState({ messages: { ...st.getState().messages, [m.channelId]: [...(st.getState().messages[m.channelId] ?? []), m] } });
    const typing = { ...st.getState().typing };
    if (typing[m.channelId]) { delete typing[m.channelId][m.author.id]; st.setState({ typing }); }
    const me = st.getState().me;
    if (m.author.id !== me?.id) {
      if (st.getState().channelId === m.channelId && document.hasFocus()) {
        fetch_ack(m.channelId);
      } else {
        const u = st.getState().unread[m.channelId] ?? { count: 0, mention: false };
        const gid = st.getState().guilds.find((g) => g.channels.some((c) => c.id === m.channelId))?.id ?? null;
        const mention = isMentioned(m, me?.id, gid) || !m.channelId || st.getState().dms.some((d) => d.id === m.channelId);
        const level = levelFor(m.channelId, gid); // Kanal-/Server-Einstellung: alle · nur Erwähnungen · stumm
        st.setState({ unread: { ...st.getState().unread, [m.channelId]: { count: u.count + 1, mention: u.mention || (mention && level !== "none") } } });
        if (level === "none" || (level === "mentions" && !mention)) { /* still */ }
        else if (mention && me?.status !== "dnd") notify(m);
        else if (!mention && me?.status !== "dnd") receiveSound(); // Erwähnungen klingeln schon über notify()
      }
      if (st.getState().dms.some((d) => d.id === m.channelId) === false && !st.getState().guilds.some((g) => g.channels.some((c) => c.id === m.channelId))) st.getState().loadDms();
    }
  });
  const upd = (m: any) => st.setState({ messages: { ...st.getState().messages, [m.channelId]: (st.getState().messages[m.channelId] ?? []).map((x) => (x.id === m.id ? m : x)) } });
  s.on("message:update", upd);
  s.on("message:reactions", (r) => {
    const msgs = st.getState().messages[r.channelId] ?? [];
    const meId = st.getState().me?.id;
    st.setState({ messages: { ...st.getState().messages, [r.channelId]: msgs.map((x) => (x.id === r.id ? { ...x, reactions: r.reactions.map((rx: any) => ({ ...rx, me: r.by === meId ? (x.reactions.find((y: any) => y.emoji === rx.emoji)?.me || rx.emoji === r.emoji) : x.reactions.find((y: any) => y.emoji === rx.emoji)?.me ?? false })) } : x)) } });
    if (r.super && st.getState().channelId === r.channelId) st.setState({ superBurst: { emoji: r.emoji, key: Date.now() } });
  });
  s.on("message:delete", ({ id, channelId }) => st.setState({ messages: { ...st.getState().messages, [channelId]: (st.getState().messages[channelId] ?? []).filter((x) => x.id !== id) } }));
  s.on("typing", ({ channelId, userId }) => {
    if (userId === st.getState().me?.id) return;
    st.setState({ typing: { ...st.getState().typing, [channelId]: { ...(st.getState().typing[channelId] ?? {}), [userId]: Date.now() } } });
  });
  s.on("presence", ({ userId, status }) => st.setState({ presence: { ...st.getState().presence, [userId]: status } }));
  s.on("guild:update", ({ guildId }) => st.getState().reloadGuild(guildId));
  s.on("guild:delete", ({ guildId }) => st.setState((x) => ({ guilds: x.guilds.filter((g) => g.id !== guildId), ...(x.guildId === guildId ? { guildId: null, channelId: null } : {}) })));
  s.on("members:update", ({ guildId }) => { st.getState().loadMembers(guildId); st.getState().reloadGuild(guildId); });
  s.on("relationships:update", () => st.getState().loadRelationships());
  s.on("dms:update", () => st.getState().loadDms());
  s.on("voice:all", (all) => st.setState({ voice: all }));
  s.on("voice:update", ({ channelId, states }) => st.setState({ voice: { ...st.getState().voice, [channelId]: states } }));
  s.on("connect", () => { st.getState().loadGuilds(); st.getState().loadDms(); });
  s.on("hub:reminder", (r) => { import("./modules/tasks/reminders").then((m) => m.showReminder(r)).catch(() => {}); });
}

// Dezenter Empfangston für fremde Nachrichten in Kanälen, die gerade nicht sichtbar sind (max. alle 1,5 s)
let lastReceive = 0;
function receiveSound() {
  if (Date.now() - lastReceive < 1500) return;
  lastReceive = Date.now();
  import("./design/sounds").then((s) => s.playUi("receive")).catch(() => {});
}

function fetch_ack(cid: string) { api(`/channels/${cid}/ack`, { method: "POST", body: {} }).catch(() => {}); }

function notify(m: any) {
  if (!("Notification" in window)) return;
  const prefs = useStore.getState().me?.prefs ?? {};
  playNotifySound(prefs.notifySound ?? "default", (prefs.notifyVolume ?? 50) / 200);
  if (Notification.permission === "granted") new Notification(m.author.display_name, { body: m.content.slice(0, 140), icon: m.author.avatar_url ?? "/logo.svg", silent: true });
  (window as any).nexusDesktop?.flash?.();
}

// Desktop-App: Zahl der ungelesenen Erwähnungen als Badge/Tray-Hinweis
if ((window as any).nexusDesktop?.setBadge) {
  let last = -1;
  useStore.subscribe((st) => {
    const n = Object.values(st.unread).filter((u) => u.mention).length;
    if (n !== last) { last = n; (window as any).nexusDesktop.setBadge(n); }
  });
}

export const STATUS_COLOR: Record<string, string> = { online: "#23a55a", idle: "#f0b232", dnd: "#f23f43", offline: "#80848e", invisible: "#80848e" };
export const STATUS_LABEL: Record<string, string> = { online: "Online", idle: t("sidebar.abwesend"), dnd: t("sidebar.bitte_nicht_stoeren"), invisible: t("store.unsichtbar"), offline: "Offline" };
