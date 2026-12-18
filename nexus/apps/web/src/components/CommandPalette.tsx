// Befehlspalette (⌘K / Strg+K / Strg+P): springen zu Servern, Kanälen, DMs und Business-Modulen, Aktionen ausführen
// und – ab zwei Zeichen – den ganzen Server durchsuchen (src/search/*: Nachrichten, Aufgaben, Kunden, Rechnungen, Wiki, Dateien …).
// Präfixe: `>` Befehle, `#` Kanäle, `@` Personen, `t:` Aufgaben, `k:` Kunden, `d:` Deals, `r:` Rechnungen, `e:` Termine, `w:` Wiki, `f:` Dateien, `m:` Nachrichten, `db:` Zeilen.
import { useFocusTrap } from "../a11y/focus";
import { t as tr } from "../i18n";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Search, Hash, Home, Plus, UserPlus, Settings, SunMoon, Volume2, VolumeX, Keyboard, LogOut, Sparkles, Users, Compass,
  Bot, PanelRight, CornerDownLeft, MessageCircle, Server, TriangleAlert, RotateCw, SearchX, History, X, Zap, NotebookPen, PenSquare, Target, ClipboardCheck, type LucideIcon, DatabaseBackup, ArchiveRestore,
} from "lucide-react";
import { useStore, can, P } from "../store";
import { api, closeSocket } from "../api";
import { HUB_MODULES } from "../modules";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi, getUiSoundPrefs, setUiSoundPrefs } from "../design/sounds";
import { Avatar, Kbd, toast } from "./ui";
import { CHANNEL_ICON } from "./Sidebar";
import { useNavUi, closePalette, openShortcuts, MOD } from "./Shortcuts";
import { parseQuery, matchQuick, PREFIXES, type SearchType } from "../search/parse";
import { TYPE_META, FILTER_ORDER, type SearchHit, type Seg } from "../search/types";
import { useRemoteSearch } from "../search/api";
import { Segs } from "../search/Segs";
import { PreviewPane } from "../search/Preview";
import { openHit } from "../search/open";
import { loadRecent, pushRecent, clearRecent, type RecentEntry } from "../search/recent";
import { runQuick, QUICK_META } from "../search/quick";
import { openAssist } from "../modules/assist/host";

type Item = {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  keywords?: string;
  icon: ReactNode;
  hint?: ReactNode;
  run: () => void | Promise<void>;
  /** Vorrang bei leerer Suche (kleiner = weiter oben) */
  rank?: number;
  /** Treffer der Server-Suche (Titel mit Hervorhebung, Ausschnitt, Vorschau) */
  hit?: SearchHit;
  snippet?: Seg[];
  /** Statt auszuführen den Text ins Suchfeld schreiben (z. B. „Neue Aufgabe: “) */
  fill?: string;
  /** Wird beim Ausführen unter „Zuletzt geöffnet“ gemerkt */
  recent?: RecentEntry;
};

