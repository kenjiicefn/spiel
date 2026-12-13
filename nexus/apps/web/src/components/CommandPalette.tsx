// Befehlspalette (⌘K / Strg+K / Strg+P): springen zu Servern, Kanälen, DMs und Business-Modulen, Aktionen ausführen.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Search, Hash, Home, Plus, UserPlus, Settings, SunMoon, Volume2, VolumeX, Keyboard, LogOut, Sparkles, Users, Compass,
  PanelRight, CornerDownLeft, MessageCircle, Server, type LucideIcon,
} from "lucide-react";
import { useStore, can, P } from "../store";
import { api, closeSocket } from "../api";
import { HUB_MODULES } from "../modules";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";
import { playUi, getUiSoundPrefs, setUiSoundPrefs } from "../design/sounds";
import { Avatar, Kbd, toast } from "./ui";
import { CHANNEL_ICON } from "./Sidebar";
import { useNavUi, closePalette, openShortcuts, MOD } from "./Shortcuts";

type Item = {
  id: string;
  group: "Springen zu" | "Aktionen";
  title: string;
  subtitle?: string;
  keywords?: string;
  icon: ReactNode;
  hint?: ReactNode;
  run: () => void | Promise<void>;
  /** Vorrang bei leerer Suche (kleiner = weiter oben) */
  rank?: number;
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
    items.push({ id: "home", group: "Springen zu", title: "Startseite", subtitle: "Freunde & Direktnachrichten", keywords: "home freunde dms", icon: <Tile icon={Home} color="#6865f5" />, run: () => select(null, null), rank: cur ? 50 : 90 });

    // Business-Module des aktuellen Servers (sonst des ersten)
    const hubGuild = cur ?? guilds[0];
    if (hubGuild) HUB_MODULES.forEach((m, i) => items.push({
      id: `hub:${hubGuild.id}:${m.id}`, group: "Springen zu", title: m.label, subtitle: `Business · ${hubGuild.name}`, keywords: `business modul ${m.id}`,
      icon: <Tile icon={m.icon} color={m.color} />, run: () => select(hubGuild.id, `hub:${m.id}`), rank: cur ? 10 + i : 200,
    }));

    for (const g of guilds) {
      items.push({
        id: `g:${g.id}`, group: "Springen zu", title: g.name, subtitle: "Server", keywords: "server",
        icon: g.icon_url ? <img src={g.icon_url} className="w-7 h-7 rounded-[8px] object-cover" /> : <Tile><span className="text-[11px] font-semibold text-fg-strong">{g.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</span></Tile>,
        run: () => select(g.id), rank: g.id === guildId ? 999 : 60,
      });
      for (const c of g.channels) {
        if (c.type === "category") continue;
        const Icon = CHANNEL_ICON[c.type] ?? Hash;
        const parent = c.parent_id ? g.channels.find((x) => x.id === c.parent_id)?.name : undefined;
        items.push({
          id: `c:${c.id}`, group: "Springen zu", title: c.name, subtitle: [g.name, parent].filter(Boolean).join(" · "), keywords: `kanal ${c.type}`,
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
        id: `dm:${d.id}`, group: "Springen zu", title: name, subtitle: d.type === "group_dm" ? "Gruppe" : `Direktnachricht · @${other?.username ?? ""}`, keywords: `dm nachricht ${other?.username ?? ""}`,
        icon: d.type === "group_dm" ? <Tile icon={Users} color="#30d158" /> : <Avatar user={other} size={28} />,
        run: () => select(null, d.id), rank: guildId ? 400 : 30,
      });
    }

    // ---- Aktionen
    const A = (id: string, title: string, icon: ReactNode, run: () => void | Promise<void>, extra: Partial<Item> = {}) =>
      items.push({ id: `a:${id}`, group: "Aktionen", title, icon, run, rank: 100, ...extra });
    if (cur && can(cur.permissions, P.MANAGE_CHANNELS)) A("createChannel", "Kanal erstellen", <Tile icon={Plus} />, () => openModal("createChannel", { guild: cur }), { subtitle: cur.name, keywords: "neu channel" });
    if (cur && can(cur.permissions, P.CREATE_INVITE)) A("invite", "Leute einladen", <Tile icon={UserPlus} />, () => openModal("invite", { guild: cur }), { subtitle: cur.name, keywords: "einladung invite link" });
    if (cur && can(cur.permissions, P.MANAGE_GUILD)) A("guildSettings", "Server-Einstellungen öffnen", <Tile icon={Server} />, () => openModal("guildSettings", { guild: cur }), { subtitle: cur.name, rank: 140 });
    A("settings", "Einstellungen öffnen", <Tile icon={Settings} />, () => openModal("userSettings"), { hint: <><Kbd>{MOD}</Kbd><Kbd>,</Kbd></>, keywords: "profil konto optionen" });
    const light = (me?.app_theme ?? "dark") === "light";
    A("theme", light ? "Dunkles Design verwenden" : "Helles Design verwenden", <Tile icon={SunMoon} />, async () => {
      const t = light ? "dark" : "light";
      document.documentElement.dataset.theme = t;
      useStore.setState({ me: { ...useStore.getState().me, app_theme: t } });
      await api("/me", { method: "PATCH", body: { appTheme: t } }).catch(() => toast("Design konnte nicht gespeichert werden", { kind: "error" }));
    }, { keywords: "design hell dunkel theme dark light modus umschalten" });
    const soundsOn = getUiSoundPrefs().enabled;
    A("sounds", soundsOn ? "Töne ausschalten" : "Töne einschalten", <Tile icon={soundsOn ? VolumeX : Volume2} />, async () => {
      await setUiSoundPrefs({ enabled: !soundsOn });
      if (!soundsOn) playUi("toggleOn", { force: true });
      toast(soundsOn ? "Töne aus" : "Töne an", { kind: "info" });
    }, { keywords: "sound audio ton klang an aus stumm" });
    A("shortcuts", "Tastenkürzel anzeigen", <Tile icon={Keyboard} />, () => openShortcuts(), { hint: <Kbd>?</Kbd>, keywords: "hilfe tastatur shortcuts" });
    if (cur) A("members", memberListOpen ? "Mitgliederliste ausblenden" : "Mitgliederliste einblenden", <Tile icon={PanelRight} />, () => useStore.setState({ memberListOpen: !memberListOpen }), { keywords: "mitglieder leiste", rank: 150 });
    A("claude", "Mit Claude chatten", <Tile icon={Sparkles} color="#d97757" />, async () => {
      const r = await api("/dms", { body: { userIds: ["claude"] } }); await useStore.getState().loadDms(); select(null, r.id);
    }, { keywords: "ki ai assistent" });
    A("newDm", "Neue Direktnachricht", <Tile icon={MessageCircle} />, () => openModal("newDm"), { keywords: "dm unterhaltung beginnen", rank: 130 });
    A("createGuild", "Neuen Server anlegen", <Tile icon={Plus} color="#30d158" />, () => openModal("createGuild"), { keywords: "server erstellen hinzufügen workspace", rank: 160 });
    A("joinGuild", "Server beitreten", <Tile icon={Compass} />, () => openModal("joinInvite", {}), { keywords: "einladung code", rank: 170 });
    A("friend", "Freund hinzufügen", <Tile icon={UserPlus} />, () => { select(null, null); setTimeout(() => window.dispatchEvent(new CustomEvent("nexus:add-friend")), 50); }, { keywords: "freunde anfrage", rank: 165 });
    A("logout", "Abmelden", <Tile icon={LogOut} />, async () => { await api("/auth/logout", { method: "POST", body: {} }).catch(() => {}); closeSocket(); location.reload(); }, { keywords: "logout ausloggen", rank: 900 });
    return items;
  }, [guilds, guildId, channelId, dms, me, memberListOpen]);
}

