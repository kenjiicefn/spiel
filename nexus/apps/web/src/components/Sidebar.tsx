import { useState } from "react";
import { Hash, Volume2, Megaphone, MessagesSquare, Mic2, Database, FileText, HardDrive, Sparkles, ChevronDown, ChevronRight, Plus, Settings, UserPlus, Users, X, Lock, BarChart3 } from "lucide-react";
import { useStore, can, P, type Channel } from "../store";
import { Avatar } from "./ui";
import { HUB_MODULES } from "../modules";

export const CHANNEL_ICON: Record<string, any> = {
  text: Hash, voice: Volume2, announcement: Megaphone, forum: MessagesSquare, stage: Mic2, database: Database, docs: FileText, files: HardDrive, claude: Sparkles, thread: MessagesSquare,
};

export default function Sidebar() {
  const { guildId, guilds } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  return guild ? <GuildSidebar guild={guild} /> : <DmSidebar />;
}

function GuildSidebar({ guild }: { guild: any }) {
  const { channelId, select, openModal, unread, voice, members } = useStore();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const cats = guild.channels.filter((c: Channel) => c.type === "category");
  const loose = guild.channels.filter((c: Channel) => c.type !== "category" && !c.parent_id);
  const memberMap = Object.fromEntries((members[guild.id] ?? []).map((m: any) => [m.id, m]));
  const row = (c: Channel) => {
    const Icon = CHANNEL_ICON[c.type] ?? Hash;
    const active = c.id === channelId;
    const u = unread[c.id];
    const vs = voice[c.id] ?? [];
    const priv = false;
    return (
      <div key={c.id}>
        <div onClick={() => select(guild.id, c.id)}
          className={`group mx-2 px-2 py-1.5 rounded flex items-center gap-1.5 cursor-pointer ${active ? "bg-bg-active text-fg-strong" : u ? "text-fg-strong hover:bg-bg-hover" : "text-fg-muted hover:bg-bg-hover hover:text-fg"}`}>
          {u && !active && <span className="absolute left-0 w-1 h-2 bg-fg-strong rounded-r" />}
          <Icon size={18} className={c.type === "claude" ? "text-claude" : "opacity-70"} />
          <span className={`truncate flex-1 ${u ? "font-semibold" : ""}`}>{c.name}</span>
          {priv && <Lock size={12} />}
          {u?.mention && <span className="bg-danger text-white text-[11px] font-bold rounded-full px-1.5">{u.count}</span>}
          {can(guild.permissions, P.MANAGE_CHANNELS) && (
            <Settings size={14} className="opacity-0 group-hover:opacity-100 text-fg-muted hover:text-fg" onClick={(e) => { e.stopPropagation(); openModal("channelSettings", { channel: c, guild }); }} />
          )}
        </div>
        {vs.length > 0 && (
          <div className="ml-9 mb-1">
            {vs.map((s) => (
              <div key={s.userId} className="flex items-center gap-2 py-0.5 text-sm text-fg-muted">
                <Avatar user={memberMap[s.userId]} size={22} />
                <span className="truncate flex-1">{memberMap[s.userId]?.nick ?? memberMap[s.userId]?.display_name ?? "…"}</span>
                {s.streaming && <span className="bg-danger text-white text-[10px] font-bold rounded px-1">LIVE</span>}
                {s.muted && <span title="stumm">🔇</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="relative">
        {guild.banner_url && <img src={guild.banner_url} className="w-full h-24 object-cover" />}
        <button onClick={() => setMenu(!menu)} className={`w-full h-12 px-4 flex items-center justify-between font-semibold text-fg-strong hover:bg-bg-hover shadow-[0_1px_0_rgba(0,0,0,.3)] ${guild.banner_url ? "absolute top-0 left-0 bg-gradient-to-b from-black/60" : ""}`}>
          <span className="truncate">{guild.name}</span>{menu ? <X size={18} /> : <ChevronDown size={18} />}
        </button>
        {menu && (
          <div className="absolute z-30 left-2 right-2 top-13 bg-bg-0 rounded p-1.5 shadow-xl text-sm" onClick={() => setMenu(false)}>
            {can(guild.permissions, P.CREATE_INVITE) && <MenuItem icon={UserPlus} label="Leute einladen" accent onClick={() => openModal("invite", { guild })} />}
            {can(guild.permissions, P.MANAGE_GUILD) && <MenuItem icon={Settings} label="Server-Einstellungen" onClick={() => openModal("guildSettings", { guild })} />}
            {can(guild.permissions, P.MANAGE_GUILD) && <MenuItem icon={BarChart3} label="Server-Statistiken" onClick={() => openModal("guildSettings", { guild, tab: "insights" })} />}
            {can(guild.permissions, P.MANAGE_CHANNELS) && <MenuItem icon={Plus} label="Kanal erstellen" onClick={() => openModal("createChannel", { guild })} />}
            <MenuItem icon={Users} label="Server-Profil bearbeiten" onClick={() => openModal("guildProfile", { guild })} />
            <MenuItem icon={X} label="Server verlassen" danger onClick={() => openModal("leaveGuild", { guild })} />
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto pt-3 pb-2">
        <div className="mb-3" data-testid="hub-nav">
          {HUB_MODULES.map((m) => {
            const active = channelId === `hub:${m.id}`;
            return (
              <div key={m.id} onClick={() => select(guild.id, `hub:${m.id}`)} className={`row-interactive mx-2 px-2 py-1.5 flex items-center gap-2.5 cursor-pointer ${active ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`} data-active={active}>
                <span className="w-6 h-6 rounded-[7px] flex items-center justify-center text-white shrink-0" style={{ background: `linear-gradient(135deg, ${m.color}, color-mix(in oklab, ${m.color} 65%, #000))` }}><m.icon size={14} /></span>
                <span className="truncate text-[13.5px] font-medium">{m.label}</span>
              </div>
            );
          })}
        </div>
        {loose.map(row)}
        {cats.map((cat: Channel) => (
          <div key={cat.id} className="mt-4">
            <div className="group flex items-center px-1 mb-1 text-xs font-semibold uppercase text-fg-muted hover:text-fg cursor-pointer" onClick={() => setCollapsed({ ...collapsed, [cat.id]: !collapsed[cat.id] })}>
              {collapsed[cat.id] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
              <span className="flex-1 truncate">{cat.name}</span>
              {can(guild.permissions, P.MANAGE_CHANNELS) && <Plus size={16} className="mr-2" onClick={(e) => { e.stopPropagation(); openModal("createChannel", { guild, parentId: cat.id }); }} />}
            </div>
            {guild.channels.filter((c: Channel) => c.parent_id === cat.id).filter((c: Channel) => !collapsed[cat.id] || c.id === channelId || unread[c.id]).map(row)}
          </div>
        ))}
      </div>
    </div>
  );
}

const MenuItem = ({ icon: Icon, label, onClick, accent, danger }: any) => (
  <button onClick={onClick} className={`w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-brand hover:text-white ${accent ? "text-[#949cf7]" : danger ? "text-danger" : "text-fg"}`}>
    {label}<Icon size={16} />
  </button>
);

function DmSidebar() {
  const { dms, channelId, select, presence, unread, openModal, me } = useStore();
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="h-12 px-2 flex items-center shadow-[0_1px_0_rgba(0,0,0,.3)]">
        <button onClick={() => openModal("quickSwitch")} className="w-full bg-bg-0 text-fg-muted text-sm text-left px-2 py-1 rounded">Unterhaltung finden oder beginnen</button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        <div onClick={() => select(null, null)} className={`px-2 py-2.5 rounded flex items-center gap-3 cursor-pointer ${!channelId ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>
          <Users size={22} /> Freunde
        </div>
        <div onClick={async () => { const { api } = await import("../api"); const r = await api("/dms", { body: { userIds: ["claude"] } }); await useStore.getState().loadDms(); select(null, r.id); }}
          className="px-2 py-2.5 rounded flex items-center gap-3 cursor-pointer text-fg-muted hover:bg-bg-hover">
          <Sparkles size={22} className="text-claude" /> Mit Claude chatten
        </div>
        <div className="flex items-center justify-between px-2 mt-4 mb-1 text-xs font-semibold uppercase text-fg-muted">
          Direktnachrichten <Plus size={16} className="cursor-pointer hover:text-fg" onClick={() => openModal("newDm")} />
        </div>
        {dms.map((d) => {
          const other = d.recipients?.[0];
          const name = d.type === "group_dm" ? d.name || d.recipients?.map((r: any) => r.display_name).join(", ") : other?.display_name;
          return (
            <div key={d.id} onClick={() => select(null, d.id)}
              className={`px-2 py-1.5 rounded flex items-center gap-3 cursor-pointer ${d.id === channelId ? "bg-bg-active text-fg-strong" : unread[d.id] ? "text-fg-strong" : "text-fg-muted hover:bg-bg-hover hover:text-fg"}`}>
              {d.type === "group_dm" ? <div className="w-8 h-8 rounded-full bg-ok flex items-center justify-center"><Users size={16} className="text-white" /></div>
                : <Avatar user={other} size={32} status={other?.is_bot ? "online" : presence[other?.id] ?? "offline"} />}
              <div className="min-w-0 flex-1">
                <div className="truncate">{name}</div>
                {d.type === "group_dm" && <div className="text-xs text-fg-muted">{(d.recipients?.length ?? 0) + 1} Mitglieder</div>}
                {d.type === "dm" && other?.custom_status && <div className="text-xs text-fg-muted truncate">{other.custom_status}</div>}
              </div>
              {unread[d.id] && <span className="bg-danger text-white text-[11px] font-bold rounded-full px-1.5">{unread[d.id].count}</span>}
            </div>
          );
        })}
        {!dms.length && <div className="text-fg-muted text-sm px-2 mt-2">Noch keine Unterhaltungen. Füge Freunde hinzu, {me?.display_name}!</div>}
      </div>
    </div>
  );
}