// ---------------------------------------------------------------- Fuzzy-Suche
/** Liefert Punktzahl (höher = besser) und Trefferpositionen, oder null. */
export function fuzzy(query: string, text: string): { score: number; hits: number[] } | null {
  const q = query.toLowerCase().replace(/\s+/g, " ").trim();
  if (!q) return { score: 0, hits: [] };
  const t = text.toLowerCase();
  // 1) zusammenhängender Treffer: am besten
  const idx = t.indexOf(q);
  if (idx >= 0) {
    const boundary = idx === 0 || /[\s\-_#/·]/.test(t[idx - 1]);
    return { score: 1000 - idx * 2 + (boundary ? 300 : 0) - t.length * 0.5, hits: Array.from({ length: q.length }, (_, i) => idx + i) };
  }
  // 2) Teilfolge mit Boni für Wortanfänge und Folgen
  const hits: number[] = [];
  let score = 0, ti = 0, prev = -2;
  for (const ch of q) {
    if (ch === " ") continue;
    let found = -1;
    // bevorzugt Wortanfang
    for (let j = ti; j < t.length; j++) {
      if (t[j] === ch && (j === 0 || /[\s\-_#/·]/.test(t[j - 1]))) { found = j; break; }
    }
    if (found < 0 || (prev >= 0 && t.indexOf(ch, ti) === prev + 1)) found = t.indexOf(ch, ti);
    if (found < 0) return null;
    score += found === prev + 1 ? 12 : 1;
    if (found === 0 || /[\s\-_#/·]/.test(t[found - 1])) score += 10;
    score -= Math.min(6, found - ti) * 0.6;
    hits.push(found); prev = found; ti = found + 1;
  }
  return { score: score - t.length * 0.3, hits };
}

function Highlight({ text, hits }: { text: string; hits: number[] }) {
  if (!hits.length) return <>{text}</>;
  const set = new Set(hits);
  const out: ReactNode[] = [];
  let buf = "", on = false;
  const flush = (k: number) => { if (buf) out.push(on ? <mark key={k} className="bg-transparent text-fg-strong font-semibold underline decoration-brand/60 decoration-2 underline-offset-[3px]">{buf}</mark> : <span key={k}>{buf}</span>); buf = ""; };
  [...text].forEach((c, i) => { const h = set.has(i); if (h !== on) { flush(i); on = h; } buf += c; });
  flush(text.length);
  return <>{out}</>;
}

const Tile = ({ icon: Icon, color, children }: { icon?: LucideIcon; color?: string; children?: ReactNode }) => (
  <span className="w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0 text-white"
    style={{ background: color ? `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 62%, #000))` : "var(--bg-3)", color: color ? "#fff" : "var(--fg-muted)" }}>
    {Icon ? <Icon size={15} /> : children}
  </span>
);

// ---------------------------------------------------------------- Einträge
function useItems(): Item[] {
  const { guilds, guildId, channelId, dms, me, openModal, select, memberListOpen } = useStore();
  return useMemo(() => {
    const items: Item[] = [];
    const cur = guilds.find((g) => g.id === guildId);
    items.push({ id: "home", group: tr("commandPalette.springen_zu"), title: tr("commandPalette.startseite"), subtitle: tr("commandPalette.freunde_direktnachrichten"), keywords: "home freunde dms", icon: <Tile icon={Home} color="#6865f5" />, run: () => select(null, null), rank: cur ? 50 : 90 });

    // Business-Module des aktuellen Servers (sonst des ersten)
    const hubGuild = cur ?? guilds[0];
    if (hubGuild) HUB_MODULES.forEach((m, i) => items.push({
      id: `hub:${hubGuild.id}:${m.id}`, group: tr("commandPalette.springen_zu"), title: m.label, subtitle: `Business · ${hubGuild.name}`, keywords: `business modul ${m.id}`,
      icon: <Tile icon={m.icon} color={m.color} />, run: () => select(hubGuild.id, `hub:${m.id}`), rank: cur ? 10 + i : 200,
    }));
    if (hubGuild) items.push({
      id: `auto-new:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("automations.new"), subtitle: `${tr("automations.title")} · ${hubGuild.name}`, keywords: "automation automationen workflow neu erstellen trigger",
      icon: <Tile icon={Zap} color="#14c8a8" />, run: () => { try { sessionStorage.setItem("nexus.automations.new", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:automations"); }, rank: cur ? 40 : 205,
    });
    if (hubGuild) items.push({
      id: `auto-ai:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("automations.palette.ai"), subtitle: `${tr("automations.title")} · ${hubGuild.name}`, keywords: "automation claude ki ai vorlage vorlagen freigabe bewerten entwurf",
      icon: <Tile icon={Zap} color="#d97757" />, run: () => { try { sessionStorage.setItem("nexus.automations.templatesAi", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:automations"); }, rank: cur ? 41 : 206,
    });

    if (hubGuild) items.push({
      id: `meeting-new:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("meetings.new"), subtitle: `${tr("meetings.title")} · ${hubGuild.name}`, keywords: "besprechung meeting protokoll neu transkript",
      icon: <Tile icon={NotebookPen} color="#e0527a" />, run: () => { try { sessionStorage.setItem("nexus.meetings.new", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:meetings"); }, rank: cur ? 41 : 206,
    });

    if (hubGuild) items.push({
      id: `agent-new:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("agents.cmd_new"), subtitle: `${tr("agents.title")} · ${hubGuild.name}`, keywords: "agent agenten claude vertrieb buchhaltung support rolle neu anlegen",
      icon: <Tile icon={Bot} color="#d97757" />, run: () => { try { sessionStorage.setItem("nexus.agents.new", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:agents"); }, rank: cur ? 42 : 207,
    });

    if (hubGuild) items.push({
      id: `goal-new:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("goals.cmd_new"), subtitle: `${tr("goals.title")} · ${hubGuild.name}`, keywords: "ziel ziele okr key result neu anlegen goal milestone",
      icon: <Tile icon={Target} color="#f5a524" />, run: () => { try { sessionStorage.setItem("nexus.goals.new", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:goals"); }, rank: cur ? 43 : 208,
    });
    if (hubGuild) items.push({
      id: `goal-checkin:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("goals.cmd_checkin"), subtitle: `${tr("goals.title")} · ${hubGuild.name}`, keywords: "check-in checkin woche wochenrückblick was lief was hakt team",
      icon: <Tile icon={ClipboardCheck} color="#f5a524" />, run: () => { try { sessionStorage.setItem("nexus.goals.checkin", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:goals"); }, rank: cur ? 44 : 209,
    });
    if (hubGuild) items.push({
      id: `mail-new:${hubGuild.id}`, group: tr("commandPalette.springen_zu"), title: tr("mail.compose.new"), subtitle: `${tr("mail.title")} · ${hubGuild.name}`, keywords: "mail email e-mail schreiben neue nachricht posteingang senden",
      icon: <Tile icon={PenSquare} color="#0a84ff" />, run: () => { try { sessionStorage.setItem("nexus.mail.compose", "1"); } catch { /* ignore */ } select(hubGuild.id, "hub:mail"); window.dispatchEvent(new Event("nexus:mail-compose")); }, rank: cur ? 41 : 206,
    });

    for (const g of guilds) {
      items.push({
        id: `g:${g.id}`, group: tr("commandPalette.springen_zu"), title: g.name, subtitle: "Server", keywords: "server",
        icon: g.icon_url ? <img src={g.icon_url} className="w-7 h-7 rounded-[8px] object-cover" /> : <Tile><span className="text-[11px] font-semibold text-fg-strong">{g.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</span></Tile>,
        run: () => select(g.id), rank: g.id === guildId ? 999 : 60,
      });
      for (const c of g.channels) {
        if (c.type === "category") continue;
        const Icon = CHANNEL_ICON[c.type] ?? Hash;
        const parent = c.parent_id ? g.channels.find((x) => x.id === c.parent_id)?.name : undefined;
        items.push({
          id: `c:${c.id}`, group: tr("commandPalette.springen_zu"), title: c.name, subtitle: [g.name, parent].filter(Boolean).join(" · "), keywords: `kanal ${c.type}`,
          icon: <Tile><Icon size={15} className={c.type === "claude" ? "text-claude" : ""} /></Tile>,
          run: () => select(g.id, c.id), rank: g.id === guildId ? (c.id === channelId ? 998 : 20) : 300,
        });
      }
    }
    for (const d of dms) {
      const other = d.recipients?.[0];
      const name = d.type === "group_dm" ? d.name || d.recipients?.map((r: any) => r.display_name).join(", ") : other?.display_name;
      if (!name) continue;
      items.push({
        id: `dm:${d.id}`, group: tr("commandPalette.springen_zu"), title: name, subtitle: d.type === "group_dm" ? tr("chatChatDialogs.gruppe") : `Direktnachricht · @${other?.username ?? ""}`, keywords: `dm nachricht ${other?.username ?? ""}`,
        icon: d.type === "group_dm" ? <Tile icon={Users} color="#30d158" /> : <Avatar user={other} size={28} />,
        run: () => select(null, d.id), rank: guildId ? 400 : 30,
      });
    }

    // ---- Aktionen
    const A = (id: string, title: string, icon: ReactNode, run: () => void | Promise<void>, extra: Partial<Item> = {}) =>
      items.push({ id: `a:${id}`, group: tr("commandPalette.aktionen"), title, icon, run, rank: 100, ...extra });
    if (cur && can(cur.permissions, P.MANAGE_CHANNELS)) A("createChannel", "Kanal erstellen", <Tile icon={Plus} />, () => openModal("createChannel", { guild: cur }), { subtitle: cur.name, keywords: "neu channel" });
    if (cur && can(cur.permissions, P.CREATE_INVITE)) A("invite", "Leute einladen", <Tile icon={UserPlus} />, () => openModal("invite", { guild: cur }), { subtitle: cur.name, keywords: "einladung invite link" });
    if (cur && can(cur.permissions, P.MANAGE_GUILD)) A("guildSettings", tr("commandPalette.server_einstellungen_oeffnen"), <Tile icon={Server} />, () => openModal("guildSettings", { guild: cur }), { subtitle: cur.name, rank: 140 });
    A("settings", tr("shortcuts.einstellungen_oeffnen"), <Tile icon={Settings} />, () => openModal("userSettings"), { hint: <><Kbd>{MOD}</Kbd><Kbd>,</Kbd></>, keywords: "profil konto optionen" });
    const light = (me?.app_theme ?? "dark") === "light";
    A("theme", light ? tr("commandPalette.dunkles_design_verwenden") : tr("commandPalette.helles_design_verwenden"), <Tile icon={SunMoon} />, async () => {
      const t = light ? "dark" : "light";
      document.documentElement.dataset.theme = t;
      useStore.setState({ me: { ...useStore.getState().me, app_theme: t } });
      await api("/me", { method: "PATCH", body: { appTheme: t } }).catch(() => toast(tr("commandPalette.design_konnte_nicht_gespeichert_werden"), { kind: "error" }));
    }, { keywords: "design hell dunkel theme dark light modus umschalten" });
    const soundsOn = getUiSoundPrefs().enabled;
    A("sounds", soundsOn ? tr("commandPalette.toene_ausschalten") : tr("commandPalette.toene_einschalten"), <Tile icon={soundsOn ? VolumeX : Volume2} />, async () => {
      await setUiSoundPrefs({ enabled: !soundsOn });
      if (!soundsOn) playUi("toggleOn", { force: true });
      toast(soundsOn ? tr("commandPalette.toene_aus") : tr("commandPalette.toene_an"), { kind: "info" });
    }, { keywords: "sound audio ton klang an aus stumm" });
    A("shortcuts", tr("shortcuts.tastenkuerzel_anzeigen"), <Tile icon={Keyboard} />, () => openShortcuts(), { hint: <Kbd>?</Kbd>, keywords: "hilfe tastatur shortcuts" });
    if (cur) A("members", memberListOpen ? tr("commandPalette.mitgliederliste_ausblenden") : tr("commandPalette.mitgliederliste_einblenden"), <Tile icon={PanelRight} />, () => useStore.setState({ memberListOpen: !memberListOpen }), { keywords: "mitglieder leiste", rank: 150 });
    if (cur && can(cur.permissions, P.MANAGE_DATA)) {
      (["task", "company", "event", "deal", "contact"] as const).forEach((k, n) => A(`quick:${k}`, QUICK_META[k].title, <Tile icon={Zap} color="#ff9f0a" />, () => {}, { fill: `${QUICK_META[k].title}: `, subtitle: QUICK_META[k].placeholder, keywords: QUICK_META[k].keywords, rank: 110 + n }));
    }
    if (cur && can(cur.permissions, P.USE_CLAUDE)) {
      const ch = cur.channels.find((c: any) => c.id === channelId);
      if (ch && ch.type !== "category") A("assist-chat", tr("assist.cmd_chat"), <Tile icon={Sparkles} color="#d97757" />, () => openAssist(cur.id, { action: "chat.thread_summary", ref: { channel_id: ch.id } }), { subtitle: `#${ch.name}`, keywords: "claude zusammenfassen thread kanal unterhaltung assist", rank: 120 });
      A("assist-plan", tr("assist.cmd_plan"), <Tile icon={Sparkles} color="#d97757" />, () => openAssist(cur.id, { action: "task.weekplan" }), { subtitle: cur.name, keywords: "claude wochenplan aufgaben planen assist", rank: 121 });
      A("assist-report", tr("assist.cmd_report"), <Tile icon={Sparkles} color="#d97757" />, () => openAssist(cur.id, { action: "report.weekly", params: { preset: "last_week" } }), { subtitle: cur.name, keywords: "claude wochenbericht bericht kennzahlen assist", rank: 122 });
    }
    A("claude", "Mit Claude chatten", <Tile icon={Sparkles} color="#d97757" />, async () => {
      const r = await api("/dms", { body: { userIds: ["claude"] } }); await useStore.getState().loadDms(); select(null, r.id);
    }, { keywords: "ki ai assistent" });
    A("newDm", "Neue Direktnachricht", <Tile icon={MessageCircle} />, () => openModal("newDm"), { keywords: "dm unterhaltung beginnen", rank: 130 });
    A("createGuild", "Neuen Server anlegen", <Tile icon={Plus} color="#30d158" />, () => openModal("createGuild"), { keywords: "server erstellen hinzufügen workspace", rank: 160 });
    A("joinGuild", "Server beitreten", <Tile icon={Compass} />, () => openModal("joinInvite", {}), { keywords: "einladung code", rank: 170 });
    if (cur && cur.owner_id === me?.id) A("backupNow", tr("backup.palette.now"), <Tile icon={DatabaseBackup} color="#30b956" />, () => openModal("guildSettings", { guild: cur, tab: "backup" }), { subtitle: cur.name, keywords: "backup sicherung export exportieren archiv wiederherstellen nexus datei automatisch", rank: 175 });
    A("importGuild", tr("backup.palette.import"), <Tile icon={ArchiveRestore} color="#30b956" />, () => openModal("importGuild"), { keywords: "import wiederherstellen backup sicherung umzug nexus datei server", rank: 176 });
    A("friend", tr("modals.freund_hinzufuegen"), <Tile icon={UserPlus} />, () => { select(null, null); setTimeout(() => window.dispatchEvent(new CustomEvent("nexus:add-friend")), 50); }, { keywords: "freunde anfrage", rank: 165 });
    A("logout", "Abmelden", <Tile icon={LogOut} />, async () => { await api("/auth/logout", { method: "POST", body: {} }).catch(() => {}); closeSocket(); location.reload(); }, { keywords: "logout ausloggen", rank: 900 });
    return items;
  }, [guilds, guildId, channelId, dms, me, memberListOpen]);
}

// ---------------------------------------------------------------- Komponente
export default function CommandPalette() {
  const open = useNavUi((s) => s.palette);
  useEffect(() => { if (open) playUi("open"); }, [open]);
  // Jedes Öffnen setzt die Palette zurück (sonst lebt beim schnellen Wieder-Öffnen während der Ausblend-Animation der alte Text weiter)
  const gen = useRef(0), was = useRef(false);
  if (open && !was.current) gen.current++;
  was.current = open;
  return createPortal(<AnimatePresence>{open && <Palette key="p" gen={gen.current} />}</AnimatePresence>, document.body);
}

type R = Item & { hits: number[]; score: number };

const hitToItem = (hit: SearchHit, guildId: string): Item => {
  const m = TYPE_META[hit.type];
  return {
    id: `r:${hit.type}:${hit.id}`, group: m.group, title: hit.title.map((s) => s.t).join(""), subtitle: hit.subtitle, hit, snippet: hit.snippet,
    icon: <Tile icon={m.icon} color={m.color} />,
    run: () => openHit(hit, guildId),
    recent: { kind: "hit", id: `${hit.type}:${hit.id}`, at: Date.now(), guildId, hit: { id: hit.id, type: hit.type, title: hit.title, subtitle: hit.subtitle, nav: hit.nav, snippet: hit.snippet, at: hit.at, score: hit.score, preview: hit.preview } },
  };
};

function Palette({ gen }: { gen: number }) {
  const dlgRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dlgRef, { initialFocus: false });
  const all = useItems();
  const guilds = useStore((s) => s.guilds);
  const guildId = useStore((s) => s.guildId);
  const cur = guilds.find((g) => g.id === guildId);
  const scopeGuild = cur ?? guilds[0];
  const canWrite = !!scopeGuild && can(scopeGuild.permissions, P.MANAGE_DATA);

  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [typeFilter, setTypeFilter] = useState<SearchType | null>(null);
  const [recent, setRecent] = useState<RecentEntry[]>(() => loadRecent());
  const [chipCounts, setChipCounts] = useState<Partial<Record<SearchType, number>> | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mouseMoved = useRef(false);

  const parsed = useMemo(() => parseQuery(q), [q]);
  const effTypes: SearchType[] | null = typeFilter ? [typeFilter] : parsed.types;
  const remoteOn = parsed.mode !== "commands" && parsed.text.length >= 2 && !!scopeGuild;
  const remote = useRemoteSearch(scopeGuild?.id, parsed.text, effTypes, remoteOn);
  const quick = useMemo(() => (canWrite && parsed.mode === "all" ? matchQuick(parsed.raw) : null), [parsed, canWrite]);

  // Chips merken, solange nicht gefiltert wird (damit sie beim Filtern stabil bleiben)
  useEffect(() => { if (!effTypes && remote.status === "done") setChipCounts(remote.counts); if (!parsed.text) setChipCounts(null); }, [remote.status, remote.counts, parsed.text, effTypes?.join()]);

  const chipTypes = useMemo(() => {
    const base = chipCounts ? FILTER_ORDER.filter((t) => (chipCounts[t] ?? 0) > 0) : FILTER_ORDER;
    return typeFilter && !base.includes(typeFilter) ? [...base, typeFilter] : base;
  }, [chipCounts, typeFilter]);

  const results = useMemo(() => {
    const query = parsed.text;
    let list: R[];
    const wrap = (items: Item[]): R[] => items.map((i) => ({ ...i, hits: [], score: 0 }));
    if (parsed.mode === "commands") {
      const acts = all.filter((i) => i.group === "Aktionen");
      if (!query) list = wrap(acts.sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)));
      else {
        list = [];
        for (const i of acts) { const t = fuzzy(query, i.title); const k = t ? null : fuzzy(query, `${i.subtitle ?? ""} ${i.keywords ?? ""}`); if (t) list.push({ ...i, hits: t.hits, score: t.score }); else if (k) list.push({ ...i, hits: [], score: k.score * 0.4 - 40 }); }
        list.sort((a, b) => b.score - a.score);
      }
      return list;
    }
    const only = effTypes;
    if (only) {
      // Bereichssuche: lokal nur Kanäle bzw. Direktnachrichten, sonst kommt alles vom Server
      const prefixOf = only.includes("channel") ? "c:" : only.includes("member") ? "dm:" : null;
      const pool = prefixOf ? all.filter((i) => i.id.startsWith(prefixOf)) : [];
      list = [];
      for (const i of pool) { const t = fuzzy(query, i.title); if (t) list.push({ ...i, hits: t.hits, score: t.score - (i.rank ?? 100) * 0.01 }); }
      list.sort((a, b) => b.score - a.score);
      return list.slice(0, 12);
    }
    if (!query) {
      const jump = all.filter((i) => i.group === tr("commandPalette.springen_zu")).sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)).slice(0, 6);
      const acts = all.filter((i) => i.group === "Aktionen").sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)).slice(0, 8);
      const recents: Item[] = [];
      for (const r of recent.slice(0, 5)) {
        if (r.kind === "local") { const it = all.find((i) => i.id === r.id); if (it) recents.push({ ...it, group: tr("commandPalette.zuletzt_geoeffnet"), recent: r }); }
        else if (guilds.some((g) => g.id === r.guildId)) recents.push({ ...hitToItem({ ...r.hit, snippet: r.hit.snippet ?? [] } as SearchHit, r.guildId), group: tr("commandPalette.zuletzt_geoeffnet") });
      }
      const seen = new Set(recents.map((i) => i.id));
      list = wrap([...recents, ...jump.filter((i) => !seen.has(i.id)), ...acts.filter((i) => !seen.has(i.id))]);
    } else {
      list = [];
      for (const i of all) {
        const t = fuzzy(query, i.title);
        const k = t ? null : fuzzy(query, `${i.subtitle ?? ""} ${i.keywords ?? ""}`);
        if (t) list.push({ ...i, hits: t.hits, score: t.score + (i.group === tr("commandPalette.springen_zu") ? 4 : 0) - (i.rank ?? 100) * 0.01 });
        else if (k) list.push({ ...i, hits: [], score: k.score * 0.4 - 40 });
      }
      list.sort((a, b) => b.score - a.score);
      list = list.slice(0, 40);
      // nach Gruppe bündeln, Reihenfolge der Gruppen nach bestem Treffer
      const order = [...new Set(list.map((i) => i.group))];
      list = order.flatMap((g) => list.filter((i) => i.group === g));
    }
    return list;
  }, [parsed, effTypes?.join(), all, recent, guilds]);

  // Schnellaktion („Neue Aufgabe: …“) ganz oben, danach lokale Treffer, danach Server-Treffer
  const rows = useMemo(() => {
    const out: R[] = [];
    if (quick && scopeGuild) {
      const meta = QUICK_META[quick.kind];
      out.push({
        id: `q:${quick.kind}`, group: tr("commandPalette.schnellaktion"), title: quick.payload ? `${meta.title}: ${quick.payload}` : meta.title,
        subtitle: quick.payload ? tr("commandPalette.direkt_anlegen") : meta.placeholder, icon: <Tile icon={Zap} color="#ff9f0a" />, hits: [], score: 0,
        hint: <Kbd>↵</Kbd>, run: () => runQuick(quick.kind, quick.payload, scopeGuild.id),
        ...(quick.payload ? {} : { fill: `${meta.title}: ` }),
      });
    }
    // Server-Treffer, die lokal schon vorkommen (Kanäle), nicht doppeln
    const localIds = new Set(results.map((r) => r.id));
    const remoteItems: R[] = remoteOn && scopeGuild
      ? remote.hits.filter((h) => !(h.type === "channel" && localIds.has(`c:${h.id}`))).map((h) => ({ ...hitToItem(h, scopeGuild.id), hits: [], score: 0 }))
      : [];
    return [...out, ...results.filter((r) => !(quick && r.id.startsWith("a:quick:"))), ...remoteItems];
  }, [quick, results, remote.hits, remoteOn, scopeGuild]);

  useEffect(() => { setSel(0); }, [q, typeFilter]);
  useLayoutEffect(() => { setQ(""); setTypeFilter(null); setSel(0); setRecent(loadRecent()); inputRef.current?.focus(); }, [gen]);
  useEffect(() => { setSel((s) => Math.min(s, Math.max(0, rows.length - 1))); }, [rows.length]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const close = () => { playUi("close"); closePalette(); };
  const run = async (i: R | Item | undefined) => {
    if (!i) return;
    if (i.fill !== undefined) { setQ(i.fill); setTypeFilter(null); requestAnimationFrame(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }); return; }
    playUi("tap");
    if (i.recent) pushRecent(i.recent);
    else if (i.group === tr("commandPalette.springen_zu")) pushRecent({ kind: "local", id: i.id, at: Date.now() });
    closePalette();
    try { await i.run(); } catch (e: any) { toast(e?.message ?? tr("commandPalette.aktion_fehlgeschlagen"), { kind: "error" }); }
  };
  const cycleFilter = (dir: 1 | -1) => {
    const order: (SearchType | null)[] = [null, ...chipTypes];
    const idx = order.indexOf(typeFilter ?? (parsed.types?.length === 1 ? parsed.types[0] : null));
    setTypeFilter(order[(idx + dir + order.length) % order.length]);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(rows.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "PageDown") { e.preventDefault(); setSel((s) => Math.min(rows.length - 1, s + 8)); }
    else if (e.key === "PageUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 8)); }
    else if (e.key === "Home" && !q) { e.preventDefault(); setSel(0); }
    else if (e.key === "End" && !q) { e.preventDefault(); setSel(rows.length - 1); }
    else if (e.key === "Tab") { e.preventDefault(); cycleFilter(e.shiftKey ? -1 : 1); }
    else if (e.key === "Backspace" && !q && typeFilter) { e.preventDefault(); setTypeFilter(null); }
    else if (e.key === "Enter") { e.preventDefault(); run(rows[sel]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  };

  const selected = rows[sel];
  const showPane = remoteOn && remote.status !== "error" && rows.length > 0;
  const loading = remoteOn && remote.status === "loading";
  const failed = remoteOn && remote.status === "error";
  const remoteCount = remote.hits.length;
  const nothing = rows.length === 0 && !loading && !failed;
  const activeChip: SearchType | null = typeFilter ?? (parsed.types?.length === 1 ? parsed.types[0] : null);
  const showChips = remoteOn || !!typeFilter || (parsed.mode === "types");
  const liveMsg = failed ? remote.error ?? tr("commandPalette.fehler_bei_der_suche") : loading ? tr("commandPalette.suche_laeuft") : remoteOn && remote.status === "done" ? tr("commandPalette.remotecount_treffer_im_workspace", { remoteCount }) : "";

  let lastGroup = "";
  return (
    <motion.div className="fixed inset-0 z-[70] flex justify-center items-start px-4 pt-[12vh] max-md:p-0"
      style={{ background: "var(--overlay)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} transition={tween(DUR.fast)}
      onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <motion.div ref={dlgRef} data-focus-trap role="dialog" aria-modal="true" aria-label={tr("commandPalette.befehlspalette")} data-testid="command-palette"
        className={`glass-strong rounded-[20px] w-full overflow-hidden flex flex-col transition-[max-width] duration-200 ${showPane ? "max-w-[940px]" : "max-w-[640px]"} max-md:max-w-none max-md:rounded-none max-md:h-[100dvh] max-md:pt-[var(--sat)]`}
        initial={{ opacity: 0, scale: 0.96, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4, transition: tween(DUR.fast) }} transition={spring}
        onKeyDown={onKey}>
        <div className="flex items-center gap-3 px-4 h-[58px] max-md:h-[56px] shrink-0" style={{ borderBottom: "1px solid var(--separator)", background: "linear-gradient(180deg, rgb(255 255 255 / .035), transparent)" }}>
          <Search size={19} className="text-fg-muted shrink-0" />
          {parsed.label && parsed.mode !== "all" && (
            <span className="shrink-0 h-6 px-2 rounded-md text-[12px] font-medium flex items-center text-brand" style={{ background: "color-mix(in oklab, var(--brand) 16%, transparent)" }} data-testid="palette-prefix">{parsed.label}</span>
          )}
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("commandPalette.suche_nach_kanaelen_personen_oder")}
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-haspopup="listbox"
            aria-activedescendant={rows.length ? `pal-${sel}` : undefined} aria-label={tr("commandPalette.suche_und_befehle")} enterKeyHint="go"
            className="flex-1 min-w-0 text-ellipsis bg-transparent outline-none text-[16.5px] text-fg-strong placeholder:text-fg-subtle tracking-tight" spellCheck={false} autoComplete="off" />
          {loading && <span className="w-4 h-4 rounded-full border-2 border-fg-subtle/40 border-t-brand animate-spin shrink-0" aria-hidden />}
          {q && <button type="button" aria-label={tr("commandPalette.eingabe_loeschen")} onClick={() => { setQ(""); setTypeFilter(null); inputRef.current?.focus(); }} className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-fg-subtle hover:text-fg-strong hover:bg-bg-hover"><X size={14} /></button>}
          <span className="max-md:hidden"><Kbd>Esc</Kbd></span>
          <button type="button" onClick={close} className="md:hidden text-[14px] text-brand font-medium px-1 shrink-0">{tr("chatChatDialogs.abbrechen")}</button>
        </div>
        {showChips && (
          <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto shrink-0" style={{ borderBottom: "1px solid var(--separator)", scrollbarWidth: "none" }} role="toolbar" aria-label={tr("commandPalette.bereich_filtern")}>
            <Chip active={!activeChip} onClick={() => setTypeFilter(null)}>{tr("commandPalette.alle")}</Chip>
            {chipTypes.map((t) => (
              <Chip key={t} active={activeChip === t} onClick={() => setTypeFilter(activeChip === t ? null : t)}>
                {TYPE_META[t].group}{chipCounts?.[t] ? <span className="ml-1 text-fg-subtle tabular-nums">{chipCounts[t]}</span> : null}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex min-h-0 flex-1">
          <div ref={listRef} id="palette-list" role="listbox" aria-label={tr("chatChatPanel.ergebnisse")}
            className={`min-w-0 flex-1 max-h-[min(56vh,460px)] max-md:max-h-none overflow-y-auto p-2 ${showPane ? "md:w-[58%] md:flex-none md:border-r md:border-[var(--separator)]" : ""}`}
            onMouseMove={() => { mouseMoved.current = true; }}>
            {rows.map((r, i) => {
              const header = r.group !== lastGroup ? (lastGroup = r.group) : null;
              const active = i === sel;
              return (
                <div key={r.id} role="presentation">
                  {header && (
                    <div role="presentation" className="section-label px-2.5 pt-2.5 pb-1.5 first:pt-1 flex items-center justify-between">
                      <span>{header}</span>
                      {header === tr("commandPalette.zuletzt_geoeffnet") && <button type="button" tabIndex={-1} className="text-[11.5px] text-fg-subtle hover:text-fg-strong normal-case font-normal" onMouseDown={(e) => e.preventDefault()} onClick={() => { clearRecent(); setRecent([]); }}>{tr("chatChatPanel.loeschen")}</button>}
                    </div>
                  )}
                  <div id={`pal-${i}`} data-idx={i} role="option" aria-selected={active} data-kind={r.hit ? r.hit.type : "local"}
                    className={`row-interactive relative flex items-center gap-3 px-2.5 ${r.snippet?.length ? "min-h-[52px] py-1.5" : "h-11"} max-md:min-h-12 cursor-pointer animate-slide-up !shadow-none aria-selected:![background:transparent]`}
                    style={{ animationDelay: `${Math.min(i, 14) * 14}ms`, animationDuration: "260ms" }}
                    onMouseEnter={() => { if (mouseMoved.current) setSel(i); }}
                    onClick={() => run(r)}>
                    {active && <motion.span layoutId="pal-active" className="absolute inset-0 rounded-[10px]" style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--brand) 20%, transparent), var(--bg-active) 75%)", boxShadow: "inset 0 0 0 0.5px color-mix(in oklab, var(--brand) 35%, transparent), 0 6px 18px -10px color-mix(in oklab, var(--brand) 60%, transparent)" }} transition={{ type: "spring", stiffness: 700, damping: 44, mass: 0.5 }} />}
                    <span className="relative flex items-center gap-3 min-w-0 flex-1">
                      {r.icon}
                      <span className="min-w-0 flex-1 flex flex-col justify-center">
                        <span className="min-w-0 flex items-baseline gap-2">
                          <span className={`truncate text-[14px] ${active ? "text-fg-strong" : "text-fg"}`}>{r.hit ? <Segs segs={r.hit.title} /> : <Highlight text={r.title} hits={r.hits} />}</span>
                          {r.subtitle && <span className="truncate text-[12.5px] text-fg-subtle">{r.subtitle}</span>}
                        </span>
                        {!!r.snippet?.length && <span className="truncate text-[12px] text-fg-muted mt-0.5"><Segs segs={r.snippet} /></span>}
                      </span>
                      {r.hint && <span className="flex items-center gap-0.5 shrink-0">{r.hint}</span>}
                      {active && <CornerDownLeft size={14} className="text-fg-muted shrink-0" />}
                    </span>
                  </div>
                </div>
              );
            })}
            {loading && remoteCount === 0 && (
              <div className="px-2.5 pt-2" aria-hidden data-testid="search-loading">
                <div className="section-label pb-1.5">{tr("commandPalette.suche_im_workspace")}</div>
                {[70, 55, 80].map((w, i) => (
                  <div key={i} className="flex items-center gap-3 h-11"><span className="skeleton w-7 h-7 rounded-[8px]" /><span className="skeleton h-3 rounded" style={{ width: `${w}%` }} /></div>
                ))}
              </div>
            )}
            {failed && (
              <div className="m-2 rounded-xl p-4 flex items-start gap-3" style={{ background: "color-mix(in oklab, var(--danger) 10%, transparent)" }} role="alert" data-testid="search-error">
                <TriangleAlert size={18} className="text-danger shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-fg-strong font-medium text-[13.5px]">{remote.error}</div>
                  <div className="text-fg-muted text-[12.5px] mt-0.5">{tr("commandPalette.lokale_treffer_kanaele_aktionen_funktionieren")}</div>
                  <button type="button" onClick={remote.retry} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-brand font-medium hover:underline"><RotateCw size={13} /> {tr("commandPalette.erneut_versuchen")}</button>
                </div>
              </div>
            )}
            {nothing && (
              <div className="py-12 text-center px-4" data-testid="search-empty">
                <SearchX size={26} className="mx-auto text-fg-subtle mb-2" />
                <div className="text-fg-strong font-medium">{tr("chatChatDialogs.nichts_gefunden")}</div>
                <div className="text-fg-muted text-[13px] mt-1">
                  {parsed.text.length === 1 ? tr("commandPalette.tipp_mindestens_zwei_zeichen_um") : tr("commandPalette.versuch_es_mit_einem_anderen")}
                </div>
                {!q && <div className="text-fg-subtle text-[12px] mt-3">{tr("commandPalette.mit")} <b className="font-semibold">&gt;</b> {tr("commandPalette.nur_befehle")} <b className="font-semibold">#</b> {tr("commandPalette.kanaele")} <b className="font-semibold">@</b> {tr("commandPalette.personen")} <b className="font-semibold">t:</b> {tr("commandPalette.aufgaben")}</div>}
              </div>
            )}
            {!q && !nothing && recent.length === 0 && (
              <div className="px-2.5 pt-3 pb-1 text-[12px] text-fg-subtle flex items-center gap-1.5"><History size={12} /> {tr("commandPalette.hier_erscheint_was_du_zuletzt")}</div>
            )}
          </div>
          {showPane && (
            <div className="max-md:hidden w-[42%] min-w-0 max-h-[min(56vh,460px)] min-h-[260px]" aria-label={tr("commandPalette.vorschau")}>
              {selected?.hit ? <PreviewPane hit={selected.hit} tokens={remote.query.split(/\s+/)} />
                : selected ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-2 text-fg-muted">
                    <span className="[&>*]:!w-10 [&>*]:!h-10 [&>*]:!rounded-[12px]">{selected.icon}</span>
                    <div className="font-medium text-fg-strong text-[14px]">{selected.title}</div>
                    {selected.subtitle && <div className="text-[12.5px]">{selected.subtitle}</div>}
                  </div>
                ) : <div className="h-full flex items-center justify-center text-fg-subtle text-[13px]">{tr("commandPalette.keine_auswahl")}</div>}
            </div>
          )}
        </div>
        <div className="sr-only" role="status" aria-live="polite">{liveMsg}</div>
        <div className="flex items-center gap-4 px-4 h-9 text-[11.5px] text-fg-subtle max-md:hidden shrink-0" style={{ borderTop: "1px solid var(--separator)" }}>
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> {tr("commandPalette.auswaehlen")}</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> {tr("commandPalette.oeffnen")}</span>
          <span className="flex items-center gap-1"><Kbd>Tab</Kbd> {tr("commandPalette.bereich")}</span>
          <span className="hidden lg:flex items-center gap-1.5 text-fg-subtle">{[">", "#", "@", ...PREFIXES.slice(0, 3).map((p) => p.hint)].map((h) => <Kbd key={h}>{h}</Kbd>)}</span>
          {scopeGuild && remoteOn && <span className="ml-auto truncate max-w-[200px]">{tr("commandPalette.suche_in_name", { name: scopeGuild.name })}</span>}
          {!(scopeGuild && remoteOn) && <span className="flex items-center gap-1 ml-auto"><Kbd>?</Kbd> {tr("commandPalette.alle_tastenkuerzel")}</span>}
        </div>
      </motion.div>
    </motion.div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-pressed={active}
      className={`shrink-0 h-7 px-2.5 rounded-full text-[12.5px] whitespace-nowrap transition-colors ${active ? "text-fg-strong font-medium" : "text-fg-muted hover:text-fg"}`}
      style={active ? { background: "color-mix(in oklab, var(--brand) 22%, transparent)", boxShadow: "inset 0 0 0 0.5px color-mix(in oklab, var(--brand) 45%, transparent)" } : { background: "var(--bg-hover)" }}>
      {children}
    </button>
  );
}
