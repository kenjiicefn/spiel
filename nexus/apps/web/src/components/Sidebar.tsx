import { t } from "../i18n";
import { useEffect, useState, type ReactNode } from "react";
import {
  Hash, Volume2, Megaphone, MessagesSquare, Mic2, Database, FileText, HardDrive, Sparkles, ChevronDown, Plus, Settings, UserPlus, Users,
  LogOut, BarChart3, Search, Home, MicOff, HeadphoneOff, Pencil, Briefcase,
} from "lucide-react";
import { useStore, can, P, type Channel } from "../store";
import { Avatar, IconButton, Kbd } from "./ui";
import { HUB_MODULES } from "../modules";
import { motion, AnimatePresence, Collapse, spring, springSnappy, tween, DUR } from "../design/motion";
import { openPalette, MOD } from "./Shortcuts";

export const CHANNEL_ICON: Record<string, any> = {
  text: Hash, voice: Volume2, announcement: Megaphone, forum: MessagesSquare, stage: Mic2, database: Database, docs: FileText, files: HardDrive, claude: Sparkles, thread: MessagesSquare,
};

export default function Sidebar() {
  const { guildId, guilds } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  return guild ? <GuildSidebar key={guild.id} guild={guild} /> : <DmSidebar />;
}

// ---------------------------------------------------------------- Bausteine
function useCollapsed(key: string) {
  const [state, setState] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; } });
  const toggle = (id: string) => setState((s) => { const n = { ...s, [id]: !s[id] }; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* */ } return n; });
  return [state, toggle] as const;
}

function SectionHeader({ label, open, onToggle, action }: { label: ReactNode; open: boolean; onToggle: () => void; action?: ReactNode }) {
  return (
    <div className="group flex items-center h-7 pl-3 pr-2 mx-1 rounded-md cursor-pointer select-none text-fg-muted hover:text-fg transition-colors" onClick={onToggle} role="button" aria-expanded={open}>
      <motion.span animate={{ rotate: open ? 0 : -90 }} transition={springSnappy} className="mr-1 flex opacity-70 group-hover:opacity-100"><ChevronDown size={12} strokeWidth={2.5} /></motion.span>
      <span className="section-label !text-inherit flex-1 truncate">{label}</span>
      {action && <span className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>{action}</span>}
    </div>
  );
}

const UnreadDot = () => (
  <motion.span layout initial={{ scale: 0 }} animate={{ scale: 1 }} transition={springSnappy}
    className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-fg-strong" style={{ boxShadow: "0 0 6px 0 color-mix(in oklab, var(--fg-strong) 50%, transparent)" }} />
);
const CountBadge = ({ n }: { n: number }) => (
  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-danger text-white text-[10.5px] font-bold tabular-nums flex items-center justify-center">{n > 99 ? "99+" : n}</span>
);