// ---------------------------------------------------------------- Komponente
export default function CommandPalette() {
  const open = useNavUi((s) => s.palette);
  useEffect(() => { if (open) playUi("open"); }, [open]);
  return createPortal(<AnimatePresence>{open && <Palette key="p" />}</AnimatePresence>, document.body);
}

function Palette() {
  const all = useItems();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mouseMoved = useRef(false);

  const results = useMemo(() => {
    const query = q.trim();
    type R = Item & { hits: number[]; score: number };
    let list: R[];
    if (!query) {
      const jump = all.filter((i) => i.group === "Springen zu").sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)).slice(0, 6);
      const acts = all.filter((i) => i.group === "Aktionen").sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100)).slice(0, 8);
      list = [...jump, ...acts].map((i) => ({ ...i, hits: [], score: 0 }));
    } else {
      list = [];
      for (const i of all) {
        const t = fuzzy(query, i.title);
        const k = t ? null : fuzzy(query, `${i.subtitle ?? ""} ${i.keywords ?? ""}`);
        if (t) list.push({ ...i, hits: t.hits, score: t.score + (i.group === "Springen zu" ? 4 : 0) - (i.rank ?? 100) * 0.01 });
        else if (k) list.push({ ...i, hits: [], score: k.score * 0.4 - 40 });
      }
      list.sort((a, b) => b.score - a.score);
      list = list.slice(0, 40);
      // nach Gruppe bündeln, Reihenfolge der Gruppen nach bestem Treffer
      const order = [...new Set(list.map((i) => i.group))];
      list = order.flatMap((g) => list.filter((i) => i.group === g));
    }
    return list;
  }, [q, all]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const close = () => { playUi("close"); closePalette(); };
  const run = async (i: Item | undefined) => {
    if (!i) return;
    playUi("tap");
    closePalette();
    try { await i.run(); } catch (e: any) { toast(e?.message ?? "Aktion fehlgeschlagen", { kind: "error" }); }
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "PageDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 8)); }
    else if (e.key === "PageUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 8)); }
    else if (e.key === "Home" && !q) { e.preventDefault(); setSel(0); }
    else if (e.key === "End" && !q) { e.preventDefault(); setSel(results.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); run(results[sel]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  };

  let lastGroup = "";
  return (
    <motion.div className="fixed inset-0 z-[70] flex justify-center items-start px-4 pt-[12vh] max-md:px-3 max-md:pt-[calc(var(--sat)+10px)]"
      style={{ background: "var(--overlay)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} transition={tween(DUR.fast)}
      onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <motion.div role="dialog" aria-modal="true" aria-label="Befehlspalette" data-testid="command-palette"
        className="glass-strong rounded-[20px] w-full max-w-[640px] overflow-hidden flex flex-col"
        initial={{ opacity: 0, scale: 0.96, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4, transition: tween(DUR.fast) }} transition={spring}
        onKeyDown={onKey}>
        <div className="flex items-center gap-3 px-4 h-[58px] max-md:h-[56px]" style={{ borderBottom: "1px solid var(--separator)", background: "linear-gradient(180deg, rgb(255 255 255 / .035), transparent)" }}>
          <Search size={19} className="text-fg-muted shrink-0" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suche nach Kanälen, Personen oder Aktionen …"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={`pal-${sel}`}
            className="flex-1 min-w-0 text-ellipsis bg-transparent outline-none text-[16.5px] text-fg-strong placeholder:text-fg-subtle tracking-tight" spellCheck={false} autoComplete="off" />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id="palette-list" role="listbox" className="max-h-[min(56vh,460px)] max-md:max-h-[calc(100dvh-170px)] overflow-y-auto p-2"
          onMouseMove={() => { mouseMoved.current = true; }}>
          {results.length === 0 && (
            <div className="py-12 text-center">
              <div className="text-fg-strong font-medium">Nichts gefunden</div>
              <div className="text-fg-muted text-[13px] mt-1">Versuch es mit einem anderen Begriff – z. B. „Kanal“, „Design“ oder einem Namen.</div>
            </div>
          )}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? (lastGroup = r.group) : null;
            const active = i === sel;
            return (
              <div key={r.id}>
                {header && <div className="section-label px-2.5 pt-2.5 pb-1.5 first:pt-1">{header}</div>}
                <div id={`pal-${i}`} data-idx={i} role="option" aria-selected={active}
                  className="row-interactive relative flex items-center gap-3 px-2.5 h-11 max-md:h-12 cursor-pointer animate-slide-up !shadow-none aria-selected:![background:transparent]"
                  style={{ animationDelay: `${Math.min(i, 14) * 14}ms`, animationDuration: "260ms" }}
                  onMouseEnter={() => { if (mouseMoved.current) setSel(i); }}
                  onClick={() => run(r)}>
                  {active && <motion.span layoutId="pal-active" className="absolute inset-0 rounded-[10px]" style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--brand) 20%, transparent), var(--bg-active) 75%)", boxShadow: "inset 0 0 0 0.5px color-mix(in oklab, var(--brand) 35%, transparent), 0 6px 18px -10px color-mix(in oklab, var(--brand) 60%, transparent)" }} transition={{ type: "spring", stiffness: 700, damping: 44, mass: 0.5 }} />}
                  <span className="relative flex items-center gap-3 min-w-0 flex-1">
                    {r.icon}
                    <span className="min-w-0 flex-1 flex items-baseline gap-2">
                      <span className={`truncate text-[14px] ${active ? "text-fg-strong" : "text-fg"}`}><Highlight text={r.title} hits={r.hits} /></span>
                      {r.subtitle && <span className="truncate text-[12.5px] text-fg-subtle">{r.subtitle}</span>}
                    </span>
                    {r.hint && <span className="flex items-center gap-0.5 shrink-0">{r.hint}</span>}
                    {active && <CornerDownLeft size={14} className="text-fg-muted shrink-0" />}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 px-4 h-9 text-[11.5px] text-fg-subtle max-md:hidden" style={{ borderTop: "1px solid var(--separator)" }}>
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> auswählen</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> öffnen</span>
          <span className="flex items-center gap-1 ml-auto"><Kbd>?</Kbd> alle Tastenkürzel</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