// ---------------------------------------------------------------- Server-Seitenleiste
function GuildSidebar({ guild }: { guild: any }) {
  const { channelId, select, openModal, unread, voice, members } = useStore();
  const [menu, setMenu] = useState(false);
  const [collapsed, toggle] = useCollapsed(`nexus.collapsed.${guild.id}`);
  const cats = guild.channels.filter((c: Channel) => c.type === "category");
  const loose = guild.channels.filter((c: Channel) => c.type !== "category" && !c.parent_id);
  const memberMap = Object.fromEntries((members[guild.id] ?? []).map((m: any) => [m.id, m]));
  const manage = can(guild.permissions, P.MANAGE_CHANNELS);

  useEffect(() => {
    if (!menu) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [menu]);

  const row = (c: Channel) => {
    const Icon = CHANNEL_ICON[c.type] ?? Hash;
    const active = c.id === channelId;
    const u = unread[c.id];
    const vs = voice[c.id] ?? [];
    return (
      <div key={c.id}>
        <div onClick={() => select(guild.id, c.id)} data-active={active} data-channel-id={c.id}
          className={`row-interactive group relative mx-2 pl-2.5 pr-1.5 h-8 flex items-center gap-2 cursor-pointer ${active ? "" : u ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`}>
          {u && !active && <UnreadDot />}
          <Icon size={16} className={`shrink-0 ${c.type === "claude" ? "text-claude" : active ? "opacity-90" : "opacity-60"}`} />
          <span className={`truncate flex-1 text-[13.5px] ${u ? "font-semibold" : "font-medium"}`}>{c.name}</span>
          {u?.mention && <CountBadge n={u.count} />}
          {manage && (
            <button aria-label={t("channelSettings.kanal_bearbeiten")} onClick={(e) => { e.stopPropagation(); openModal("channelSettings", { channel: c, guild }); }}
              className={`w-6 h-6 rounded-md flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover transition-opacity ${active ? "opacity-60 hover:opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
              <Settings size={13} />
            </button>
          )}
        </div>
        {vs.length > 0 && (
          <div className="ml-[38px] mr-2 mt-0.5 mb-1 flex flex-col gap-px">
            {vs.map((s) => {
              const m = memberMap[s.userId];
              return (
                <div key={s.userId} className="row-interactive flex items-center gap-2 h-7 px-1.5 text-[13px] text-fg-muted cursor-pointer" onClick={() => openModal("profile", { userId: s.userId, guildId: guild.id })}>
                  <Avatar user={m} size={20} />
                  <span className="truncate flex-1">{m?.nick ?? m?.display_name ?? "…"}</span>
                  {s.streaming && <span className="text-[9.5px] font-bold tracking-wide text-white bg-danger rounded px-1 h-4 flex items-center">LIVE</span>}
                  {s.video && !s.streaming && <span className="w-1.5 h-1.5 rounded-full bg-ok" />}
                  {s.deafened ? <HeadphoneOff size={13} className="text-danger/80" /> : s.muted ? <MicOff size={13} className="text-danger/80" /> : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="relative shrink-0">
        {guild.banner_url && (
          <div className="relative h-24 overflow-hidden">
            <img src={guild.banner_url} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-transparent" />
          </div>
        )}
        <div className={`h-14 px-2 flex items-center gap-1 ${guild.banner_url ? "absolute top-0 inset-x-0 text-white" : ""}`} style={guild.banner_url ? undefined : { borderBottom: "1px solid var(--separator)" }}>
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu"
            className={`flex-1 min-w-0 h-9 pl-2.5 pr-2 rounded-[10px] flex items-center gap-2 font-semibold text-[15px] tracking-tight transition-colors ${guild.banner_url ? "hover:bg-white/15" : "text-fg-strong hover:bg-bg-hover"} ${menu ? (guild.banner_url ? "bg-white/15" : "bg-bg-active") : ""}`}
            style={{ fontFamily: "var(--font-display)" }}>
            <span className="truncate">{guild.name}</span>
            <motion.span animate={{ rotate: menu ? 180 : 0 }} transition={springSnappy} className="ml-auto flex opacity-70"><ChevronDown size={16} /></motion.span>
          </button>
          {can(guild.permissions, P.CREATE_INVITE) && (
            <IconButton label={t("modals.leute_einladen")} size="sm" onClick={() => openModal("invite", { guild })} className={guild.banner_url ? "!text-white hover:!bg-white/15" : ""}><UserPlus size={16} /></IconButton>
          )}
        </div>
        <AnimatePresence>
          {menu && (
            <>
              <div className="fixed inset-0 z-30" onMouseDown={() => setMenu(false)} />
              <motion.div role="menu" className="absolute z-40 left-2 right-2 top-[52px] glass-strong rounded-xl p-1.5 text-[13.5px] origin-top"
                initial={{ opacity: 0, scale: 0.94, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -4, transition: tween(DUR.fast) }} transition={spring}
                onClick={() => setMenu(false)}>
                {can(guild.permissions, P.CREATE_INVITE) && <MenuItem icon={UserPlus} label={t("modals.leute_einladen")} accent onClick={() => openModal("invite", { guild })} />}
                {can(guild.permissions, P.MANAGE_GUILD) && <MenuItem icon={Settings} label={t("guildSettings.server_einstellungen")} onClick={() => openModal("guildSettings", { guild })} />}
                {can(guild.permissions, P.MANAGE_GUILD) && <MenuItem icon={BarChart3} label={t("insights.server_statistiken")} onClick={() => openModal("guildSettings", { guild, tab: "insights" })} />}
                {manage && <MenuItem icon={Plus} label={t("modals.kanal_erstellen")} onClick={() => openModal("createChannel", { guild })} />}
                <MenuItem icon={Pencil} label={t("sidebar.server_profil_bearbeiten")} onClick={() => openModal("guildProfile", { guild })} />
                <div className="h-px bg-[var(--separator)] my-1 mx-1.5" />
                <MenuItem icon={LogOut} label={t("sidebar.server_verlassen")} danger onClick={() => openModal("leaveGuild", { guild })} />
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      <div className="flex-1 overflow-y-auto pt-2 pb-3">
        <div className="mb-2" data-testid="hub-nav">
          <SectionHeader label={<span className="inline-flex items-center gap-1.5"><Briefcase size={11} className="opacity-80" />Business</span>} open={!collapsed.__hub} onToggle={() => toggle("__hub")} />
          <Collapse open={!collapsed.__hub}>
            <div className="pt-0.5">
              {HUB_MODULES.map((m) => {
                const active = channelId === `hub:${m.id}`;
                return (
                  <div key={m.id} onClick={() => select(guild.id, `hub:${m.id}`)} data-active={active}
                    className={`row-interactive mx-2 pl-2 pr-2 h-8 flex items-center gap-2.5 cursor-pointer ${active ? "" : "text-fg-muted hover:text-fg"}`}>
                    <span className="w-[22px] h-[22px] rounded-[7px] flex items-center justify-center text-white shrink-0 transition-transform group-hover:scale-105"
                      style={{ background: `linear-gradient(135deg, ${m.color}, color-mix(in oklab, ${m.color} 62%, #000))`, boxShadow: active ? `0 4px 12px -4px ${m.color}` : "inset 0 1px 0 rgb(255 255 255 / .2)" }}>
                      <m.icon size={13} />
                    </span>
                    <span className="truncate text-[13.5px] font-medium">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </Collapse>
          {collapsed.__hub && channelId?.startsWith("hub:") && (() => {
            const m = HUB_MODULES.find((x) => `hub:${x.id}` === channelId);
            return m ? (
              <div data-active className="row-interactive mx-2 pl-2 pr-2 h-8 flex items-center gap-2.5 cursor-pointer">
                <span className="w-[22px] h-[22px] rounded-[7px] flex items-center justify-center text-white" style={{ background: m.color }}><m.icon size={13} /></span>
                <span className="truncate text-[13.5px] font-medium">{m.label}</span>
              </div>
            ) : null;
          })()}
        </div>

        {loose.length > 0 && <div className="mb-2">{loose.map(row)}</div>}

        {cats.map((cat: Channel) => {
          const children = guild.channels.filter((c: Channel) => c.parent_id === cat.id);
          const open = !collapsed[cat.id];
          return (
            <div key={cat.id} className="mt-2">
              <SectionHeader label={cat.name} open={open} onToggle={() => toggle(cat.id)}
                action={manage ? (
                  <button aria-label={t("sidebar.kanal_hinzufuegen")} onClick={() => openModal("createChannel", { guild, parentId: cat.id })}
                    className="w-5 h-5 rounded flex items-center justify-center hover:bg-bg-hover hover:text-fg-strong"><Plus size={14} /></button>
                ) : undefined} />
              <Collapse open={open}><div className="pt-0.5">{children.map(row)}</div></Collapse>
              {!open && children.filter((c: Channel) => c.id === channelId || unread[c.id]).map(row)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const MenuItem = ({ icon: Icon, label, onClick, accent, danger }: any) => (
  <button role="menuitem" onClick={onClick}
    className={`w-full flex items-center gap-2.5 h-8 px-2 rounded-lg transition-colors ${danger ? "text-danger hover:bg-danger/12" : accent ? "text-brand hover:bg-brand/12" : "text-fg hover:bg-bg-hover hover:text-fg-strong"}`}>
    <Icon size={15} className="opacity-85 shrink-0" /><span className="truncate">{label}</span>
  </button>
);

// ---------------------------------------------------------------- DM-Seitenleiste
function DmSidebar() {
  const { dms, channelId, select, presence, unread, openModal, me } = useStore();
  const openClaude = async () => { const { api } = await import("../api"); const r = await api("/dms", { body: { userIds: ["claude"] } }); await useStore.getState().loadDms(); select(null, r.id); };
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="h-14 px-2.5 flex items-center shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
        <button onClick={openPalette} className="w-full h-9 px-2.5 rounded-[10px] flex items-center gap-2 text-[13px] text-fg-subtle bg-[var(--field-bg)] border border-[var(--field-border)] hover:border-[var(--field-border-hover)] transition-colors">
          <Search size={15} className="shrink-0" />
          <span className="flex-1 text-left truncate">{t("sidebar.suchen")}</span>
          <span className="flex gap-0.5"><Kbd>{MOD}</Kbd><Kbd>K</Kbd></span>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        <div onClick={() => select(null, null)} data-active={!channelId} className={`row-interactive mx-2 px-2 h-9 flex items-center gap-2.5 cursor-pointer ${!channelId ? "" : "text-fg-muted hover:text-fg"}`}>
          <span className="w-6 h-6 rounded-[7px] flex items-center justify-center bg-bg-3"><Home size={14} /></span><span className="font-medium text-[13.5px]">{t("commandPalette.startseite")}</span>
        </div>
        <div onClick={openClaude} className="row-interactive mx-2 px-2 h-9 flex items-center gap-2.5 cursor-pointer text-fg-muted hover:text-fg">
          <span className="w-6 h-6 rounded-[7px] flex items-center justify-center text-white" style={{ background: "linear-gradient(135deg,#e8926f,#c4623e)" }}><Sparkles size={13} /></span>
          <span className="font-medium text-[13.5px]">{t("sidebar.mit_claude_chatten")}</span>
        </div>
        <div className="flex items-center justify-between pl-4 pr-2.5 mt-4 mb-1">
          <span className="section-label">{t("serverBar.direktnachrichten")}</span>
          <IconButton label={t("sidebar.neue_direktnachricht")} size="sm" onClick={() => openModal("newDm")} className="!w-6 !h-6"><Plus size={14} /></IconButton>
        </div>
        <div className="stagger">
          {dms.map((d, i) => {
            const other = d.recipients?.[0];
            const name = d.type === "group_dm" ? d.name || d.recipients?.map((r: any) => r.display_name).join(", ") : other?.display_name;
            const active = d.id === channelId;
            const st = other?.is_bot ? "online" : presence[other?.id] ?? "offline";
            return (
              <div key={d.id} onClick={() => select(null, d.id)} data-active={active} style={{ "--i": Math.min(i, 12) } as any}
                className={`row-interactive relative mx-2 px-2 h-11 flex items-center gap-2.5 cursor-pointer ${active ? "" : unread[d.id] ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`}>
                {unread[d.id] && !active && <UnreadDot />}
                {d.type === "group_dm" ? <div className="w-8 h-8 rounded-full flex items-center justify-center text-white" style={{ background: "linear-gradient(135deg,#34d399,#047857)" }}><Users size={15} /></div>
                  : <Avatar user={other} size={32} status={st} />}
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[13.5px] ${unread[d.id] ? "font-semibold" : "font-medium"}`}>{name}</div>
                  <div className="text-[11.5px] text-fg-subtle truncate">
                    {d.type === "group_dm" ? `${(d.recipients?.length ?? 0) + 1} Mitglieder` : other?.is_bot ? t("chatComposer.ki_teammitglied") : other?.custom_status || (st === "offline" ? "Offline" : st === "idle" ? t("sidebar.abwesend") : st === "dnd" ? t("sidebar.bitte_nicht_stoeren") : "Online")}
                  </div>
                </div>
                {unread[d.id] && <CountBadge n={unread[d.id].count} />}
              </div>
            );
          })}
        </div>
        {!dms.length && (
          <div className="mx-3 mt-2 p-3 rounded-xl glass-subtle text-[12.5px] text-fg-muted">
            Noch keine Unterhaltungen. Füge Freunde hinzu oder schreib Claude, {me?.display_name}!
          </div>
        )}
      </div>
    </div>
  );
}
